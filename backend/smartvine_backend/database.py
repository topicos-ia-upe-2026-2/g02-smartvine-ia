"""
database.py — Conexão via SQLAlchemy.

Padrão: SQLite local (`smartvine.db`), sem instalação extra.
MySQL (opcional): `pip install pymysql cryptography` e defina no .env
    DB_URL=mysql+pymysql://usuario:senha@localhost:3306/smartvine_e3
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from backend.smartvine_backend.config import settings

_is_sqlite = settings.DB_URL.startswith("sqlite")

engine = create_engine(
    settings.DB_URL,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False} if _is_sqlite else {},
    **({} if _is_sqlite else {"pool_size": 10, "max_overflow": 20}),
)

SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_tables():
    """Cria as tabelas se ainda não existirem (idempotente)."""
    from backend.smartvine_backend import models  # noqa: F401  (registra os modelos na Base)

    Base.metadata.create_all(bind=engine)
