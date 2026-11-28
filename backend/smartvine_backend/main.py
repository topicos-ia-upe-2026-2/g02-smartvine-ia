"""
main.py — API FastAPI do SmartVine (E3).

Executar a partir de `entrega_e3/backend/`:
    uvicorn smartvine_backend.main:app --host 127.0.0.1 --port 8000

Privacidade: as imagens enviadas são processadas apenas em memória. Nenhuma
imagem (original ou anotada) e nenhum CSV são gravados no servidor. O CSV é
gerado no navegador a partir do JSON de resposta. O histórico (opcional) guarda
apenas números: contagens, diâmetros, escala usada e latência.
"""

from __future__ import annotations

import os
import threading
import time
from contextlib import asynccontextmanager
from datetime import datetime
from typing import List, Literal, Optional

from backend.smartvine_backend import __version__
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

import backend.smartvine_backend.crud as crud
from backend.smartvine_backend import pipeline
from backend.smartvine_backend.config import settings
from backend.smartvine_backend.database import create_tables, get_db

_model = None
_model_lock = threading.Lock()  # o predictor do Ultralytics não é thread-safe


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _model
    create_tables()
    if not os.path.exists(settings.MODEL_PATH):
        raise FileNotFoundError(
            f"Modelo não encontrado em '{settings.MODEL_PATH}'. "
            "Veja a seção 'Pesos' do README da E3."
        )
    _model = pipeline.carregar_modelo(settings.MODEL_PATH)
    yield


app = FastAPI(
    title="SmartVine API",
    description=(
        "Segmentação de cachos (YOLOv8n-seg ajustado no WGISD) e medição de bagas.\n\n"
        "POST /analisar com uma ou mais imagens e o campo `pixels_por_cm`."
    ),
    version=__version__,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)


@app.get("/", tags=["Status"])
def root():
    return {"status": "online", "versao": __version__, "docs": "/docs"}


@app.get("/health", tags=["Status"])
def health():
    return {
        "api_status"      : "ok",
        "versao"          : __version__,
        "modelo_pronto"   : _model is not None,
        "modelo"          : os.path.basename(settings.MODEL_PATH),
        "pixels_por_cm"   : settings.PIXELS_POR_CM,
        "conf"            : settings.CONF_THRESH,
        "imgsz"           : settings.IMG_SIZE,
        "salva_historico" : settings.SALVAR_HISTORICO,
        "max_arquivos"    : settings.MAX_ARQUIVOS_POR_LOTE,
        "max_mb_arquivo"  : settings.MAX_MB_POR_ARQUIVO,
    }


@app.post("/analisar", tags=["Análise"])
def analisar_lote(
    files: List[UploadFile] = File(...),
    pixels_por_cm: float = Form(settings.PIXELS_POR_CM, gt=0, le=10000,
                                description="Escala da imagem: quantos pixels equivalem a 1 cm."),
    salvar_historico: bool = Form(True, description="Guarda apenas as métricas numéricas no histórico."),
    dominio: Optional[Literal["vinho", "mesa"]] = Form(
        None, description="Ajusta a faixa de raios do Hough pela escala (vinho: 6–18 mm; mesa: 10–30 mm). "
                          "Vazio = faixa fixa da E3 (6–32 px)."),
    min_suporte_borda: float = Form(0.0, ge=0, le=1,
                                    description="Descarta bagas com pouca borda no perímetro (parcialmente ocultas). 0 desliga."),
    lado_aruco_mm: Optional[float] = Form(None, gt=0, le=500,
                                          description="Lado do marcador ArUco (DICT_4X4_50) na foto. "
                                                      "Se encontrado, a escala é medida na própria imagem."),
    calibre_alvo_min_mm: Optional[float] = Form(None, gt=0, le=60),
    calibre_alvo_max_mm: Optional[float] = Form(None, gt=0, le=60),
    db: Session = Depends(get_db),
):
    if _model is None:
        raise HTTPException(503, "Modelo ainda não carregado.")
    alvo = None
    if calibre_alvo_min_mm is not None and calibre_alvo_max_mm is not None:
        if calibre_alvo_min_mm >= calibre_alvo_max_mm:
            raise HTTPException(422, "calibre_alvo_min_mm deve ser menor que calibre_alvo_max_mm.")
        alvo = (calibre_alvo_min_mm, calibre_alvo_max_mm)
    if len(files) > settings.MAX_ARQUIVOS_POR_LOTE:
        raise HTTPException(413, f"Envie no máximo {settings.MAX_ARQUIVOS_POR_LOTE} imagens por lote.")

    inicio_lote = time.perf_counter()
    persistir = settings.SALVAR_HISTORICO and salvar_historico
    lote = crud.criar_lote(db, datetime.now().strftime("%Y%m%d_%H%M%S"), pixels_por_cm) if persistir else None

    limite_bytes = int(settings.MAX_MB_POR_ARQUIVO * 1024 * 1024)
    resultados, csv_completo, erros = [], [], []

    for file in files:
        nome = os.path.basename(file.filename or "imagem")
        if not (file.content_type or "").startswith("image/"):
            erros.append({"arquivo": nome, "erro": "Arquivo não é uma imagem."})
            continue
        raw = file.file.read(limite_bytes + 1)
        if not raw:
            erros.append({"arquivo": nome, "erro": "Arquivo vazio."})
            continue
        if len(raw) > limite_bytes:
            erros.append({"arquivo": nome, "erro": f"Maior que {settings.MAX_MB_POR_ARQUIVO:.0f} MB."})
            continue

        try:
            img_bgr = pipeline.decodificar(raw)
            escala_img, origem_escala = pixels_por_cm, "informada"
            if lado_aruco_mm:
                aruco = pipeline.escala_por_aruco(img_bgr, lado_aruco_mm)
                if aruco:
                    escala_img, origem_escala = aruco["pixels_por_cm"], "aruco"
            if dominio:
                params = pipeline.parametros_por_escala(escala_img, dominio, min_suporte_borda=min_suporte_borda)
            else:
                params = pipeline.ParametrosBagas(min_suporte_borda=min_suporte_borda)
            with _model_lock:
                analise = pipeline.analisar(
                    _model, img_bgr, escala_img,
                    conf=settings.CONF_THRESH, imgsz=settings.IMG_SIZE,
                    params=params, calibre_alvo_mm=alvo,
                )
            analise["origem_escala"] = origem_escala
            imagem_b64 = pipeline.renderizar(img_bgr, analise)
        except ValueError as e:
            erros.append({"arquivo": nome, "erro": str(e)})
            continue
        finally:
            del raw

        publico = pipeline.resultado_publico(analise)
        imagem_id = None
        if lote is not None:
            imagem_id = crud.criar_imagem(db, lote.id, nome, publico).id

        linhas_csv = [
            {"Arquivo": nome, "Pixels_por_cm": publico["pixels_por_cm"], "Origem_Escala": origem_escala, **c}
            for c in publico["cachos"]
        ]
        csv_completo.extend(linhas_csv)
        resultados.append({
            "imagem_id"              : imagem_id,
            "fileName"               : nome,
            "processed_image"        : imagem_b64,
            "largura_px"             : publico["largura_px"],
            "altura_px"              : publico["altura_px"],
            "pixels_por_cm"          : publico["pixels_por_cm"],
            "origem_escala"          : publico["origem_escala"],
            "total_cachos_detectados": publico["total_cachos_detectados"],
            "cachos_com_medicao"     : publico["cachos_com_medicao"],
            "latencia_ms"            : publico["latencia_ms"],
            "csv_data"               : linhas_csv,
        })

    if not resultados:
        db.rollback()
        raise HTTPException(422, {"mensagem": "Nenhuma imagem válida foi processada.", "erros": erros})

    latencia_lote_ms = round((time.perf_counter() - inicio_lote) * 1000, 1)
    if lote is not None:
        crud.finalizar_lote(db, lote, len(resultados), latencia_lote_ms)
        db.commit()

    return {
        "lote_id"                  : lote.id if lote else None,
        "pixels_por_cm"            : pixels_por_cm,
        "total_imagens_processadas": len(resultados),
        "latencia_lote_ms"         : latencia_lote_ms,
        "resultados_individuais"   : resultados,
        "csv_completo"             : csv_completo,
        "erros"                    : erros,
    }


@app.get("/lotes", tags=["Histórico"])
def listar_lotes(skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    """Histórico: só números. Nenhuma imagem é armazenada."""
    limit = max(1, min(limit, 200))
    saida = []
    for lote in crud.listar_lotes(db, skip=skip, limit=limit):
        d = lote.to_dict()
        d["imagens"] = [img.to_dict(incluir_cachos=True) for img in lote.imagens]
        saida.append(d)
    return saida


@app.get("/lotes/{lote_id}", tags=["Histórico"])
def detalhe_lote(lote_id: int, db: Session = Depends(get_db)):
    lote = crud.buscar_lote(db, lote_id)
    if not lote:
        raise HTTPException(404, f"Lote {lote_id} não encontrado.")
    d = lote.to_dict()
    d["imagens"] = [img.to_dict(incluir_cachos=True) for img in lote.imagens]
    return d


@app.delete("/lotes/{lote_id}", tags=["Histórico"])
def apagar_lote(lote_id: int, db: Session = Depends(get_db)):
    if not crud.apagar_lote(db, lote_id):
        raise HTTPException(404, f"Lote {lote_id} não encontrado.")
    return {"apagado": lote_id}
