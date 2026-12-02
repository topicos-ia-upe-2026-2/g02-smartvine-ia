"""
crud.py — Acesso ao banco (Create / Read / Delete). Só métricas numéricas.
"""

from sqlalchemy.orm import Session, selectinload

from backend.smartvine_backend.models import Cacho, Imagem, Lote


def criar_lote(db: Session, timestamp_str: str, pixels_por_cm: float) -> Lote:
    lote = Lote(timestamp_str=timestamp_str, pixels_por_cm=pixels_por_cm)
    db.add(lote)
    db.flush()
    return lote


def criar_imagem(db: Session, lote_id: int, filename: str, resultado: dict) -> Imagem:
    img = Imagem(
        lote_id                 = lote_id,
        filename                = filename,
        largura_px              = resultado["largura_px"],
        altura_px               = resultado["altura_px"],
        total_cachos_detectados = resultado["total_cachos_detectados"],
        cachos_com_medicao      = resultado["cachos_com_medicao"],
        latencia_ms             = resultado["latencia_ms"]["total"],
    )
    db.add(img)
    db.flush()
    db.add_all(
        Cacho(
            imagem_id         = img.id,
            cacho_id          = c["Cacho_ID"],
            confianca         = c["Confianca"],
            qtd_bagas         = c["Qtd_Bagas"],
            diametro_min_px   = c["Diametro_Min_px"],
            diametro_medio_px = c["Diametro_Medio_px"],
            diametro_max_px   = c["Diametro_Max_px"],
            diametro_min_mm   = c["Diametro_Min_mm"],
            diametro_medio_mm = c["Diametro_Medio_mm"],
            diametro_max_mm   = c["Diametro_Max_mm"],
        )
        for c in resultado["cachos"]
    )
    return img


def finalizar_lote(db: Session, lote: Lote, total_imagens: int, latencia_ms: float):
    lote.total_imagens = total_imagens
    lote.latencia_ms = latencia_ms


def listar_lotes(db: Session, skip: int = 0, limit: int = 50) -> list[Lote]:
    return (
        db.query(Lote)
        .options(selectinload(Lote.imagens).selectinload(Imagem.cachos))
        .order_by(Lote.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


def buscar_lote(db: Session, lote_id: int) -> Lote | None:
    return (
        db.query(Lote)
        .options(selectinload(Lote.imagens).selectinload(Imagem.cachos))
        .filter(Lote.id == lote_id)
        .first()
    )


def apagar_lote(db: Session, lote_id: int) -> bool:
    lote = db.get(Lote, lote_id)
    if not lote:
        return False
    db.delete(lote)
    db.commit()
    return True
