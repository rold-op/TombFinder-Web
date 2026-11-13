import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)

DEFAULT_SQLITE_URL = f"sqlite:///{os.path.join(DATA_DIR, 'tombfinder.db')}"
DEFAULT_MYSQL_URL = "mysql+pymysql://root:admin@127.0.0.1:3306/tombfinder"

DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_MYSQL_URL)

try:
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {}
    )
    with engine.connect() as conn:
        pass
except Exception:
    DATABASE_URL = DEFAULT_SQLITE_URL
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False}
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
