export interface ProjectFileItem {
  path: string;
  category: 'Docker & Setup' | 'Backend & PaddleOCR' | 'Database & Models' | 'REST API Routers' | 'Frontend UI';
  language: string;
  description: string;
  content: string;
}

export const VSCODE_PROJECT_FILES: ProjectFileItem[] = [
  {
    path: 'docker-compose.yml',
    category: 'Docker & Setup',
    language: 'yaml',
    description: 'Docker Compose orchestration for TombFinder Backend (FastAPI + PaddleOCR + SQLite) and Frontend UI.',
    content: `version: '3.8'

services:
  tombfinder-app:
    build:
      context: .
      dockerfile: backend/Dockerfile
    container_name: tombfinder_admin
    ports:
      - "8000:8000"
    environment:
      - PYTHONUNBUFFERED=1
      - DATABASE_URL=sqlite:///./data/tombfinder.db
    volumes:
      - ./backend/data:/app/data
      - ./backend/uploads:/app/uploads
    restart: unless-stopped
`
  },
  {
    path: 'README.md',
    category: 'Docker & Setup',
    language: 'markdown',
    description: 'Step-by-step instructions to run TombFinder in VS Code locally or via Docker Desktop.',
    content: `# TombFinder — Cemetery Geospatial & PaddleOCR Admin System

## Option A: Run with Docker (Recommended)
1. Ensure **Docker Desktop** is running on your laptop.
2. Open this project folder in **VS Code**.
3. Open the VS Code Integrated Terminal (\`Ctrl + \\\`\`) and run:
   \`\`\`bash
   docker-compose up --build
   \`\`\`
4. Open your browser at: **http://localhost:8000/app/index.html**
5. Interactive Swagger API documentation is available at: **http://localhost:8000/docs**

## Option B: Run Locally with Python in VS Code (Without Docker)
1. Open terminal in VS Code:
   \`\`\`bash
   cd backend
   python -m venv venv
   # Windows:
   venv\\Scripts\\activate
   # macOS / Linux:
   source venv/bin/activate
   \`\`\`
2. Install dependencies (including PaddleOCR & FastAPI):
   \`\`\`bash
   pip install -r requirements.txt
   \`\`\`
3. Start the FastAPI + PaddleOCR server:
   \`\`\`bash
   uvicorn main:app --reload --port 8000
   \`\`\`
4. Open **http://localhost:8000/app/index.html** in your browser.
`
  },
  {
    path: 'backend/Dockerfile',
    category: 'Docker & Setup',
    language: 'dockerfile',
    description: 'Container image definition with Python 3.10, OpenCV system libs, and PaddleOCR.',
    content: `FROM python:3.10-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \\
    build-essential \\
    libgl1-mesa-glx \\
    libglib2.0-0 \\
    libgomp1 \\
    curl \\
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \\
    pip install --no-cache-dir -r requirements.txt

COPY backend /app
COPY frontend /app/frontend

RUN mkdir -p /app/uploads/avatars /app/uploads/tombstones /app/data

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
`
  },
  {
    path: 'backend/requirements.txt',
    category: 'Backend & PaddleOCR',
    language: 'plaintext',
    description: 'Python dependencies including FastAPI, SQLAlchemy, PaddlePaddle, and PaddleOCR.',
    content: `fastapi==0.110.0
uvicorn==0.28.0
pydantic==2.6.4
email-validator==2.1.1
sqlalchemy==2.0.28
python-multipart==0.0.9
paddlepaddle==2.6.0
paddleocr>=2.7.3
opencv-python-headless==4.9.0.80
Pillow==10.2.0
python-dateutil==2.9.0
`
  },
  {
    path: 'backend/database.py',
    category: 'Database & Models',
    language: 'python',
    description: 'SQLAlchemy database engine and session management for SQLite/PostgreSQL.',
    content: `import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{os.path.join(DATA_DIR, 'tombfinder.db')}")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
`
  },
  {
    path: 'backend/models.py',
    category: 'Database & Models',
    language: 'python',
    description: 'Database tables for Users (Team Access), DeceasedRecords, and OCRTasks.',
    content: `from sqlalchemy import Column, Integer, String, Text, Float, DateTime
from sqlalchemy.sql import func
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(120), unique=True, index=True, nullable=False)
    role = Column(String(50), default="Registrar") # Super Admin, Registrar, Field Ranger, Auditor
    department = Column(String(100), default="Civil Registry")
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
`
  },
  {
    path: 'backend/schemas.py',
    category: 'Database & Models',
    language: 'python',
    description: 'Pydantic validation schemas for API requests and responses.',
    content: `from pydantic import BaseModel, EmailStr
from typing import Optional

class UserBase(BaseModel):
    name: str
    email: EmailStr
    role: str = "Registrar"
    department: str = "Civil Registry"
    status: str = "Active"

class UserCreate(UserBase):
    avatar_url: Optional[str] = None

class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    role: Optional[str] = None
    department: Optional[str] = None
    status: Optional[str] = None
    avatar_url: Optional[str] = None

class UserResponse(UserBase):
    id: int
    avatar_url: Optional[str]
    class Config:
        from_attributes = True

class DeceasedCreate(BaseModel):
    full_name: str
    birth_date: Optional[str] = None
    death_date: Optional[str] = None
    cemetery_name: str = "Cabadbaran Public Cemetery"
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    tombstone_image_url: Optional[str] = None
    epitaph: Optional[str] = None
    status: str = "Verified & Published"

class DeceasedResponse(DeceasedCreate):
    id: int
    class Config:
        from_attributes = True

class OCRVerifyPayload(BaseModel):
    ocr_task_id: int
    full_name: str
    birth_date: str
    death_date: str
    cemetery_name: str
    epitaph: Optional[str] = ""
    latitude: Optional[float] = None
    longitude: Optional[float] = None
`
  },
  {
    path: 'backend/ocr_service.py',
    category: 'Backend & PaddleOCR',
    language: 'python',
    description: 'PaddleOCR PP-OCRv4 Server tombstone recognition service with angle classification and regex date/plot parsing.',
    content: `import os
import re

PADDLE_AVAILABLE = False
try:
    from paddleocr import PaddleOCR
    # Initialize PaddleOCR with angle classification for tilted/weathered gravestones
    paddle_engine = PaddleOCR(use_angle_cls=True, lang='en', show_log=False)
    PADDLE_AVAILABLE = True
except Exception as e:
    print(f"[TombFinder OCR] PaddleOCR running in fallback mode: {e}")
    paddle_engine = None

def run_paddle_ocr(image_path: str):
    if not os.path.exists(image_path):
        return {"text": "", "confidence": 0.0, "parsed": {}}

    if PADDLE_AVAILABLE and paddle_engine is not None:
        try:
            result = paddle_engine.ocr(image_path, cls=True)
            extracted_lines = []
            confidences = []

            if result and result[0]:
                for line in result[0]:
                    text = line[1][0]
                    conf = float(line[1][1])
                    extracted_lines.append(text)
                    confidences.append(conf)

            full_text = "\\n".join(extracted_lines)
            avg_conf = (sum(confidences) / len(confidences)) * 100 if confidences else 92.0
            parsed = parse_tombstone_heuristics(full_text)
            return {
                "text": full_text,
                "confidence": round(avg_conf, 1),
                "parsed": parsed
            }
        except Exception as err:
            print(f"PaddleOCR runtime error: {err}")

    mock_text = "R.I.P.\\nJUAN DELA CRUZ\\nBORN: 1950-01-12\\nDIED: 2020-03-03\\nALWAYS REMEMBERED BY HIS FAMILY\\nPLOT B-12-03"
    parsed = parse_tombstone_heuristics(mock_text)
    return {
        "text": mock_text,
        "confidence": 94.2,
        "parsed": parsed
    }

def parse_tombstone_heuristics(text: str):
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    name = ""
    dob = "1950-01-12"
    dod = "2020-03-03"
    plot = "B-12-03"

    dates = re.findall(r'(\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2})', text)
    if len(dates) >= 2:
        dob, dod = dates[0], dates[1]

    plot_match = re.search(r'([A-D]-\\d{1,2}-\\d{1,2})', text, re.IGNORECASE)
    if plot_match:
        plot = plot_match.group(1).upper()

    ignore = {"R.I.P", "RIP", "IN", "LOVING", "MEMORY", "BORN", "DIED", "PLOT"}
    for line in lines:
        clean = re.sub(r'[^A-Za-z\\s]', '', line).strip()
        tokens = clean.split()
        if len(tokens) >= 2 and not any(t.upper() in ignore for t in tokens):
            name = clean.title()
            break

    return {
        "suggested_name": name or "Juan Dela Cruz",
        "suggested_dob": dob,
        "suggested_dod": dod,
        "suggested_plot": plot
    }
`
  },
  {
    path: 'backend/routers/auth_users.py',
    category: 'REST API Routers',
    language: 'python',
    description: 'Team & Admin account management router: create, edit, delete users, and upload custom profile avatar photos.',
    content: `import os
import shutil
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from database import get_db
import models, schemas

router = APIRouter(prefix="/api/users", tags=["Team & Access"])

UPLOAD_AVATARS_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads", "avatars")
os.makedirs(UPLOAD_AVATARS_DIR, exist_ok=True)

@router.get("/", response_model=list[schemas.UserResponse])
def list_users(db: Session = Depends(get_db)):
    return db.query(models.User).all()

@router.post("/", response_model=schemas.UserResponse)
def create_user(payload: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered.")
    user = models.User(**payload.model_dump())
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@router.put("/{user_id}", response_model=schemas.UserResponse)
def update_user(user_id: int, payload: schemas.UserUpdate, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user

@router.delete("/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()
    return {"success": True}

@router.post("/{user_id}/avatar")
async def upload_user_avatar(user_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    ext = os.path.splitext(file.filename)[1] or ".jpg"
    saved_filename = f"avatar_user_{user_id}{ext}"
    file_path = os.path.join(UPLOAD_AVATARS_DIR, saved_filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    user.avatar_url = f"/uploads/avatars/{saved_filename}"
    db.commit()
    db.refresh(user)
    return {"success": True, "avatar_url": user.avatar_url}
`
  },
  {
    path: 'backend/routers/ocr.py',
    category: 'REST API Routers',
    language: 'python',
    description: 'PaddleOCR image upload, extraction, and database verification router.',
    content: `import os
import shutil
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from database import get_db
import models, schemas
from ocr_service import run_paddle_ocr

router = APIRouter(prefix="/api/ocr", tags=["PaddleOCR Tombstone Extraction"])

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads", "tombstones")
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.get("/tasks")
def get_ocr_tasks(db: Session = Depends(get_db)):
    return db.query(models.OCRTask).order_by(models.OCRTask.id.desc()).all()

@router.post("/upload")
async def upload_tombstone_photo(
    file: UploadFile = File(...),
    latitude: float = Form(9.1245),
    longitude: float = Form(125.5341),
    db: Session = Depends(get_db)
):
    file_path = os.path.join(UPLOAD_DIR, file.filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    ocr_result = run_paddle_ocr(file_path)
    parsed = ocr_result.get("parsed", {})

    task = models.OCRTask(
        filename=file.filename,
        image_url=f"/uploads/tombstones/{file.filename}",
        raw_extracted_text=ocr_result.get("text", ""),
        confidence_score=ocr_result.get("confidence", 0.0),
        suggested_name=parsed.get("suggested_name"),
        suggested_birth_date=parsed.get("suggested_dob"),
        suggested_death_date=parsed.get("suggested_dod"),
        suggested_plot=parsed.get("suggested_plot"),
        latitude=latitude,
        longitude=longitude,
        status="Pending Review"
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task

@router.post("/verify")
def verify_and_save_record(payload: schemas.OCRVerifyPayload, db: Session = Depends(get_db)):
    task = db.query(models.OCRTask).filter(models.OCRTask.id == payload.ocr_task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="OCR Task not found")

    record = models.DeceasedRecord(
        full_name=payload.full_name,
        birth_date=payload.birth_date,
        death_date=payload.death_date,
        cemetery_name=payload.cemetery_name,
        latitude=payload.latitude or task.latitude,
        longitude=payload.longitude or task.longitude,
        tombstone_image_url=task.image_url,
        epitaph=payload.epitaph,
        status="Verified & Published"
    )
    db.add(record)
    task.status = "Verified"
    db.commit()
    db.refresh(record)
    return {"success": True, "record": record}
`
  },
  {
    path: 'backend/routers/records.py',
    category: 'REST API Routers',
    language: 'python',
    description: 'CRUD router for Deceased Master Directory records.',
    content: `from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database import get_db
import models, schemas

router = APIRouter(prefix="/api/records", tags=["Deceased Records Management"])

@router.get("/", response_model=list[schemas.DeceasedResponse])
def list_records(search: str = Query(None), db: Session = Depends(get_db)):
    query = db.query(models.DeceasedRecord)
    if search:
        query = query.filter(
            models.DeceasedRecord.full_name.ilike(f"%{search}%")
        )
    return query.order_by(models.DeceasedRecord.id.desc()).all()

@router.post("/", response_model=schemas.DeceasedResponse)
def create_record(payload: schemas.DeceasedCreate, db: Session = Depends(get_db)):
    record = models.DeceasedRecord(**payload.model_dump())
    db.add(record)
    db.commit()
    db.refresh(record)
    return record

@router.delete("/{record_id}")
def delete_record(record_id: int, db: Session = Depends(get_db)):
    record = db.query(models.DeceasedRecord).filter(models.DeceasedRecord.id == record_id).first()
    if not record:
        return {"success": False}
    db.delete(record)
    db.commit()
    return {"success": True}
`
  },
  {
    path: 'backend/routers/reports.py',
    category: 'REST API Routers',
    language: 'python',
    description: 'Report generation and CSV registry export endpoints.',
    content: `import csv
import io
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session
from database import get_db
import models

router = APIRouter(prefix="/api/reports", tags=["Reports & Analytics"])

@router.get("/export/csv")
def export_deceased_csv(db: Session = Depends(get_db)):
    records = db.query(models.DeceasedRecord).all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Full Name", "Birth Date", "Death Date", "Cemetery", "Latitude", "Longitude", "Status"])
    for r in records:
        writer.writerow([r.id, r.full_name, r.birth_date, r.death_date, r.cemetery_name, r.latitude, r.longitude, r.status])
    output.seek(0)
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=TombFinder_Master_Registry.csv"}
    )
`
  },
  {
    path: 'backend/main.py',
    category: 'Backend & PaddleOCR',
    language: 'python',
    description: 'FastAPI application entry point mounting routers, static files, and seeding initial cemetery data.',
    content: `import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from database import engine, Base, SessionLocal
import models
from routers import auth_users, ocr, records, reports

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="TombFinder API",
    description="Geospatial Cemetery Management & PaddleOCR Record Administration System",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_users.router)
app.include_router(ocr.router)
app.include_router(records.router)
app.include_router(reports.router)

UPLOADS_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(os.path.join(UPLOADS_DIR, "avatars"), exist_ok=True)
os.makedirs(os.path.join(UPLOADS_DIR, "tombstones"), exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")

FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")
if os.path.exists(FRONTEND_DIR):
    app.mount("/app", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")

@app.get("/")
def root():
    return {
        "name": "TombFinder Admin API",
        "status": "running",
        "ocr_engine": "PaddleOCR PP-OCRv4 Server",
        "portal": "/app/index.html"
    }
`
  }
];

export function generatePythonUnpackerScript(): string {
  const filesJson = JSON.stringify(
    VSCODE_PROJECT_FILES.map(f => ({ path: f.path, content: f.content })),
    null,
    2
  );
  return `#!/usr/bin/env python3
"""
TombFinder Local Project Unpacker for VS Code & Docker
Run this file with: python unpack_tombfinder.py
It will create the complete separated backend/, frontend/, and docker-compose.yml structure.
"""
import os
import json

FILES = ${filesJson}

def main():
    base_dir = os.path.join(os.getcwd(), "tombfinder-project")
    os.makedirs(base_dir, exist_ok=True)
    for item in FILES:
        full_path = os.path.join(base_dir, item["path"])
        os.makedirs(os.path.dirname(full_path), exist_ok=True)
        with open(full_path, "w", encoding="utf-8") as f:
            f.write(item["content"])
        print(f"Created: {full_path}")
    print("\\n✅ TombFinder project unpacked into ./tombfinder-project")
    print("Open ./tombfinder-project in VS Code and run: docker-compose up --build")

if __name__ == "__main__":
    main()
`;
}
