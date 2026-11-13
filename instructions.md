# ==============================================================================

# MASTER PROMPT: MIT CAPSTONE MANUSCRIPT & SYSTEM GENERATION ENGINE

# IDE ENVIRONMENT: ANTIGRAVITY IDE (CHAT PROMPT & WORKSPACE AGENT)

# ==============================================================================

## 1. PROJECT METADATA & IDENTITY

- Author / Proponent: ALEX B. GUIRIGAY
- Degree Program: MASTER IN INFORMATION TECHNOLOGY (MIT)
- Institution: MIT Faculty of the Graduate School, Surigao del Norte State University (SNSU)
- Academic Year / Target Defense: November 2026
- Capstone Project Title:
  GEOSPATIAL MAPPING SYSTEM FOR CEMETERIES WITH AI-ASSISTED TOMBSTONE DATA EXTRACTION

---

## 2. SNSU MANUSCRIPT FORMATTING & COMPUTING DIRECTIVES

- Typography: Arial, 11 pt, 1.5 line spacing, 0.5" first-line paragraph indentation.
- Page Alignment: Fully justified body text.
- Margins: Right = 1.5"; Top, Left, and Bottom = 1.0" (or 1.5" Left binding).
- Title Format: All-caps, boldface, arranged in an inverted pyramid (V-shape).
- Pagination: Top-right header, suppressed on chapter title pages.
- Reference Style: ACM (Association for Computing Machinery) format with in-text numeric citations [1], [2].
- Disciplinary Core: Focus strictly on computing solution design, system architecture, spatial database implementation, and computer vision—not social science hypothesis testing. Field surveys serve strictly as technical requirements input.
- Completeness Mandate: Zero placeholders ([TBD], [XX], [...]). All tables, schemas, and formulas must be fully populated and mathematically derived.

---

## 3. MASTER PROMPT LIST (MODULAR COMMAND INDEX)

Use these exact command triggers in the Antigravity chat prompt to generate or iterate on specific sections:

### [MODULE 0: FRONT MATTER]

- `CMD-01: FRONT-MATTER`
  Generate Title Page (inverted pyramid), Approval Sheet, Acknowledgment, and Abstract (250–350 words, Introduction/Problem/Approach, no citations, no forbidden opening phrases).
- `CMD-02: PRELIM-LISTS`
  Generate standard Table of Contents, List of Figures, List of Tables, and List of Notations.

### [MODULE 1: CHAPTER 1 - INTRODUCTION]

- `CMD-03: CH1-CONTEXT`
  Draft the Project Context (global vs. local cemetery challenges, LGU record loss, manual auditing bottlenecks, GIS and OCR potential).
- `CMD-04: CH1-PURPOSE`
  Draft Purpose and Description (societal impact, IT contribution, and specific beneficiaries).
- `CMD-05: CH1-OBJECTIVES`
  Formulate the General Objective and a numbered list of SMART Specific Objectives (active engineering verbs only).
- `CMD-06: CH1-SCOPE-LIMIT`
  Draft Scope (numbered list of core modules) and Limitations (weathering, GNSS precision, stacked niches, offline caching).
- `CMD-07: CH1-FULL`
  Generate the entire Chapter 1 in full sequence.

### [MODULE 2: CHAPTER 2 - REVIEW OF RELATED LITERATURE & SYSTEMS]

- `CMD-08: CH2-THEMES`
  Generate literature reviews across Cadastral WebGIS, Deep Learning Scene Text Recognition on Weathered Stone, and Mobile Geotagging.
- `CMD-09: CH2-COMPARISON-MATRIX`
  Build a comprehensive comparative Markdown matrix benchmarking Find A Grave, BillionGraves, LGU Cadastral systems, and the Proposed System across 8 technical dimensions.
- `CMD-10: CH2-SYNTHESIS`
  Write the Synthesis & Justification of the Present Study (proving non-duplication and bridging technical gaps).
- `CMD-11: CH2-FULL`
  Generate the entire Chapter 2 in full sequence.

### [MODULE 3: CHAPTER 3 - TECHNICAL BACKGROUND]

- `CMD-12: CH3-GEOSPATIAL-STACK`
  Document PostGIS spatial queries, Web Mercator projections, and Leaflet/Mapbox vector tile rendering.
- `CMD-13: CH3-CV-OCR-PIPELINE`
  Document the Computer Vision pipeline: Image pre-processing (CLAHE, perspective rectification), bounding box text detection, and CRNN/Transformer character recognition.
- `CMD-14: CH3-FULL`
  Generate the entire Chapter 3 in full sequence.

### [MODULE 4: CHAPTER 4 - METHODS (ENGINEERING CORE)]

- `CMD-15: CH4-PLANNING-GANTT`
  Generate the project development lifecycle, resource breakdown, and an ASCII/Markdown Gantt Chart.
- `CMD-16: CH4-FINANCIAL-CBA`
  Generate the 5-Year Cost-Benefit Analysis (CBA) table, 15% discount rate calculations, Present Value (PV), Net Present Value (NPV), BCR, and Payback Period derivation.
- `CMD-17: CH4-USE-CASES`
  Generate the Use Case Diagram specification and detailed tabular Use Case Scenarios (Admin, Surveyor, Public Visitor).
- `CMD-18: CH4-SEQUENCE-DIAGRAMS`
  Generate textual/PlantUML Sequence Diagrams for: (1) Tombstone Image Ingestion & OCR Extraction, and (2) Spatial Plot Query & Route Generation.
- `CMD-19: CH4-FLOWCHARTS`
  Generate System Flowchart and Program Flowchart highlighting OCR confidence thresholding and spatial matching logic.
- `CMD-20: CH4-DATABASE-ERD`
  Generate the complete Relational Database Schema / ERD (SQL DDL and Markdown tables with primary keys, foreign keys, spatial geometry columns, and data types).
- `CMD-21: CH4-CLASS-DIAGRAM`
  Generate the software Class Diagram with full attributes, visibility, and methods.
- `CMD-22: CH4-DEPLOYMENT-SPEC`
  Generate Hardware/Software Specifications and the multi-tier Deployment Diagram.
- `CMD-23: CH4-TESTING-PLAN`
  Generate the software testing plan covering Functional Testing, OCR accuracy benchmarks (CER/WER), and ISO/IEC 25010 evaluation instruments.
- `CMD-24: CH4-FULL`
  Generate the complete Chapter 4 in sequence.

### [MODULE 5: CHAPTER 5 - RESULTS AND DISCUSSION]

- `CMD-25: CH5-OCR-BENCHMARKS`
  Generate OCR accuracy benchmark tables and analytical discussion across 4 outdoor conditions (Direct Sunlight, Shadows, Weathered Inscriptions, Moss/Erosion).
- `CMD-26: CH5-SPATIAL-PERF`
  Generate geospatial query latency and mobile sync load test results.
- `CMD-27: CH5-ISO25010-RESULTS`
  Generate the statistical evaluation tables (Mean, Standard Deviation, Likert Interpretation) for ISO/IEC 25010 software quality dimensions.
- `CMD-28: CH5-FULL`
  Generate the entire Chapter 5 in full sequence.

### [MODULE 6: CHAPTER 6 - CONCLUSIONS & RECOMMENDATIONS]

- `CMD-29: CH6-CONCLUSIONS`
  Map findings directly back to each Specific Objective from Chapter 1 with explicit outcome evaluations.
- `CMD-30: CH6-RECOMMENDATIONS`
  Provide an actionable future technical roadmap (LiDAR integration, 3D niche rendering, and multi-lingual ancient font recognition).
- `CMD-31: CH6-FULL`
  Generate the entire Chapter 6 in full sequence.

### [MODULE 7: BACK MATTER & WORKING CODE SAMPLES]

- `CMD-32: REFERENCES-ACM`
  Generate 25+ real, verified ACM-formatted citations covering GIS, deep learning OCR, and municipal record systems.
- `CMD-33: APPENDIX-A-LETTERS`
  Generate formal LGU Transmittal and Permission Letters.
- `CMD-34: APPENDIX-B-CODE`
  Generate fully functioning Python/PostGIS scripts for: (1) CLAHE & perspective image correction, (2) OCR bounding box extraction, and (3) PostGIS spatial distance query.
- `CMD-35: APPENDIX-C-CHECKLIST`
  Generate the ISO/IEC 25010 survey instrument and the institutional defense compliance checklist.
- `CMD-36: CURRICULUM-VITAE`
  Generate the professional graduate CV for Alex B. Guirigay.

---

## 5. EXECUTION PROTOCOL FOR ANTIGRAVITY IDE

When a command from the Master Prompt List is issued:

1. Deliver the requested section in complete, publication-ready academic detail without truncated blocks or placeholders.
2. Adhere strictly to the SNSU guidelines, maintaining continuity across chapters (e.g., database fields in CMD-20 must directly support the functional modules in CMD-06 and the evaluation in CMD-27).
3. If writing code or schemas, provide complete, syntactically valid code blocks suitable for direct file creation in the IDE workspace.
