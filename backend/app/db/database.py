"""SQLite engine and session management."""

from collections.abc import Generator
from pathlib import Path

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import settings


class Base(DeclarativeBase):
    """Base class for SQLAlchemy ORM models."""


def _is_sqlite(database_url: str) -> bool:
    return make_url(database_url).drivername.startswith("sqlite")


def _is_in_memory_sqlite(database_url: str) -> bool:
    url = make_url(database_url)
    if not url.drivername.startswith("sqlite"):
        return False
    db_name = url.database or ""
    return db_name in ("", ":memory:") or db_name.startswith("file::memory:")


def create_db_engine(database_url: str) -> Engine:
    """Create a SQLAlchemy engine configured for SQLite WAL and busy_timeout."""
    connect_args: dict[str, object] = {}
    engine_kwargs: dict[str, object] = {"future": True}

    is_sqlite = _is_sqlite(database_url)
    is_memory = _is_in_memory_sqlite(database_url)

    if is_sqlite:
        connect_args["check_same_thread"] = False
        if is_memory:
            engine_kwargs["poolclass"] = StaticPool
        else:
            db_path = make_url(database_url).database
            if db_path and not db_path.startswith("file:"):
                parent = Path(db_path).expanduser().parent
                if str(parent) not in ("", "."):
                    parent.mkdir(parents=True, exist_ok=True)

    eng = create_engine(database_url, connect_args=connect_args, **engine_kwargs)

    if is_sqlite:

        @event.listens_for(eng, "connect")
        def _set_sqlite_pragmas(dbapi_connection, _connection_record) -> None:
            cursor = dbapi_connection.cursor()
            try:
                cursor.execute("PRAGMA busy_timeout=5000")
                if not is_memory:
                    cursor.execute("PRAGMA journal_mode=WAL")
            finally:
                cursor.close()

    return eng


engine: Engine = create_db_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def init_db(target_engine: Engine | None = None) -> None:
    """Initialize database schema and pragmas."""
    from app.db import models  # noqa: F401 - register ORM tables on Base.metadata

    Base.metadata.create_all(bind=target_engine or engine)


def get_session() -> Generator[Session, None, None]:
    """Yield a SQLAlchemy session and close it afterward."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
