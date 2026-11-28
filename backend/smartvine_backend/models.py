"""
models.py — Modelos ORM (lotes → imagens → cachos).

Na E3 o histórico guarda somente números (contagens, diâmetros, escala e
latência). Nenhum arquivo de imagem ou CSV é gravado no servidor.
"""

from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from backend.smartvine_backend.database import Base


def _agora():
    return datetime.now(timezone.utc)


def _iso(dt):
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


class Lote(Base):
    """Uma chamada POST /analisar com uma ou mais imagens."""

    __tablename__ = "lotes"

    id            = Column(Integer, primary_key=True, index=True)
    timestamp_str = Column(String(20), nullable=False)
    total_imagens = Column(Integer, default=0)
    pixels_por_cm = Column(Float, nullable=False)
    latencia_ms   = Column(Float, nullable=True)
    created_at    = Column(DateTime(timezone=True), default=_agora)

    imagens = relationship("Imagem", back_populates="lote", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id"           : self.id,
            "timestamp_str": self.timestamp_str,
            "total_imagens": self.total_imagens,
            "pixels_por_cm": self.pixels_por_cm,
            "latencia_ms"  : self.latencia_ms,
            "created_at"   : _iso(self.created_at),
        }


class Imagem(Base):
    """Metadados de uma imagem processada (o arquivo em si não é guardado)."""

    __tablename__ = "imagens"

    id                      = Column(Integer, primary_key=True, index=True)
    lote_id                 = Column(Integer, ForeignKey("lotes.id", ondelete="CASCADE"), nullable=False, index=True)
    filename                = Column(String(255), nullable=False)
    largura_px              = Column(Integer, nullable=True)
    altura_px               = Column(Integer, nullable=True)
    total_cachos_detectados = Column(Integer, default=0)
    cachos_com_medicao      = Column(Integer, default=0)
    latencia_ms             = Column(Float, nullable=True)
    created_at              = Column(DateTime(timezone=True), default=_agora)

    lote   = relationship("Lote", back_populates="imagens")
    cachos = relationship("Cacho", back_populates="imagem", cascade="all, delete-orphan")

    def to_dict(self, incluir_cachos: bool = False):
        d = {
            "id"                     : self.id,
            "lote_id"                : self.lote_id,
            "filename"               : self.filename,
            "largura_px"             : self.largura_px,
            "altura_px"              : self.altura_px,
            "total_cachos_detectados": self.total_cachos_detectados,
            "cachos_com_medicao"     : self.cachos_com_medicao,
            "latencia_ms"            : self.latencia_ms,
            "created_at"             : _iso(self.created_at),
        }
        if incluir_cachos:
            d["cachos"] = [c.to_dict() for c in self.cachos]
        return d


class Cacho(Base):
    """Cacho detectado em uma imagem, com as medidas das bagas amostradas."""

    __tablename__ = "cachos"

    id                = Column(Integer, primary_key=True, index=True)
    imagem_id         = Column(Integer, ForeignKey("imagens.id", ondelete="CASCADE"), nullable=False, index=True)
    cacho_id          = Column(Integer, nullable=False)
    confianca         = Column(Float, nullable=True)
    qtd_bagas         = Column(Integer, default=0)
    diametro_min_px   = Column(Float, nullable=True)
    diametro_medio_px = Column(Float, nullable=True)
    diametro_max_px   = Column(Float, nullable=True)
    diametro_min_mm   = Column(Float, nullable=True)
    diametro_medio_mm = Column(Float, nullable=True)
    diametro_max_mm   = Column(Float, nullable=True)

    imagem = relationship("Imagem", back_populates="cachos")

    def to_dict(self):
        return {
            "cacho_id"         : self.cacho_id,
            "confianca"        : self.confianca,
            "qtd_bagas"        : self.qtd_bagas,
            "diametro_min_px"  : self.diametro_min_px,
            "diametro_medio_px": self.diametro_medio_px,
            "diametro_max_px"  : self.diametro_max_px,
            "diametro_min_mm"  : self.diametro_min_mm,
            "diametro_medio_mm": self.diametro_medio_mm,
            "diametro_max_mm"  : self.diametro_max_mm,
        }
