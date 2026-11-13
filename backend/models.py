from sqlalchemy import Column, Integer, String, Text, Float, DateTime
from sqlalchemy.sql import func
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(120), unique=True, index=True, nullable=False)
    role = Column(String(50), default="Registrar")
    avatar_url = Column(String(500), nullable=True)
    status = Column(String(30), default="Active")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class DeceasedRecord(Base):
    __tablename__ = "deceased_records"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(150), index=True, nullable=False)
    birth_date = Column(String(30), nullable=True)
    death_date = Column(String(30), nullable=True)
    cemetery_name = Column(String(150), default="Cabadbaran Public Cemetery")
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    tombstone_image_url = Column(String(500), nullable=True)
    epitaph = Column(Text, nullable=True)
    status = Column(String(50), default="Verified & Published")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class OCRTask(Base):
    __tablename__ = "ocr_tasks"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(200), nullable=False)
    image_url = Column(String(500), nullable=False)
    raw_extracted_text = Column(Text, nullable=True)
    confidence_score = Column(Float, default=0.0)
    suggested_name = Column(String(150), nullable=True)
    suggested_birth_date = Column(String(50), nullable=True)
    suggested_death_date = Column(String(50), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    status = Column(String(50), default="Pending Review")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
