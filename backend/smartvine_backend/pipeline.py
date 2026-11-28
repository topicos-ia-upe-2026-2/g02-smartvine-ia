"""
pipeline.py — Pré-processamento, inferência e pós-processamento do SmartVine.

Fluxo de uma imagem:
  1. Pré-processamento : decodifica bytes (JPG/PNG) → BGR; o Ultralytics faz
                         letterbox 640 px + normalização antes do ONNX.
  2. Inferência        : YOLOv8n-seg ajustado no WGISD (best.onnx), 1 classe.
                         `retina_masks=True` → máscaras na resolução original.
  3. Pós-processamento : para cada máscara de cacho, CLAHE + Hough localiza
                         até `max_bagas` bagas; diâmetro em px e conversão
                         para mm com a escala informada (px/cm).
  4. Renderização      : contornos, círculos e rótulos desenhados com OpenCV.

O mesmo módulo é usado pela API (main.py) e pela avaliação (avaliacao/).
"""

from __future__ import annotations

import base64
import time
from dataclasses import dataclass

import cv2
import numpy as np

COR_CACHO = (0, 255, 0)        # BGR verde
COR_SEM_DADOS = (0, 165, 255)  # BGR laranja
COR_BAGA = (0, 0, 255)         # BGR vermelho
COR_CENTRO = (0, 255, 255)     # BGR amarelo


@dataclass
class ParametrosBagas:
    """Parâmetros do módulo de bagas.

    Os valores padrão são os da E2/E3 (paridade com o APK). `min_suporte_borda`
    descarta círculos com pouca borda real no perímetro (bagas parcialmente
    ocultas, que enviesam o diâmetro para baixo); 0 desliga o filtro.
    """

    max_bagas: int = 5
    min_raio_px: int = 6
    max_raio_px: int = 32
    min_dist_px: int = 15
    min_suporte_borda: float = 0.0
    max_sobreposicao: float = 0.2


# Faixa de diâmetro esperada (mm) por domínio, usada para converter a faixa de
# raios do Hough a partir da escala. Uva de vinho (WGISD): bagas pequenas;
# uva de mesa (ex.: BRS Vitória no Vale do São Francisco): bagas maiores.
FAIXA_DIAMETRO_MM: dict[str, tuple[float, float]] = {
    "vinho": (6.0, 18.0),
    "mesa": (10.0, 30.0),
}

# Calibre-alvo de colheita (mm) usado para orientar a decisão do produtor.
# Valores de referência a confirmar com o produtor na entrevista de campo.
CALIBRE_ALVO_MM: dict[str, tuple[float, float]] = {
    "vitoria": (18.0, 22.0),
}


def parametros_por_escala(pixels_por_cm: float, dominio: str = "vinho", **extra) -> ParametrosBagas:
    """Converte a faixa de diâmetro esperada (mm) do domínio em raios do Hough (px)."""
    if dominio not in FAIXA_DIAMETRO_MM:
        raise ValueError(f"Domínio desconhecido: {dominio!r}. Use um de {sorted(FAIXA_DIAMETRO_MM)}.")
    d_min_mm, d_max_mm = FAIXA_DIAMETRO_MM[dominio]
    px_por_mm = pixels_por_cm / 10.0
    min_raio = max(3, int(np.floor(d_min_mm / 2 * px_por_mm)))
    max_raio = max(min_raio + 2, int(np.ceil(d_max_mm / 2 * px_por_mm)))
    return ParametrosBagas(
        min_raio_px=min_raio,
        max_raio_px=max_raio,
        min_dist_px=max(5, int(round(1.5 * min_raio))),
        **extra,
    )


def escala_por_aruco(img_bgr: np.ndarray, lado_mm: float, dicionario: str = "DICT_4X4_50") -> dict | None:
    """Estima px/cm a partir de um marcador ArUco de lado conhecido no plano do cacho.

    Retorna {"pixels_por_cm", "marcadores", "lado_medio_px"} ou None se nenhum
    marcador for encontrado. Requer OpenCV >= 4.7 (módulo `cv2.aruco`).
    """
    if not hasattr(cv2, "aruco"):
        raise RuntimeError("Este OpenCV não tem o módulo aruco (use opencv-python-headless >= 4.7).")
    dic = cv2.aruco.getPredefinedDictionary(getattr(cv2.aruco, dicionario))
    detector = cv2.aruco.ArucoDetector(dic, cv2.aruco.DetectorParameters())
    cinza = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    cantos, ids, _ = detector.detectMarkers(cinza)
    if ids is None or len(cantos) == 0:
        return None
    lados = []
    for c in cantos:
        pts = c.reshape(4, 2)
        lados.extend(float(np.linalg.norm(pts[i] - pts[(i + 1) % 4])) for i in range(4))
    lado_px = float(np.mean(lados))
    return {
        "pixels_por_cm": round(lado_px / (lado_mm / 10.0), 3),
        "marcadores": int(len(ids)),
        "lado_medio_px": round(lado_px, 2),
    }


def classificar_calibre(diametro_mm: float, alvo_mm: tuple[float, float] | None) -> str | None:
    if alvo_mm is None:
        return None
    lo, hi = alvo_mm
    if diametro_mm < lo:
        return "abaixo do alvo"
    if diametro_mm > hi:
        return "acima do alvo"
    return "dentro do alvo"


def carregar_modelo(caminho: str):
    from ultralytics import YOLO

    return YOLO(caminho, task="segment")


def decodificar(img_bytes: bytes) -> np.ndarray:
    arr = np.frombuffer(img_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Não foi possível decodificar a imagem (use JPG ou PNG).")
    return img


_ANGULOS = np.linspace(0, 2 * np.pi, 48, endpoint=False)


def _suporte_borda(bordas: np.ndarray, x: int, y: int, r: int) -> float:
    """Fração do perímetro do círculo que coincide com borda (Canny dilatado)."""
    h, w = bordas.shape
    xs = np.clip(np.round(x + r * np.cos(_ANGULOS)).astype(int), 0, w - 1)
    ys = np.clip(np.round(y + r * np.sin(_ANGULOS)).astype(int), 0, h - 1)
    return float(np.mean(bordas[ys, xs] > 0))


def encontrar_bagas_detalhado(img_rgb: np.ndarray, mascara: np.ndarray, p: ParametrosBagas) -> list[dict]:
    """Localiza bagas dentro da máscara de um cacho.

    Trabalha na resolução em que `img_rgb` e `mascara` estão (no protótipo, a
    resolução original da foto, pois a inferência usa `retina_masks=True`).
    Cada baga: {"x", "y", "r", "suporte_borda"} em px.
    """
    # Sem recorte: o CLAHE usa uma grade de 8x8 blocos sobre a imagem inteira, e
    # recortar mudaria os resultados (e a paridade com o APK).
    mask_c = (mascara > 0).astype(np.uint8)
    if p.max_bagas <= 0 or not mask_c.any():
        return []
    x0 = y0 = 0

    isolada = cv2.bitwise_and(img_rgb, img_rgb, mask=mask_c)
    gray = cv2.cvtColor(isolada, cv2.COLOR_RGB2GRAY)
    enhanced = cv2.createCLAHE(clipLimit=4.0, tileGridSize=(8, 8)).apply(gray)
    enhanced = cv2.GaussianBlur(enhanced, (3, 3), 0)
    circles = cv2.HoughCircles(
        enhanced, cv2.HOUGH_GRADIENT, dp=1.0, minDist=p.min_dist_px,
        param1=50, param2=25, minRadius=p.min_raio_px, maxRadius=p.max_raio_px,
    )
    if circles is None:
        return []

    bordas = cv2.dilate(cv2.Canny(enhanced, 25, 50), np.ones((3, 3), np.uint8))
    dist_map = cv2.distanceTransform(mask_c, cv2.DIST_L2, 5)
    h, w = mask_c.shape
    candidatos = []
    for x, y, r in np.round(circles[0]).astype(int):
        if not (0 <= y < h and 0 <= x < w) or mask_c[y, x] == 0:
            continue
        dist_borda = float(dist_map[y, x])
        if dist_borda <= r * 0.5:
            continue
        suporte = _suporte_borda(bordas, int(x), int(y), int(r))
        if suporte < p.min_suporte_borda:
            continue
        candidatos.append((int(x), int(y), int(r), dist_borda, suporte))

    candidatos.sort(key=lambda c: c[3], reverse=True)
    fator = 1.0 - p.max_sobreposicao
    bagas: list[dict] = []
    for cx, cy, r1, _, suporte in candidatos:
        if any(np.hypot(cx - b["x"] + x0, cy - b["y"] + y0) < (r1 + b["r"]) * fator for b in bagas):
            continue
        bagas.append({"x": cx + int(x0), "y": cy + int(y0), "r": r1, "suporte_borda": round(suporte, 3)})
        if len(bagas) >= p.max_bagas:
            break
    return bagas


def encontrar_bagas(img_rgb: np.ndarray, mascara: np.ndarray, p: ParametrosBagas) -> list[tuple[int, int, int]]:
    """Localiza bagas (x, y, raio em px) dentro da máscara de um cacho."""
    return [(b["x"], b["y"], b["r"]) for b in encontrar_bagas_detalhado(img_rgb, mascara, p)]


def _px_para_mm(px: float, pixels_por_cm: float) -> float:
    return px / pixels_por_cm * 10.0


def analisar(
    model,
    img_bgr: np.ndarray,
    pixels_por_cm: float,
    conf: float = 0.25,
    imgsz: int = 640,
    params: ParametrosBagas | None = None,
    calibre_alvo_mm: tuple[float, float] | None = None,
) -> dict:
    """Roda inferência + medição de bagas. Não grava nada em disco.

    `calibre_alvo_mm=(min, max)` acrescenta a cada cacho a situação em relação
    ao calibre-alvo da variedade (abaixo / dentro / acima do alvo).
    """
    params = params or ParametrosBagas()
    t0 = time.perf_counter()
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    altura, largura = img_bgr.shape[:2]

    t1 = time.perf_counter()
    res = model.predict(img_bgr, conf=conf, imgsz=imgsz, retina_masks=True, verbose=False)[0]
    t2 = time.perf_counter()

    mascaras: list[np.ndarray] = []
    poligonos: list[np.ndarray] = []
    confiancas: list[float] = []
    caixas = np.zeros((0, 4))
    if res.masks is not None:
        for m in res.masks.data.cpu().numpy():
            if m.shape != (altura, largura):
                m = cv2.resize(m, (largura, altura), interpolation=cv2.INTER_NEAREST)
            mascaras.append(m > 0.5)
        poligonos = [np.asarray(p, dtype=np.float32) for p in res.masks.xy]
        confiancas = [float(c) for c in res.boxes.conf.cpu().numpy()]
        caixas = res.boxes.xyxy.cpu().numpy()

    cachos, bagas_por_cacho = [], []
    for i, mascara in enumerate(mascaras):
        detalhe = encontrar_bagas_detalhado(img_rgb, mascara, params)
        bagas = [(b["x"], b["y"], b["r"]) for b in detalhe]
        bagas_por_cacho.append(bagas)
        if not bagas:
            continue
        diam_px = [2.0 * r for _, _, r in bagas]
        medio_px = float(np.mean(diam_px))
        medio_mm = _px_para_mm(medio_px, pixels_por_cm)
        extra = {"Suporte_Borda_Medio": round(float(np.mean([b["suporte_borda"] for b in detalhe])), 3)}
        situacao = classificar_calibre(medio_mm, calibre_alvo_mm)
        if situacao is not None:
            extra["Situacao_Calibre"] = situacao
        cachos.append({
            "Cacho_ID"         : i + 1,
            "Confianca"        : round(confiancas[i], 3),
            "Qtd_Bagas"        : len(bagas),
            "Diametro_Min_px"  : round(min(diam_px), 2),
            "Diametro_Medio_px": round(medio_px, 2),
            "Diametro_Max_px"  : round(max(diam_px), 2),
            "Diametro_Min_mm"  : round(_px_para_mm(min(diam_px), pixels_por_cm), 2),
            "Diametro_Medio_mm": round(medio_mm, 2),
            "Diametro_Max_mm"  : round(_px_para_mm(max(diam_px), pixels_por_cm), 2),
            **extra,
        })
    t3 = time.perf_counter()

    return {
        "largura_px"             : largura,
        "altura_px"              : altura,
        "pixels_por_cm"          : pixels_por_cm,
        "total_cachos_detectados": len(mascaras),
        "cachos_com_medicao"     : len(cachos),
        "cachos"                 : cachos,
        "latencia_ms": {
            "pre_processamento": round((t1 - t0) * 1000, 1),
            "inferencia"       : round((t2 - t1) * 1000, 1),
            "pos_processamento": round((t3 - t2) * 1000, 1),
            "total"            : round((t3 - t0) * 1000, 1),
        },
        "_mascaras"  : mascaras,
        "_poligonos" : poligonos,
        "_confiancas": np.asarray(confiancas),
        "_caixas"    : caixas,
        "_bagas"     : bagas_por_cacho,
    }


def renderizar(img_bgr: np.ndarray, analise: dict, largura_max: int = 1600) -> str:
    """Desenha as anotações e devolve JPEG em base64 (somente em memória)."""
    vis = img_bgr.copy()
    espessura = max(2, round(max(vis.shape[:2]) / 800))
    medidos = {c["Cacho_ID"]: c for c in analise["cachos"]}

    for i, poly in enumerate(analise["_poligonos"]):
        if len(poly) < 3:
            continue
        cacho_id = i + 1
        pts = poly.astype(np.int32).reshape(-1, 1, 2)
        cor = COR_CACHO if cacho_id in medidos else COR_SEM_DADOS
        cv2.polylines(vis, [pts], True, cor, espessura, cv2.LINE_AA)
        for bx, by, br in analise["_bagas"][i]:
            cv2.circle(vis, (bx, by), br, COR_BAGA, espessura, cv2.LINE_AA)
            cv2.circle(vis, (bx, by), espessura + 1, COR_CENTRO, -1, cv2.LINE_AA)

        c = medidos.get(cacho_id)
        texto = f"#{cacho_id}: {c['Diametro_Medio_mm']:.1f} mm" if c else f"#{cacho_id}: sem medida"
        x0, y0 = int(poly[:, 0].min()), int(poly[:, 1].min())
        escala = 0.5 * espessura
        (tw, th), _ = cv2.getTextSize(texto, cv2.FONT_HERSHEY_SIMPLEX, escala, espessura)
        y0 = max(th + 8, y0 - 6)
        cv2.rectangle(vis, (x0, y0 - th - 6), (x0 + tw + 8, y0 + 4), cor, -1)
        cv2.putText(vis, texto, (x0 + 4, y0), cv2.FONT_HERSHEY_SIMPLEX, escala, (0, 0, 0), espessura, cv2.LINE_AA)

    h, w = vis.shape[:2]
    if w > largura_max:
        vis = cv2.resize(vis, (largura_max, round(h * largura_max / w)), interpolation=cv2.INTER_AREA)
    ok, buf = cv2.imencode(".jpg", vis, [cv2.IMWRITE_JPEG_QUALITY, 88])
    if not ok:
        raise RuntimeError("Falha ao codificar a imagem anotada.")
    return base64.b64encode(buf.tobytes()).decode("ascii")


def resultado_publico(analise: dict) -> dict:
    """Remove os campos internos (máscaras, polígonos) antes de responder."""
    return {k: v for k, v in analise.items() if not k.startswith("_")}
