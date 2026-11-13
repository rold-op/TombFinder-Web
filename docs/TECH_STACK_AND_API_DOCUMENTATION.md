# TECHNICAL SPECIFICATION: TECHNOLOGY STACK, API REFERENCE, AND ENVIRONMENT DEPENDENCIES

**Project:** GEOSPATIAL MAPPING SYSTEM FOR CEMETERIES WITH AI-ASSISTED TOMBSTONE DATA EXTRACTION (*TombFinder*)  
**Author / Proponent:** ALEX B. GUIRIGAY  
**Institution:** Surigao del Norte State University (SNSU) — Graduate School  
**Degree:** Master in Information Technology (MIT)  
**Academic Year:** 2026  

---

## 1. System Architectural Overview & Technology Stack

The TombFinder ecosystem is engineered using a decoupled, service-oriented multi-tier computing architecture designed for high availability, geospatial precision, and offline field resilience.

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│                             PRESENTATION TIER (UI/UX)                            │
│  Web Portal: React 19 • TypeScript • Vite 8 • Tailwind CSS 4 • Leaflet 1.9       │
│  Mobile App: Capacitor 6 (Android) • React 18 • Geolocation • Camera Hardware    │
└────────────────────────┬─────────────────────────────────┬───────────────────────┘
                         │                                 │
                         ▼ HTTPS / WSS                     ▼ REST / JSON
┌──────────────────────────────────────────────────────────────────────────────────┐
│                             BACKEND APPLICATION SERVER                          │
│  Runtime: Node.js 22 LTS (TypeScript / tsx) • Express 4.21                       │
│  Middleware: CORS • BodyParser (25MB Limit) • Static Tile/Upload Streaming       │
└────────────────────────┬─────────────────────────────────┬───────────────────────┘
                         │                                 │
                         ▼ IPC (Stdin/Stdout Protocol)     ▼ SQL / Dual-Engine
┌──────────────────────────────────────┐  ┌────────────────────────────────────────┐
│      AI & COMPUTER VISION WORKER     │  │      SPATIAL PERSISTENCE ENGINE        │
│  Python 3.10+ • PaddleOCR 2.8.1      │  │  Primary: MySQL 8.0 / PostGIS          │
│  PP-OCRv4 (Server & Mobile Models)   │  │  Embedded Fallback: SQLite 3           │
│  OpenCV 4.9 (CLAHE & Homography)     │  │  Tile Storage: Flat Slippy Tiles       │
│  Fallback: Google Gemini 2.5 API     │  │  Spatial Refs: EPSG:4326 / EPSG:3857   │
└──────────────────────────────────────┘  └────────────────────────────────────────┘
```

### 1.1 Complete Technology Matrix by Tier

| Tier / Subsystem | Technology | Version | Purpose / Role in System |
| :--- | :--- | :--- | :--- |
| **WebGIS Management Portal** | `React` | `^19.0.1` | Declarative UI library for high-speed component rendering |
| | `TypeScript` | `^5.8.2` | Static type safety and data contract enforcement |
| | `Vite` | `^8.3.0` | Ultra-fast build tool and frontend development server |
| | `Tailwind CSS` | `^4.3.3` | Utility-first CSS styling with dynamic dark/light theme |
| | `Leaflet` | `^1.9.4` | Interactive vector map canvas for parcel digitizing |
| | `Motion` | `^12.23.24` | Hardware-accelerated UI transitions and modal animations |
| | `Lucide React` | `^0.546.0` | Clean vector iconography across navigation controls |
| | `@fontsource/geist` | `^5.3.0` | High-legibility typography across interface controls |
| **Mobile Field Survey App** | `Capacitor Core` | `^6.2.0` | Native Android runtime bridge for cross-platform packaging |
| | `@capacitor/camera` | `^6.1.2` | Hardware camera shutter access and full-resolution frame capture |
| | `@capacitor/geolocation` | `^6.1.0` | Real-time GPS/GNSS latitude and longitude capture |
| | `@capacitor/preferences` | `^6.0.3` | Persistent key-value storage for local session tokens |
| | `Tailwind CSS` | `^3.4.15` | Mobile-optimized responsive layout utility |
| **API Backend Server** | `Node.js` | `^22.14.0` | Asynchronous, event-driven JavaScript server runtime |
| | `Express.js` | `^4.21.2` | RESTful HTTP routing, payload parsing, and middleware |
| | `tsx` | `^4.21.0` | TypeScript execution engine for native ES modules |
| | `mysql2` | `^3.24.6` | High-throughput MySQL connection pool with promise support |
| | `node:sqlite` | `Node Core` | Zero-configuration embedded SQLite backup database engine |
| | `exifr` | `^7.1.3` | EXIF metadata extraction from mobile-uploaded JPEG images |
| **Machine Learning & OCR** | `Python` | `3.10+` | Machine learning execution environment |
| | `PaddlePaddle` | `2.6.2` | Deep learning execution engine and tensor compiler |
| | `PaddleOCR` | `2.8.1` | PP-OCRv4 DBNet detection, direction classifier, and CRNN |
| | `OpenCV Headless` | `4.9.0.80` | CLAHE image enhancement and 4-point homography warping |
| | `Pillow` | `10.2.0` | Python Imaging Library for raster buffer manipulation |
| | `@google/genai` | `^2.32.0` | Multi-pass cloud fallback OCR for extreme stone degradation |
| **Spatial Cartography** | `OpenStreetMap` | Standard | Base map tiles cached locally in `/tiles/{z}/{x}/{y}.png` |

---

## 2. Environment Variables & Runtime Configurations

Configuration variables are maintained in `.env` and `.env.local` files located in the project root:

| Environment Variable | Type | Default Value | Mandatory? | Description & Functional Impact |
| :--- | :---: | :--- | :---: | :--- |
| `PORT` | Integer | `3000` | Optional | HTTP network port on which the Express server listens. |
| `DATABASE_TYPE` | String | `mysql` | **Yes** | Selected database engine (`mysql` or `sqlite`). |
| `MYSQL_HOST` | String | `127.0.0.1` | Conditional | Host IP or domain where the MySQL service runs. |
| `MYSQL_PORT` | Integer | `3306` | Conditional | TCP port for the MySQL connection. |
| `MYSQL_USER` | String | `root` | Conditional | Database username credential. |
| `MYSQL_PASSWORD` | String | `admin` | Conditional | Password for database authentication. |
| `MYSQL_DATABASE` | String | `tombfinder` | Conditional | Target database schema name. |
| `DATABASE_URL` | String | `mysql+pymysql://...` | Optional | Standard SQLAlchemy connection string for Python scripts. |
| `DISABLE_LOCAL_OCR` | Boolean | `false` | Optional | If `true`, skips starting the local PaddleOCR Python worker. |
| `TOMBFINDER_OCR_GPU`| Boolean | `false` | Optional | Set to `true` to enable CUDA GPU acceleration in PaddleOCR. |
| `GEMINI_API_KEY` | String | `""` | Optional | Google Gemini API key used for secondary multi-pass cloud OCR. |
| `APP_URL` | String | `http://localhost:3000` | Optional | Public host base URL for asset and webhook resolution. |

---

## 3. Comprehensive RESTful API Reference

All backend API routes are prefixed under `/api` and accept/return standard `application/json` payloads.

### 3.1 Authentication & User Management

#### `POST /api/auth/login`
Authenticates municipal personnel and checks mobile field access permissions.
* **Request Body:**
  ```json
  {
    "email": "admin@tombfinder.snsu.edu.ph",
    "password": "Password123"
  }
  ```
* **Success Response (`200 OK`):**
  ```json
  {
    "user": {
      "id": 1,
      "name": "Alex B. Guirigay",
      "email": "admin@tombfinder.snsu.edu.ph",
      "role": "Super Admin",
      "can_access_mobile": true,
      "status": "Active"
    }
  }
  ```
* **Error Responses:** `400 Bad Request` (missing credentials), `401 Unauthorized` (invalid password), `403 Forbidden` (account suspended or mobile access denied).

#### `GET /api/users`
Retrieves all registered municipal accounts and avatar presets.
* **Success Response (`200 OK`):** Returns array of user objects and preset avatar URIs.

#### `POST /api/users`
Creates a new staff, administrator, or surveyor account.

#### `PUT /api/users/:id`
Updates user metadata, role assignments (`Super Admin` vs `Staff`), and access rights.

#### `POST /api/users/:id/avatar`
Uploads and assigns a customized avatar image for a user.

#### `POST /api/users/:id/activate`
Activates or un-suspends a municipal user account.

#### `DELETE /api/users/:id`
Deletes or archives an authorized system user.

---

### 3.2 Machine Learning & OCR Extraction Subsystem

#### `POST /api/ocr/upload`
Uploads a high-resolution tombstone image from the mobile device, triggers automatic EXIF GPS extraction, runs the offline PaddleOCR inference pipeline with CLAHE pre-processing, and extracts structured demographic fields.
* **Content-Type:** `multipart/form-data` or `application/json` (Base64 data URI).
* **Payload Fields:**
  * `image`: Binary file or Base64 string (`data:image/jpeg;base64,...`)
  * `latitude`: Decimal degrees (optional if embedded in EXIF)
  * `longitude`: Decimal degrees (optional if embedded in EXIF)
  * `cemetery_name`: Target cemetery facility (e.g., `"Cabadbaran Public Cemetery"`)
* **Success Response (`200 OK`):**
  ```json
  {
    "ok": true,
    "task": {
      "id": 42,
      "filename": "tomb_0042.jpg",
      "image_url": "/uploads/tombstones/tomb_0042.jpg",
      "ocr_engine": "PaddleOCR PP-OCRv4 (Local Server)",
      "confidence_score": 0.892,
      "suggested_name": "JUAN DELA CRUZ",
      "suggested_birth_date": "1945-03-12",
      "suggested_death_date": "2018-11-04",
      "suggested_epitaph": "Rest in Peace. Forever in our hearts.",
      "latitude": 9.789124,
      "longitude": 125.534211,
      "status": "Pending Review",
      "bounding_boxes": [
        { "text": "JUAN DELA CRUZ", "confidence": 0.94, "top": 120, "left": 85, "width": 310, "height": 45 }
      ]
    }
  }
  ```

#### `GET /api/ocr/tasks`
Lists all queued, pending, and verified field OCR ingestion tasks.

#### `PUT /api/ocr/tasks/:id`
Updates OCR candidate fields after manual review by a surveyor or registrar.

#### `POST /api/ocr/rescan/:id`
Re-runs the OCR pipeline on an existing image using an alternate OCR model tier or cloud fallback.

#### `POST /api/ocr/verify`
Approves an OCR task, permanently commits it to the `deceased_records` table, links it to a cadastral plot polygon, and updates the task status to `Verified`.

#### `POST /api/ocr/deduplicate`
Analyzes existing tasks using GPS spatial buffers and image hashes to detect and remove duplicate entries.

#### `DELETE /api/ocr/tasks/:id`
Removes an invalid or corrupt OCR task.

---

### 3.3 Deceased Records & Biographical Data

#### `GET /api/records`
Fetches all verified deceased profiles with filtering and pagination parameters.
* **Query Parameters:**
  * `q` (string): Search query string for deceased name (supports trigram fuzzy matching).
  * `cemetery` (string): Filter by cemetery facility name.
  * `status` (string): Filter by verification status (`Verified & Published`, `Draft`).
* **Success Response (`200 OK`):**
  ```json
  [
    {
      "id": 108,
      "full_name": "MARIA SANTOS GUIRIGAY",
      "birth_date": "1952-08-15",
      "death_date": "2021-04-20",
      "cemetery_name": "Cabadbaran Public Cemetery",
      "latitude": 9.789310,
      "longitude": 125.534450,
      "tombstone_image_url": "/uploads/tombstones/tomb_0108.jpg",
      "epitaph": "Always loved, never forgotten.",
      "status": "Verified & Published"
    }
  ]
  ```

#### `GET /api/records/:id`
Retrieves a single deceased record with associated plot polygon geometry and audit history.

#### `POST /api/records`
Manually creates a new deceased record without passing through the mobile OCR pipeline.

#### `PUT /api/records/:id`
Updates existing deceased biographical details, epitaph text, or spatial coordinates.

#### `DELETE /api/records/:id`
Deletes or archives a deceased person record.

#### `POST /api/records/import-csv`
Bulk imports historical burial ledgers from CSV files into the database.

---

### 3.4 Cemetery Cadastre & Spatial Plot APIs

#### `GET /api/plots` (or `/api/cemetery-plots`)
Returns all cemetery parcel polygons in GeoJSON format formatted for Leaflet/Mapbox rendering.
* **Success Response (`200 OK`):**
  ```json
  [
    {
      "id": 142,
      "plot_code": "SEC-A-PL-0142",
      "section_name": "Section A",
      "tier_count": 3,
      "status": "Occupied",
      "deceased_id": 108,
      "deceased_name": "MARIA SANTOS GUIRIGAY",
      "coordinates": [
        [125.534420, 9.789300],
        [125.534440, 9.789300],
        [125.534440, 9.789320],
        [125.534420, 9.789320]
      ]
    }
  ]
  ```

#### `PUT /api/plots/:id`
Updates a plot's geometry coordinates, allocation status (`Vacant`, `Occupied`, `Reserved`), or section code.

#### `PUT /api/plots/calibrate/:id`
Applies differential coordinate offset calibration to adjust for consumer GNSS GPS drift.

#### `GET /api/cemeteries`
Lists all municipal cemetery facilities registered within the LGU jurisdiction.

#### `PUT /api/cemeteries`
Updates cemetery facility metadata, geographical perimeter bounds, and administrative office details.

---

### 3.5 System Health, Settings & Diagnostics

#### `GET /api/system/status` (or `/ping`, `/health`)
Returns comprehensive operational health diagnostics across all tiers.
* **Success Response (`200 OK`):**
  ```json
  {
    "ok": true,
    "status": "online",
    "timestamp": "2026-11-10T18:32:00.000Z",
    "database": {
      "type": "mysql",
      "connected": true,
      "record_count": 1450,
      "plot_count": 2200
    },
    "local_ocr": {
      "status": "ready",
      "engine": "PaddleOCR PP-OCRv4 Server",
      "pid": 14820,
      "gpu_acceleration": false
    },
    "offline_tiles": {
      "cached_count": 18450,
      "zoom_levels": "14-20"
    }
  }
  ```

#### `GET /tiles/:z/:x/:y.png`
Streams offline OpenStreetMap raster tiles directly from the disk cache. If a requested tile is not yet cached and internet connectivity is available, the server fetches, caches, and returns the tile automatically.

#### `GET /api/settings/ocr`
Retrieves active OCR engine configurations, active models, and Gemini API fallback status.

#### `POST /api/settings/ocr`
Updates OCR confidence thresholds, model tier selection (`server` vs `mobile`), and API keys.

---

### 3.6 Reporting & Activity Audit APIs

#### `GET /api/reports/summary`
Returns executive dashboard statistics: total plots, verified burials, pending OCR tasks, and spatial occupancy percentages.

#### `POST /api/reports/generate`
Generates structured PDF/Excel municipal burial clearance reports.

#### `GET /api/reports/activity-logs/csv`
Exports system audit logs tracking all logins, plot edits, record verifications, and permission updates.

---

## 4. Hardware & Operating System Dependencies

### 4.1 Server Infrastructure Requirements

| Component | Minimum Specification | Recommended Production Specification |
| :--- | :--- | :--- |
| **Operating System** | Windows 10 / Ubuntu Server 20.04 LTS | Ubuntu Server 22.04 LTS (x86_64) |
| **Processor (CPU)** | Intel Core i5 / AMD Ryzen 5 (4 Cores) | Intel Xeon / AMD EPYC (8+ Cores, 3.2 GHz) |
| **Memory (RAM)** | 8 GB DDR4 | 16 GB to 32 GB DDR4/DDR5 |
| **Storage (Disk)** | 50 GB SSD | 250 GB to 500 GB NVMe SSD |
| **Network Interface**| 100 Mbps Ethernet | 1 Gbps Full-Duplex Ethernet with Static IP |
| **Optional Hardware**| Integrated Graphics (CPU Inference) | NVIDIA GeForce RTX 3060+ / Tesla T4 (CUDA 11.8+) |

### 4.2 Field Mobile Hardware Requirements

| Hardware Feature | Minimum Requirement | Recommended Specification |
| :--- | :--- | :--- |
| **Platform / OS** | Android 10.0 (API Level 29) | Android 12.0 to 14.0 |
| **RAM** | 3 GB | 6 GB or higher |
| **Camera Module** | 8 MP with Autofocus | 12 MP to 48 MP with LED Flash and Optical Stabilization |
| **Positioning (GNSS)**| A-GPS / GLONASS | Multi-band GNSS (GPS, GLONASS, Galileo, BeiDou) |
| **Display Resolution**| 720 x 1600 pixels | 1080 x 2400 pixels (AMOLED high-brightness mode) |
| **Storage** | 16 GB Available Storage | 64 GB+ UFS 2.2 Storage (for offline tile storage) |

### 4.3 Network & Port Configuration

| Port | Protocol | Service / Direction | Description |
| :---: | :---: | :--- | :--- |
| **3000** | TCP / HTTP | Inbound / Outbound | Express.js Web & API Server (TombFinder-Web) |
| **3306** | TCP | Inbound (Local / Docker) | MySQL Database Connection Port |
| **5173 / 5174** | TCP / HTTP | Inbound (Dev Mode) | Vite Development Server for Web & Mobile clients |
| **443** | TCP / HTTPS | Inbound (Production) | NGINX SSL Reverse Proxy for field mobile encryption |

