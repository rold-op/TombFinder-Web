FROM python:3.11-slim

# System dependencies for Node.js, OpenCV, and PaddlePaddle
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    gnupg \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
  && mkdir -p /etc/apt/keyrings \
  && curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg \
  && echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" > /etc/apt/sources.list.d/nodesource.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends nodejs \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python OCR dependencies and pre-download PP-OCRv4 models into the image
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir --upgrade pip \
  && pip install --no-cache-dir -r backend/requirements.txt \
  && pip install --no-cache-dir --force-reinstall pyclipper \
  && python3 -c "import pyclipper, paddleocr; print('PaddleOCR imports OK')"

COPY backend ./backend
RUN python3 backend/setup_ocr_models.py

# Install Node.js dependencies and build frontend fallback
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build
RUN python3 -c "import pyclipper, paddleocr; print('from /app OK')" \
  && (cd /app/backend && python3 -c "import pyclipper, paddleocr; print('from /app/backend OK')" || true) \
  && printf '{"id":1,"type":"ping"}\n' | python3 -u backend/ocr_worker.py

RUN mkdir -p /app/data/uploads/tombstones /app/backups

ENV NODE_ENV=production
ENV PORT=3000
ENV TOMBFINDER_PYTHON=python3

EXPOSE 3000

CMD ["node", "node_modules/tsx/dist/cli.mjs", "server.ts"]
