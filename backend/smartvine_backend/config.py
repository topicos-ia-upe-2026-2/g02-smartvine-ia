"""
config.py — Configurações via variáveis de ambiente / arquivo .env.

Copie `.env.example` para `.env` e ajuste. O `.env` NÃO é versionado.
"""

from pydantic import ConfigDict
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    MODEL_PATH: str = "modelos/best.onnx"

    # Valor PADRÃO da escala. O usuário pode informar outro valor por
    # requisição (campo `pixels_por_cm` do POST /analisar).
    PIXELS_POR_CM: float = 42.0

    # Mesmo limiar e resolução usados na avaliação da E2/E3 (conf = 0,25; 640 px).
    CONF_THRESH: float = 0.25
    IMG_SIZE: int = 640

    # Histórico guarda APENAS métricas numéricas (nenhuma imagem e nenhum CSV
    # são gravados em disco). SQLite local por padrão; MySQL opcional, ex.:
    # DB_URL=mysql+pymysql://usuario:senha@localhost:3306/smartvine_e3
    DB_URL: str = "sqlite:///./smartvine.db"
    SALVAR_HISTORICO: bool = True

    # Limites de entrada
    MAX_ARQUIVOS_POR_LOTE: int = 20
    MAX_MB_POR_ARQUIVO: float = 15.0

    # Origens autorizadas a chamar a API (separadas por vírgula)
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    model_config = ConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
