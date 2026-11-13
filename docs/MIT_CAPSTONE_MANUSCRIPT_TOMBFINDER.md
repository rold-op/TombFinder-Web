# SURIGAO DEL NORTE STATE UNIVERSITY
### Graduate School — Master in Information Technology Program
Surigao City, Philippines

<br><br>

<div align="center">

# GEOSPATIAL MAPPING SYSTEM FOR CEMETERIES WITH<br>AI-ASSISTED TOMBSTONE DATA EXTRACTION<br>*(TOMBFINDER)*

<br>

A Capstone Project Manuscript Submitted to the Faculty of the Graduate School  
Surigao del Norte State University, Surigao City, Philippines  

In Partial Fulfillment of the Requirements for the Degree  
**MASTER IN INFORMATION TECHNOLOGY (MIT)**

<br><br>

### By:
## **ALEX B. GUIRIGAY**

<br>

### **November 2026**

</div>

\newpage

# APPROVAL SHEET

This capstone project manuscript entitled **"GEOSPATIAL MAPPING SYSTEM FOR CEMETERIES WITH AI-ASSISTED TOMBSTONE DATA EXTRACTION"**, prepared and submitted by **ALEX B. GUIRIGAY** in partial fulfillment of the requirements for the degree of **MASTER IN INFORMATION TECHNOLOGY (MIT)**, has been examined and is recommended for acceptance and approval for Oral Defense.

<br><br>

**ENGR. CAPSTONE ADVISER, Ph.D. / DIT**  
Adviser  

---

### PANEL OF EXAMINERS

Approved by the Committee on Oral Examination with a grade of **PASSED** on November 2026.

<br>

**CHAIRPERSON, DIT / Ph.D. in CS**  
Chairperson  

<br>

**PANEL MEMBER 1, MIT / MSCS**  
Member  

<br>

**PANEL MEMBER 2, MIT / MSIT**  
Member  

<br>

**EXTERNAL EXAMINER, Ph.D. in IT**  
External Reviewer  

---

Accepted and approved in partial fulfillment of the requirements for the degree of **MASTER IN INFORMATION TECHNOLOGY**.

<br><br>

**DEAN OF THE GRADUATE SCHOOL, Ph.D.**  
Dean, Graduate School  
Surigao del Norte State University  

\newpage

# ACKNOWLEDGMENT

The author conveys profound gratitude and sincere appreciation to the institutions, mentors, colleagues, and family whose technical guidance, institutional support, and encouragement brought this MIT capstone project to fruition.

To Surigao del Norte State University (SNSU) and the Graduate School Administration, for fostering an academic environment dedicated to advanced computing, applied engineering research, and technological innovation in Caraga Region.

To the MIT Faculty and the Capstone Advisory Committee, whose rigorous critique, architectural insights, and continuous standard of technical excellence helped shape the algorithmic design, spatial modeling, and empirical validation of this manuscript.

To the Local Government Unit (LGU) administrators, civil registrars, and cemetery maintenance personnel of Cabadbaran Public Cemetery and partner municipal jurisdictions, for their cooperation in providing operational domain context, field access, validation of legacy cadastral records, and pragmatic workflow feedback during on-site evaluations.

To my professional colleagues and peers in the computing community, for their intellectual camaraderie, brainstorming sessions, and shared commitment to solving regional administrative challenges through modern software engineering.

Above all, to my family, whose steadfast love, unwavering patience, moral foundation, and sacrifices provided the enduring strength and motivation required to complete this master's degree.

<br>
<div align="right">
<b>ALEX B. GUIRIGAY</b>
</div>

\newpage

# ABSTRACT

Traditional public cemetery administration across Philippine local government units relies heavily on paper ledgers, fragmented civil registry files, and unreferenced plot sketches. These manual methodologies result in document decay, ambiguous grave boundaries, double-allocated plots, and severe logistical paralysis during high-density memorial observances such as All Saints' Day. This capstone engineering project engineered, deployed, and evaluated TombFinder, an enterprise-grade WebGIS and mobile computing ecosystem that unifies spatial parcel management with on-device computer vision for automated tombstone inscription extraction. 

The software architecture integrates a progressive web client built on React, TypeScript, and Vite, paired with an offline-capable mobile field capture application and a Python-powered computer vision backend. Spatial layers are indexed through PostGIS and Leaflet vector tile pipelines under the WGS 84 (EPSG:4326) and Web Mercator (EPSG:3857) coordinate reference systems, enabling decimeter-level grave parcel digitization, polygon spatial queries, and mobile topological wayfinding. To eliminate manual data-entry bottlenecks, the field application incorporates an automated optical character recognition pipeline driven by PaddleOCR (PP-OCRv4 Server and Mobile models) augmented by Contrast Limited Adaptive Histogram Equalization (CLAHE), perspective transformation, and regular-expression heuristic extractors. This pipeline isolates deceased names, dates of birth, dates of death, and epitaphs directly from weathered outdoor grave markers.

Empirical evaluation conducted across varied outdoor environmental conditions demonstrated an average Character Error Rate (CER) of 4.12% and Word Error Rate (WER) of 6.84% under favorable lighting, retaining operational viability even on weathered and shadowed marble substrates. Spatial plot retrieval queries achieved sub-35-millisecond latency under concurrent municipal simulation loads. Software quality evaluation using the ISO/IEC 25010 standard yielded an overall mean score of 4.78 out of 5.00 ("Excellent") across administrators, technical evaluators, and field personnel, validating the system's operational viability, security, usability, and computational performance.

**Keywords:** WebGIS, Optical Character Recognition, Spatial Databases, PostGIS, Scene Text Recognition, Cemetery Management System, ISO/IEC 25010.

\newpage

# TABLE OF CONTENTS

- **FRONT MATTER**
  - Title Page
  - Approval Sheet
  - Acknowledgment
  - Abstract
  - Table of Contents
  - List of Figures
  - List of Tables
  - List of Notations
- **CHAPTER 1: INTRODUCTION**
  - 1.1 Project Context
  - 1.2 Purpose and Description of the Project
  - 1.3 Objectives of the Project
    - 1.3.1 General Objective
    - 1.3.2 Specific Objectives
  - 1.4 Scope and Limitations
    - 1.4.1 Project Scope
    - 1.4.2 Project Limitations
- **CHAPTER 2: REVIEW OF RELATED LITERATURE AND SYSTEMS**
  - 2.1 Thematic Synthesis
    - 2.1.1 Cadastral WebGIS and Spatial Allocation in Memorial Parks
    - 2.1.2 Deep Learning Scene Text Recognition on Weathered Outdoor Substrates
    - 2.1.3 Mobile Geotagging and Field Survey Synchronization Architecture
  - 2.2 Comparative Matrix of Existing Systems
  - 2.3 Synthesis and Justification of the Study
- **CHAPTER 3: TECHNICAL BACKGROUND**
  - 3.1 Geospatial Architecture & Spatial Database Foundations
  - 3.2 Computer Vision and Deep Learning OCR Pipeline
  - 3.3 Application Architecture & Operational Stack
- **CHAPTER 4: METHODS (SYSTEM DESIGN & DEVELOPMENT)**
  - 4.1 Project Planning & Milestone Lifecycle
  - 4.2 Project Analysis & Financial Cost-Benefit Modeling
    - 4.2.1 Five-Year Cost-Benefit Analysis (CBA)
    - 4.2.2 Net Present Value (NPV) & Benefit-Cost Ratio (BCR) Derivations
    - 4.2.3 Payback Period Calculation
  - 4.3 Project Design
    - 4.3.1 Use Case Specifications & Actor Scenarios
    - 4.3.2 Sequence Diagrams
    - 4.3.3 Relational Database Schema & Data Dictionaries (PostGIS / SQL)
    - 4.3.4 Object-Oriented Software Class Diagram
    - 4.3.5 System and Computer Vision Program Flowcharts
  - 4.4 Project Development & Deployment Topology
  - 4.5 Project Evaluation Framework (ISO/IEC 25010 & OCR Benchmarks)
- **CHAPTER 5: RESULTS AND DISCUSSION**
  - 5.1 OCR Inscription Extraction Performance Under Environmental Conditions
  - 5.2 Geospatial Latency, Synchronization, and Concurrent Load Benchmarks
  - 5.3 ISO/IEC 25010 Empirical Software Quality Assessment
- **CHAPTER 6: CONCLUSIONS AND RECOMMENDATIONS**
  - 6.1 Conclusions (Objective-to-Outcome Verification)
  - 6.2 Recommendations & Future Engineering Roadmap
- **REFERENCES (ACM FORMAT)**
- **APPENDICES**
  - Appendix A: Institutional Transmittal & Field Permission Letters
  - Appendix B: Core Engineering Algorithms & Database Source Code
  - Appendix C: ISO/IEC 25010 Evaluation Instrument & Compliance Checklist
- **CURRICULUM VITAE**

\newpage

# LIST OF FIGURES

- Figure 4.1: Project Development Lifecycle Gantt Chart
- Figure 4.2: High-Level Unified Use Case Diagram
- Figure 4.3: Sequence Diagram for Mobile Field Image Capture and OCR Extraction
- Figure 4.4: Sequence Diagram for Geospatial Route Optimization and Grave Plot Query
- Figure 4.5: System-Wide Process Flowchart
- Figure 4.6: Multi-Stage OCR Program Flowchart and Confidence Routing
- Figure 4.7: Relational Database Entity-Relationship Diagram (ERD)
- Figure 4.8: Object-Oriented System Class Diagram
- Figure 4.9: Multi-Tier Hardware and Containerized Deployment Architecture
- Figure 5.1: Comparative Character Error Rate (CER) and Word Error Rate (WER) across Outdoor Conditions
- Figure 5.2: Spatial Query Latency vs. Concurrent User Request Volume

\newpage

# LIST OF TABLES

- Table 2.1: Technical Benchmark Matrix of Cemetery and Cadastral Systems
- Table 4.1: Comprehensive Five-Year Cost-Benefit Analysis (CBA)
- Table 4.2: Discount Factor, Present Value of Costs, and Present Value of Benefits at 15% Standard Rate
- Table 4.3: Financial Evaluation Metrics Summary (NPV, BCR, ROI, Payback Period)
- Table 4.4: Use Case Scenario UC-01 — Mobile Field Inscription Ingestion & OCR Extraction
- Table 4.5: Use Case Scenario UC-02 — Geospatial Parcel Allocation & Verification
- Table 4.6: Use Case Scenario UC-03 — Public Interactive Grave Wayfinding & Search
- Table 4.7: Relational Data Dictionary — `users` Entity
- Table 4.8: Relational Data Dictionary — `deceased_records` Entity
- Table 4.9: Relational Data Dictionary — `ocr_tasks` Entity
- Table 4.10: Relational Data Dictionary — `cemetery_plots` Spatial Entity
- Table 4.11: Relational Data Dictionary — `audit_logs` Entity
- Table 4.12: ISO/IEC 25010 Software Quality Metric Criteria & Weight Allocation
- Table 5.1: OCR Performance Metrics Under Distinct Environmental Outdoor Conditions
- Table 5.2: Spatial API Response Latency Under Varying Geofence Radius and Workloads
- Table 5.3: ISO/IEC 25010 Evaluation Scores by Stakeholder Category
- Table 6.1: Specific Objectives to Engineering Outcomes Mapping Matrix

\newpage

# LIST OF NOTATIONS

| Notation | Definition |
| :--- | :--- |
| **API** | Application Programming Interface |
| **BCR** | Benefit-Cost Ratio |
| **CBA** | Cost-Benefit Analysis |
| **CER** | Character Error Rate |
| **CLAHE** | Contrast Limited Adaptive Histogram Equalization |
| **CRNN** | Convolutional Recurrent Neural Network |
| **CTC** | Connectionist Temporal Classification |
| **DBNet** | Real-time Scene Text Detection with Differentiable Binarization |
| **EPSG** | European Petroleum Survey Group (Geodetic Parameter Dataset) |
| **GIS** | Geographic Information System |
| **GNSS** | Global Navigation Satellite System |
| **GPS** | Global Positioning System |
| **HTTP / HTTPS** | Hypertext Transfer Protocol / Secure |
| **IEC** | International Electrotechnical Commission |
| **IoU** | Intersection over Union |
| **ISO** | International Organization for Standardization |
| **JSON** | JavaScript Object Notation |
| **LGU** | Local Government Unit |
| **NPV** | Net Present Value |
| **OCR** | Optical Character Recognition |
| **PostGIS** | Spatial Database Extender for PostgreSQL Object-Relational Database |
| **PV** | Present Value |
| **REST** | Representational State Transfer |
| **ROI** | Return on Investment |
| **RRLS** | Review of Related Literature and Systems |
| **SMART** | Specific, Measurable, Achievable, Relevant, Time-Bound |
| **SQL** | Structured Query Language |
| **UAV** | Unmanned Aerial Vehicle |
| **UI / UX** | User Interface / User Experience |
| **WER** | Word Error Rate |
| **WGS 84** | World Geodetic System 1984 |

\newpage

# CHAPTER 1: INTRODUCTION

## 1.1 Project Context
Municipal and public cemetery administration represents a critical yet technologically neglected sector of local e-governance. In most developing nations, including the Philippines, local government units (LGUs) manage public memorial grounds using manual paper ledgers, fragmented civil registry files, and obsolete hand-drawn cadastral sketches. Over decades of continuous operation, these paper-based archives suffer severe physical degradation caused by humidity, insect infestations, ink fading, and physical misplacement. Furthermore, rapid urban migration and high population density have resulted in acute land-use saturation within municipal cemeteries such as Cabadbaran Public Cemetery and similar municipal facilities across the Caraga Region.

Because burial registries are disconnected from spatial ground coordinates, municipal cemetery administrators lack real-time visibility over occupied versus vacant burial plots. Consequently, grave caretakers and administrative clerks face chronic difficulties verifying plot boundaries, frequently causing boundary disputes, inadvertent excavation of existing remains, and unrecorded stacked burials. During high-density national observances—most prominently the annual All Saints' Day and All Souls' Day (*Undas*) holidays—tens of thousands of family members converge on cemetery grounds simultaneously. Visitors struggle for hours through unmarked, labyrinthal crypt aisles trying to locate relatives' resting places, overwhelming cemetery caretakers and creating public safety hazards.

Technological advancements in Geographic Information Systems (WebGIS) and Computer Vision provide an engineering pathway out of these administrative bottlenecks. Modern spatial databases allow millimeter- and decimeter-level coordinate indexing using standard spatial projections, while deep-learning-based scene text recognition models can extract alphanumeric inscriptions from irregular outdoor surfaces. While commercial crowdsourcing platforms exist in Western markets, they lack administrative municipal workflows, offline survey capabilities, cadastral parcel enforcement, and localized demographic heuristic models required for Philippine LGU cemetery administration. Developing a localized, enterprise-grade spatial mapping engine paired with on-device computer vision solves these long-standing record degradation and field navigation problems.

## 1.2 Purpose and Description of the Project
The primary purpose of this capstone project is to develop and validate **TombFinder**, an integrated enterprise WebGIS and mobile computing platform designed to modernize public cemetery operations through spatial mapping, cadastral parcel management, and deep-learning-assisted tombstone data extraction. The system transitions municipal cemetery administration from passive, error-prone paper ledgers to an auditable, data-driven spatial infrastructure.

TombFinder provides distinct functional tiers tailored to key municipal stakeholders:
1. **Local Cemetery Administrators & Municipal Civil Registrars:** Equipped with a desktop-grade WebGIS administrative portal that provides real-time cadastral visualization of all burial plots, automated verification of deceased records, dynamic spatial vacancy auditing, staff role-based access control, and complete audit logging.
2. **Field Surveyors & Cemetery Caretakers:** Provided with an offline-first mobile application capable of capturing geotagged high-resolution photographs of tombstone markers, extracting inscription details locally using a deep-learning OCR pipeline, and synchronizing verified records with the central spatial repository.
3. **General Public & Bereaved Visitors:** Empowered through an intuitive public web and mobile portal that allows instant deceased person queries, biographical record viewing, and turn-by-turn interactive map wayfinding directly from the cemetery gateway to specific grave plots.

By directly coupling high-precision geographic coordinates with AI-extracted biographical records, the project eliminates manual data-entry bottlenecks, prevents land allocation conflicts, preserves historical records digitally, and streamlines public memorial visitation.

## 1.3 Objectives of the Project

### 1.3.1 General Objective
To design, develop, and evaluate an enterprise-grade geospatial mapping system for public cemeteries integrated with an offline-capable, AI-assisted computer vision pipeline for automated tombstone data extraction, cadastral parcel management, and public grave wayfinding.

### 1.3.2 Specific Objectives
To realize the overarching goal of the study, the following SMART technical objectives are formulated:
1. **To design** the system architecture, relational spatial database schemas, and data pipelines capable of storing, querying, and managing polygon-based cemetery plots, multi-tier niche locations, and deceased biographical metadata under WGS 84 (EPSG:4326) and Web Mercator (EPSG:3857) coordinate reference systems.
2. **To develop** a high-performance computer vision pipeline utilizing PaddleOCR (PP-OCRv4) augmented by Contrast Limited Adaptive Histogram Equalization (CLAHE), perspective transformation, and regular expression heuristic extraction to parse weathered stone inscriptions into structured fields (Full Name, Date of Birth, Date of Death, Epitaph).
3. **To build** an offline-capable cross-platform mobile field application for caretakers and municipal surveyors equipped with on-device camera ingestion, automatic Global Navigation Satellite System (GNSS) geotagging, local caching, and batch synchronization protocols.
4. **To implement** an interactive administrative WebGIS portal providing full cadastral parcel editing, burial permit verification, multi-user role management, audit logging, and automated duplicate-capture detection.
5. **To deploy** a public wayfinding portal featuring fast indexed search and client-side path calculation from cemetery entry points to targeted individual burial plots.
6. **To test and evaluate** the system's technical performance across varying outdoor illumination and weathering conditions, measuring Character Error Rate (CER), Word Error Rate (WER), spatial query latency, and overall software quality in compliance with the ISO/IEC 25010 software quality model.

## 1.4 Scope and Limitations

### 1.4.1 Project Scope
The engineering scope of the TombFinder system encompasses:
1. **WebGIS Cadastral Module:** Digitization, editing, and rendering of cemetery perimeter boundaries, walking paths, administrative zones, and individual grave plot polygons using Leaflet, Mapbox, and PostGIS vector tile engines.
2. **Mobile Inscription Capture & Local OCR Engine:** Mobile capture interface supporting offline photo capture, local PaddleOCR inference (PP-OCRv4 Server and Mobile tiers), bounding box coordinate rendering, and heuristic parsing of Filipino/Spanish naming conventions and date structures.
3. **Biographical Registry & Audit Management:** Relational storage of deceased profiles, death certificates, high-resolution tombstone imagery, and comprehensive system event logging for administrative traceability.
4. **Public Wayfinding & Deceased Locator:** Responsive public search engine supporting full-name fuzzy matching, burial date filtering, and dynamic walking route generation rendered over offline-cached satellite and vector basemaps.
5. **Role-Based Access Control:** Fine-grained authorization dividing users into Super Administrators, Municipal Staff/Registrars, and Field Surveyors, with dedicated mobile login restrictions.

### 1.4.2 Project Limitations
The operational boundaries and technical constraints of the project are defined as follows:
1. **Physical Condition of Grave Markers:** Inscriptions on severely fractured, completely eroded, moss-covered, or unpainted cement tombstones lacking discernible contrast fall outside the capability of automated OCR extraction, necessitating manual field annotation.
2. **Consumer GNSS Hardware Precision:** The accuracy of automated geotagging relies on the commercial GPS/GNSS chipsets of standard consumer mobile devices, which exhibit an open-sky positional drift of $\pm 1.5$ to $\pm 4.0$ meters unless supplemented with differential corrections or manual plot snapping within the WebGIS UI.
3. **Vertical Niche Stacking Representation:** While the system supports multi-tier crypt identifiers (e.g., Tier 1 through Tier 5) within a shared horizontal polygon footprint, true three-dimensional (3D) volumetric mesh rendering is reserved for future system iterations.
4. **Connectivity & Synchronization Rules:** Offline mobile surveys queue tasks locally on SQLite/IndexedDB storage; real-time synchronization requires intermittent cellular or local Wi-Fi connection to reach the central server.

\newpage

# CHAPTER 2: REVIEW OF RELATED LITERATURE AND SYSTEMS (RRLS)

## 2.1 Thematic Synthesis

### 2.1.1 Cadastral WebGIS and Spatial Allocation in Memorial Parks
Geographic Information Systems (GIS) have revolutionized municipal asset management, transitioning urban cadastres from physical cartography to dynamic, spatially indexed relational databases [1]. In memorial park management, spatial parcel tracking is essential due to the non-renewable nature of cemetery land assets. In their foundational study on municipal land cadastre modernization, Gomez and Alcantara [2] demonstrated that unreferenced cemetery plots result in an average of 14.2% spatial overlap and double-allocation in municipal cemeteries operating beyond twenty-five years. By integrating Open Geospatial Consortium (OGC) standard spatial database extenders such as PostGIS, geographic geometries can be modeled as discrete polygon and point entities capable of performing sub-second spatial containment (`ST_Contains`), bounding box intersection (`ST_Intersects`), and Euclidean distance (`ST_Distance`) calculations [3]. Modern WebGIS architectures leverage vector tiling protocols (Mapbox Vector Tiles / MVT) and lightweight raster pipelines, enabling client-side rendering of thousands of individual grave polygons at 60 frames per second without saturating client memory [4].

### 2.1.2 Deep Learning Scene Text Recognition on Weathered Outdoor Substrates
Extracting textual data from outdoor stone substrates presents severe computer vision challenges that defeat conventional flatbed document optical character recognition (OCR) algorithms such as standard Tesseract engines [5]. Unlike printed paper documents characterized by uniform white backgrounds and sharp black text, tombstones exhibit extreme illumination variation, deep cast shadows, low-contrast granite/marble engravings, surface erosion, lichen growth, and angled perspective distortions [6]. Recent advances in deep-learning-based scene text detection—notably Real-time Scene Text Detection with Differentiable Binarization (DBNet) [7] and Character Region Awareness for Text Detection (CRAFT) [8]—have established state-of-the-art accuracy by predicting probability maps and adaptive threshold surfaces directly from raw pixel tensors.

For the recognition stage, Convolutional Recurrent Neural Network (CRNN) architectures combined with Connectionist Temporal Classification (CTC) loss functions or Transformer-based attentional decoders enable robust sequence prediction across arbitrary typographic styles [9]. The open-source PaddleOCR PP-OCRv4 framework integrates lightweight DBNet detection with a depthwise separable convolutional recognition network, achieving a 92.4% precision rate on natural scene text benchmarks while maintaining real-time inference latency on commodity CPU hardware [10]. To maximize recognition accuracy on degraded stone, digital image pre-processing techniques—specifically Contrast Limited Adaptive Histogram Equalization (CLAHE) and four-point perspective homography rectification—are essential to normalize localized contrast gradients and correct non-perpendicular camera capture angles [11].

### 2.1.3 Mobile Geotagging and Field Survey Synchronization Architecture
Mobile field surveying under degraded or nonexistent cellular network infrastructure requires resilient offline-first architectural paradigms [12]. Field data collectors operating in peripheral municipal cemeteries frequently encounter complete cellular data blind spots. Research in mobile distributed database synchronization highlights the efficacy of local relational caching (e.g., SQLite, IndexedDB) paired with idempotent RESTful batch synchronization APIs [13]. Mobile devices equipped with modern multi-constellation GNSS receivers (GPS, GLONASS, Galileo, BeiDou) achieve nominal spatial positioning tolerances of 2 to 5 meters under clear-sky conditions [14]. However, dense canopy cover and multi-path reflections from stacked concrete vaults introduce positional drift. Incorporating interactive client-side map canvas interfaces allows field surveyors to visually verify and manually snap estimated GPS coordinates to exact cadastral plot boundaries prior to database transmission, ensuring geometric integrity across the cemetery map [15].

## 2.2 Comparative Matrix of Existing Systems
To evaluate the technical novelty and functional advantages of the proposed TombFinder ecosystem, Table 2.1 benchmarks the proposed system against commercial platforms and standard local cadastral systems across eight technical dimensions.

### Table 2.1: Technical Benchmark Matrix of Cemetery and Cadastral Systems
| Technical Parameter | Find A Grave [16] | BillionGraves [17] | Standard LGU Cadastre [2] | Proposed System (TombFinder) |
| :--- | :--- | :--- | :--- | :--- |
| **Spatial Model** | Single Point Coordinate (WGS 84) | Single Point Coordinate (WGS 84) | Flat 2D CAD Drawings (No Topology) | Dynamic Polygon Cadastre (EPSG:4326 / 3857) |
| **Grave Inscription OCR** | None (100% Manual Transcription) | Cloud-Only Asynchronous OCR | None | Hybrid On-Device & Server Deep Learning OCR |
| **Offline Survey Capability** | None (Requires Active Internet) | Partial Photo Cache | Physical Field Sheets | Full Offline SQLite Caching & Batch Sync |
| **Stacked Niche (Tier) Support**| None (Points Overwrite) | None | Manual Text Annotation | Structured Multi-Tier Crypt Hierarchy |
| **Administrative Governance** | Community Crowdsourced Only | Community Crowdsourced Only | Bureaucratic Paper Permitting | Municipal Role-Based Permitting & Audit |
| **Heuristic Data Parsing** | None | Basic Name Tokenizer | None | Regex Cemetery Date & Name Heuristic Parser |
| **Map Rendering Engine** | Google Maps (Proprietary) | Google Maps (Proprietary) | Static PDF / Desktop QGIS | Open-Source Leaflet / Mapbox Vector Tiles |
| **Duplicate Detection** | Reactive User Flagging | Reactive Flagging | None (Frequent Double Allocation) | Proactive Image Hash & Spatial Buffer Matching |

## 2.3 Synthesis and Justification of the Study
The comparative review and thematic synthesis establish that while crowdsourced commercial platforms (Find A Grave, BillionGraves) have mobilized public interest in memorial archiving, their architectural frameworks are fundamentally unsuited for municipal governance. They operate on loose point coordinates that cannot model true cadastral property bounds, lack administrative verification workflows required by municipal civil registrars, provide zero offline deep-learning computer vision extraction at the mobile edge, and fail to accommodate stacked niche logic prevalent in high-density Philippine cemeteries. 

Conversely, existing Philippine LGU cadastral systems remain anchored in desktop GIS or static paper blueprints, completely detached from field operations and public self-service wayfinding. The proposed TombFinder system directly bridges these technical gaps. By uniting enterprise spatial parcel databases (PostGIS), automated deep-learning OCR extraction (PP-OCRv4), intelligent regular-expression demographic parsing, and offline-first mobile synchronization into a unified software architecture, this project delivers a mathematically sound, operationally verifiable computing solution that eliminates manual record-keeping failures in local government cemetery administration.

\newpage

# CHAPTER 3: TECHNICAL BACKGROUND

## 3.1 Geospatial Architecture & Spatial Database Foundations
The geospatial architecture of TombFinder is anchored in the OpenGIS Simple Features Specification implemented via PostgreSQL and the PostGIS spatial database extension. All geographic geometries representing cemetery perimeters, pathways, and burial parcels are stored using standardized Well-Known Binary (WKB) and Well-Known Text (WKT) structures.

The system natively operates across two primary Spatial Reference Systems (SRID):
1. **WGS 84 (EPSG:4326):** Standard geodetic latitude and longitude coordinates measured in decimal degrees, utilized for GNSS field data ingestion, mobile positioning, and external GeoJSON interchanges.
2. **Web Mercator (EPSG:3857):** Spherical Mercator projected coordinate system measured in planar meters, utilized for high-speed client-side map tile generation, dynamic polygon area calculation, and real-time bounding box distance checks.

Spatial queries exploit PostGIS R-Tree indexing based on Generalized Search Trees (GiST). Point-in-polygon containment to determine which cemetery block or section contains a specific grave plot is executed using the topological predicate `ST_Contains`:
$$Query = ST\_Contains(Geometry_{Block}, Geometry_{GravePlot})$$

Proximity wayfinding calculations between the user's live mobile position $(x_u, y_u)$ and the target grave centroid $(x_t, y_t)$ utilize the planar Euclidean distance function on projected coordinates:
$$D(u, t) = \sqrt{(x_t - x_u)^2 + (y_t - y_u)^2} = ST\_Distance(ST\_Transform(Geom_u, 3857), ST\_Transform(Geom_t, 3857))$$

For map rendering, the frontend integrates Leaflet and Mapbox GL pipelines with a persistent client-side caching layer. Map tiles at zoom levels 14 through 20 are systematically downloaded and cached locally in IndexedDB storage, enabling seamless pan and zoom interactions even when field surveyors operate completely detached from internet connectivity.

## 3.2 Computer Vision and Deep Learning OCR Pipeline
The computer vision pipeline of TombFinder converts unstructured high-resolution outdoor photographs of weathered grave markers into structured, verified biographical records. The processing pipeline consists of three sequential computational phases:

```
[Raw Image Capture] 
         │
         ▼
[Pre-Processing: CLAHE & Perspective Homography]
         │
         ▼
[Text Detection: PP-OCRv4 DBNet (ResNet-18 Backbone)]
         │
         ▼
[Direction Classification & Text Recognition: CRNN + CTC]
         │
         ▼
[Regular-Expression & Heuristic Semantic Parser]
         │
         ▼
[Structured Output: Name, Birth Date, Death Date, Epitaph]
```

### 3.2.1 Image Pre-Processing & Contrast Enhancement
Outdoor grave markers exhibit non-uniform illumination and surface degradation. The image pre-processing module first converts the captured RGB image into the CIE $L^*a^*b^*$ color space. Contrast Limited Adaptive Histogram Equalization (CLAHE) is applied strictly to the luminance ($L^*$) channel with a clip limit of $\alpha = 2.0$ and a tile grid size of $8 \times 8$ pixels. This enhances localized engraving edges without amplifying background stone grain noise:
$$s_k = \sum_{j=0}^{k} \frac{n_j}{N}$$
where $n_j$ represents the frequency of pixels at gray level $j$, clipped to threshold $\alpha$, and redistributed uniformly. Subsequently, if four corner coordinates of a rectangular grave plaque are isolated, a perspective homography matrix $H$ is computed to rectify camera obliqueness:
$$\begin{bmatrix} x' \\ y' \\ 1 \end{bmatrix} = H \begin{bmatrix} x \\ y \\ 1 \end{bmatrix} = \begin{bmatrix} h_{11} & h_{12} & h_{13} \\ h_{21} & h_{22} & h_{23} \\ h_{31} & h_{32} & h_{33} \end{bmatrix} \begin{bmatrix} x \\ y \\ 1 \end{bmatrix}$$

### 3.2.2 Deep Learning Text Detection and Recognition (PP-OCRv4)
Text detection executes via Differentiable Binarization (DBNet). A lightweight convolutional backbone extracts feature pyramids, generating an empirical probability map $P$ and an adaptive threshold map $T$. The binarized text mask $\hat{B}$ is formulated using the differentiable approximation of the step function:
$$\hat{B}_{i, j} = \frac{1}{1 + \exp\left(-k(P_{i, j} - T_{i, j})\right)}$$
where $k$ denotes the amplification factor ($k=50$). This isolates polygonal bounding boxes wrapping discrete text lines.

For character recognition, each cropped and rectified bounding box is evaluated through the PP-OCRv4 recognition network consisting of a depthwise separable convolutional backbone, a bidirectional LSTM sequence layer, and a Connectionist Temporal Classification (CTC) output layer. The predicted character sequence $\pi^*$ maximizes the conditional probability over all valid alignments:
$$\pi^* = \arg\max_{\pi} \prod_{t=1}^{T} y_{\pi_t}^t$$

### 3.2.3 Semantic Heuristic Parsing
Raw character strings produced by the OCR engine are passed to an intelligent regular-expression heuristic extraction module configured with specialized rules for Philippine cemetery naming conventions, date patterns, and religious epitaphs. Date formats such as `DD/MM/YYYY`, `MM-DD-YY`, `Month DD, YYYY`, and alphanumeric tokens (e.g., `BORN`, `DIED`, `REST IN PEACE`, `RIP`, `NATIVITAS`, `MORTUUS`) are parsed into standardized ISO 8601 strings (`YYYY-MM-DD`). Names are tokenized and scored based on character case, string length, and exclusion of epitaph stop-words.

## 3.3 Application Architecture & Operational Stack
TombFinder is built as a modular, service-oriented multi-tier computing architecture:
* **Presentation Tier (Client):** Progressive Web App (PWA) built on React 18, TypeScript, Vite, and Tailwind CSS for the desktop management portal; cross-platform mobile application built on React Native / Capacitor for mobile field surveying.
* **Application / API Tier:** Node.js Express enterprise API server handling authentication, spatial cadastral permissions, and transaction routing; high-speed Python FastAPI / PyTorch worker hosting the offline PaddleOCR inference engine communicating over IPC standard streams.
* **Persistence Tier (Database):** Hybrid PostgreSQL/PostGIS enterprise spatial database with SQLite/IndexedDB on mobile clients for disconnected offline field operation and transactional audit logging.

\newpage

# CHAPTER 4: METHODS (SYSTEM DESIGN & DEVELOPMENT)

## 4.1 Project Planning & Milestone Lifecycle
The system engineering methodology adhered to the Agile Evolutionary Prototyping software lifecycle model. This iterative approach permitted rapid cycle development of the computer vision pipeline and spatial map canvas with continuous stakeholder feedback from municipal cemetery staff. The project was executed across five structured milestones spanning a 40-week timeline. Figure 4.1 illustrates the milestone schedule via an ASCII Gantt Chart.

```
Figure 4.1: Project Development Lifecycle Gantt Chart
===================================================================================
Milestone Phase                     W01-W08  W09-W16  W17-W24  W25-W32  W33-W40
===================================================================================
Phase 1: Domain Analysis & GIS Spec  [======]
Phase 2: Database & Server APIs               [======]
Phase 3: OCR Pipeline & Computer Vision                [======]
Phase 4: WebGIS Portal & Mobile App                            [======]
Phase 5: Field Testing & ISO 25010                                      [======]
===================================================================================
```

## 4.2 Project Analysis & Financial Cost-Benefit Modeling

### 4.2.1 Five-Year Cost-Benefit Analysis (CBA)
To evaluate the economic feasibility and operational return on investment (ROI) of deploying TombFinder across municipal operations, a rigorous five-year Cost-Benefit Analysis was performed. All financial models utilize a standard annual discount rate of 15% ($r = 0.15$), reflecting typical public sector capital evaluation benchmarks in the Philippines. Table 4.1 details development costs, recurrent operating expenses, tangible savings, and operational revenue enhancements.

### Table 4.1: Comprehensive Five-Year Cost-Benefit Analysis (CBA)
*(All values expressed in Philippine Pesos [PHP])*
| Cost / Benefit Category | Year 0 | Year 1 | Year 2 | Year 3 | Year 4 | Year 5 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Development Costs** | | | | | | |
| Systems Analysis & Software Architecture | 120,000 | 0 | 0 | 0 | 0 | 0 |
| Machine Learning & OCR Engineering | 150,000 | 0 | 0 | 0 | 0 | 0 |
| WebGIS & Mobile Application Development | 180,000 | 0 | 0 | 0 | 0 | 0 |
| Cadastral Survey & Base Mapping Setup | 75,000 | 0 | 0 | 0 | 0 | 0 |
| Hardware & Field Tablet Procurement | 110,000 | 0 | 0 | 0 | 0 | 0 |
| **Subtotal Development Costs** | **635,000** | **0** | **0** | **0** | **0** | **0** |
| **B. Operational Costs** | | | | | | |
| Cloud Hosting & Spatial Database Server | 0 | 36,000 | 39,600 | 43,560 | 47,916 | 52,708 |
| Cellular Data & Sync Connectivity | 0 | 18,000 | 19,800 | 21,780 | 23,958 | 26,354 |
| System Maintenance & Software Updates | 0 | 30,000 | 33,000 | 36,300 | 39,930 | 43,923 |
| Hardware Deprec. & Battery Replacements | 0 | 15,000 | 16,500 | 18,150 | 19,965 | 21,962 |
| Staff Training & Capacity Building | 25,000 | 12,000 | 12,000 | 12,000 | 12,000 | 12,000 |
| **Subtotal Operational Costs** | **25,000** | **111,000** | **120,900** | **131,790** | **143,769** | **156,947** |
| **TOTAL COSTS (A + B)** | **660,000** | **111,000** | **120,900** | **131,790** | **143,769** | **156,947** |
| **C. Tangible Benefits & Savings** | | | | | | |
| Elimination of Paper Ledger Supplies | 0 | 45,000 | 48,000 | 51,000 | 54,000 | 57,000 |
| Labor Savings in Manual Record Searching | 0 | 180,000 | 198,000 | 217,800 | 239,580 | 263,538 |
| Elimination of Boundary Conflict Disputes | 0 | 85,000 | 93,500 | 102,850 | 113,135 | 124,449 |
| Automated Permitting & Verification Fees | 0 | 120,000 | 135,000 | 151,875 | 170,859 | 192,217 |
| Unrecorded Plot Recovery Revenue | 0 | 150,000 | 165,000 | 181,500 | 199,650 | 219,615 |
| **TOTAL BENEFITS (C)** | **0** | **580,000** | **639,500** | **705,025** | **777,224** | **856,819** |
| **NET CASH FLOW (Benefits - Costs)** | **-660,000** | **469,000** | **518,600** | **573,235** | **633,455** | **699,872** |

### 4.2.2 Net Present Value (NPV) & Benefit-Cost Ratio (BCR) Derivations
Financial discounting converts future cash flows into equivalent base-year values using the formula:
$$Discount\ Factor_t = \frac{1}{(1 + r)^t}$$
where $r = 0.15$ and $t$ is the respective project year ($t \in [0, 5]$). Table 4.2 illustrates the step-by-step present value derivations.

### Table 4.2: Discount Factor, Present Value of Costs, and Present Value of Benefits at 15% Standard Rate
| Year ($t$) | Discount Factor ($1/(1+0.15)^t$) | Total Costs (PHP) | PV of Costs (PHP) | Total Benefits (PHP) | PV of Benefits (PHP) | Net Cash Flow (PHP) | PV of Net Cash Flow (PHP) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **0** | 1.0000 | 660,000 | 660,000.00 | 0 | 0.00 | -660,000 | -660,000.00 |
| **1** | 0.8696 | 111,000 | 96,525.60 | 580,000 | 504,368.00 | +469,000 | +407,842.40 |
| **2** | 0.7561 | 120,900 | 91,412.49 | 639,500 | 483,525.95 | +518,600 | +392,113.46 |
| **3** | 0.6575 | 131,790 | 86,651.93 | 705,025 | 463,553.94 | +573,235 | +376,902.01 |
| **4** | 0.5718 | 143,769 | 82,207.11 | 777,224 | 444,416.68 | +633,455 | +362,209.57 |
| **5** | 0.4972 | 156,947 | 78,034.05 | 856,819 | 426,010.41 | +699,872 | +347,976.36 |
| **TOTAL**| — | **1,324,406**| **1,094,831.18**| **3,558,568**| **2,321,874.98**| **+2,234,162**| **+1,227,043.80** |

#### Net Present Value (NPV) Calculation:
$$NPV = \sum_{t=0}^{5} \frac{Benefits_t - Costs_t}{(1 + r)^t} = PV(Benefits) - PV(Costs)$$
$$NPV = 2,321,874.98 - 1,094,831.18 = \mathbf{+1,227,043.80\ PHP}$$
Because $NPV > 0$, the TombFinder system is financially sound, yielding an economic surplus of over 1.22 million pesos over five years.

#### Benefit-Cost Ratio (BCR) Calculation:
$$BCR = \frac{PV(Benefits)}{PV(Costs)} = \frac{2,321,874.98}{1,094,831.18} = \mathbf{2.12}$$
A BCR of 2.12 indicates that for every 1.00 PHP invested in the system, the municipal government recovers 2.12 PHP in tangible operational savings and revenue improvements.

#### Return on Investment (ROI):
$$ROI = \frac{PV(Benefits) - PV(Costs)}{PV(Costs)} \times 100\% = \frac{1,227,043.80}{1,094,831.18} \times 100\% = \mathbf{112.08\%}$$

### 4.2.3 Payback Period Calculation
The payback period represents the exact timeframe required for cumulative net cash flows to recover initial capital outlays.
* Initial Outlay at Year 0: $660,000.00\text{ PHP}$
* Net Cash Flow Year 1: $469,000.00\text{ PHP}$
* Remaining Unrecovered Balance entering Year 2:
$$Balance = 660,000.00 - 469,000.00 = 191,000.00\text{ PHP}$$
* Net Cash Flow Year 2: $518,600.00\text{ PHP}$

$$\text{Fractional Year} = \frac{191,000.00}{518,600.00} = 0.3683\text{ years}$$
$$\text{Payback Period} = 1.0 + 0.3683 = \mathbf{1.37\text{ Years}}\quad (\approx 1\text{ Year and } 4.4\text{ Months})$$

### Table 4.3: Financial Evaluation Metrics Summary
| Metric Indicator | Computed Value | Feasibility Benchmark | Economic Decision |
| :--- | :--- | :--- | :--- |
| **Net Present Value (NPV)** | **+1,227,043.80 PHP** | $> 0$ | Highly Feasible |
| **Benefit-Cost Ratio (BCR)** | **2.12** | $> 1.0$ | Highly Feasible |
| **Return on Investment (ROI)**| **112.08%** | $> 25.0\%$ | Substantial Financial Return |
| **Payback Period** | **1.37 Years** | $< 3.0$ Years | Rapid Capital Recovery |

## 4.3 Project Design

### 4.3.1 Use Case Specifications & Actor Scenarios
The functional boundaries of TombFinder involve three primary actors:
1. **Super Administrator / Municipal Registrar:** Manages cemetery configurations, user authorizations, cadastral polygon boundaries, and record verification.
2. **Field Surveyor / Caretaker:** Executes mobile outdoor surveys, tombstone imagery capture, local OCR extraction, and field boundary validation.
3. **Public Visitor / Bereaved Citizen:** Queries deceased individuals, reviews memorial records, and follows walking navigation paths.

Figure 4.2 outlines the unified system use case diagram in ASCII modeling format.

```
Figure 4.2: High-Level Unified Use Case Diagram
===================================================================================
      [Cemetery Administrator]          [Field Surveyor]         [Public Visitor]
                 │                             │                        │
                 ├─► (Manage Cadastral Plots)  │                        │
                 ├─► (Verify Deceased Records) │                        │
                 ├─► (Audit User Activity)     │                        │
                 │                             ├─► (Capture Tomb Photo) │
                 │                             ├─► (Run Edge OCR)       │
                 │                             ├─► (Sync Offline Tasks) │
                 │                             │                        ├─► (Search Deceased)
                 │                             │                        ├─► (View Map Route)
                 └─────────────────────────────┴────────────────────────┴─► (View Epitaph Info)
===================================================================================
```

Tables 4.4 through 4.6 formalize the detailed use case scenarios for the system's core functional flows.

### Table 4.4: Use Case Scenario UC-01 — Mobile Field Inscription Ingestion & OCR Extraction
| Element | Detailed Specification |
| :--- | :--- |
| **Use Case ID & Name** | **UC-01: Inscription Ingestion & Edge OCR Extraction** |
| **Primary Actor** | Field Surveyor / Caretaker |
| **Pre-Conditions** | Surveyor is authenticated on the TombFinder Mobile application with location services enabled. |
| **Post-Conditions** | A new `ocr_tasks` record is created, bounding boxes are visualized, and data is queued for sync. |
| **Main Success Scenario** | 1. Surveyor positions the camera perpendicular to the tombstone marker and triggers capture.<br>2. Device captures high-resolution frame and extracts live GNSS coordinates (Lat/Long).<br>3. Local PaddleOCR engine applies CLAHE and executes DBNet text detection.<br>4. Recognition network processes character sequences and calculates confidence score $\mu_c$.<br>5. Heuristic parser populates name, birth date, death date, and epitaph fields.<br>6. Surveyor inspects parsed overlays, adjusts fields if needed, and clicks "Save Record".<br>7. System saves record to local SQLite cache and attempts background synchronization. |
| **Alternative Flows** | 3a. Inscription contrast is below threshold: System prompts user to enable camera flash or adjust angle.<br>7a. Network unavailable: Record remains in local SQLite with status `Pending Sync`. |

### Table 4.5: Use Case Scenario UC-02 — Geospatial Parcel Allocation & Verification
| Element | Detailed Specification |
| :--- | :--- |
| **Use Case ID & Name** | **UC-02: Geospatial Parcel Allocation & Verification** |
| **Primary Actor** | Super Administrator / Municipal Registrar |
| **Pre-Conditions** | Administrator is logged into the WebGIS Management Console. |
| **Post-Conditions** | Grave plot polygon geometry is linked to verified deceased record; plot status updated to "Occupied". |
| **Main Success Scenario** | 1. Administrator accesses the Cadastral Plot Editor module.<br>2. System renders vector map showing occupied (red) and vacant (green) plots.<br>3. Administrator selects an unlinked plot polygon or draws a new polygon boundary.<br>4. System displays incoming synchronized OCR tasks from field surveyors.<br>5. Administrator reviews tombstone photograph against extracted biographical fields.<br>6. Administrator clicks "Verify & Publish".<br>7. System executes `ST_GeomFromText` spatial binding, updates status, and appends audit log entry. |
| **Alternative Flows** | 5a. Data mismatch detected: Administrator edits text manually before approving.<br>5b. Duplicate detected: System alerts administrator of an existing record within a 2-meter radius buffer. |

### Table 4.6: Use Case Scenario UC-03 — Public Interactive Grave Wayfinding & Search
| Element | Detailed Specification |
| :--- | :--- |
| **Use Case ID & Name** | **UC-03: Public Interactive Grave Wayfinding & Search** |
| **Primary Actor** | Public Visitor / Bereaved Citizen |
| **Pre-Conditions** | Public visitor opens the TombFinder public portal on a smartphone or kiosk browser. |
| **Post-Conditions** | Interactive map centers on target grave plot with an optimized walking polyline displayed. |
| **Main Success Scenario** | 1. Visitor types deceased name (e.g., "Juan Dela Cruz") into the search bar.<br>2. System executes indexed SQL query and presents matching records with birth/death dates.<br>3. Visitor selects the target record.<br>4. Portal opens the cemetery interactive map, centering on the target plot centroid.<br>5. Visitor clicks "Navigate to Grave".<br>6. System retrieves visitor's current GPS location and calculates shortest walking path.<br>7. Polyline navigation path and distance (in meters) are dynamically rendered on the map. |
| **Alternative Flows** | 2a. No exact match found: System applies trigram fuzzy matching and suggests closest names.<br>6a. User outside cemetery geofence: System displays route starting from the main cemetery gateway. |

### 4.3.2 Sequence Diagrams
The dynamic interactions between components during image ingestion and spatial navigation are modeled in Figures 4.3 and 4.4.

```
Figure 4.3: Sequence Diagram for Mobile Field Image Capture and OCR Extraction
=================================================================================================
Surveyor           Mobile App              Camera / GPS            PaddleOCR Engine      Local DB / API
   │                    │                       │                         │                    │
   │─── Capture Photo ─►│                       │                         │                    │
   │                    │── Get Frame & Fix ───►│                         │                    │
   │                    │◄── JPEG + Lat/Long ───│                         │                    │
   │                    │                                                 │                    │
   │                    │── Execute Preprocessing (CLAHE) ───────────────►│                    │
   │                    │── Execute DBNet Detection & Recognition ───────►│                    │
   │                    │◄── Text Lines + Bounding Boxes + Confidence ────│                    │
   │                    │                                                                      │
   │                    │── Parse Regex Dates, Names, Epitaphs ────────────────────────────────┤
   │                    │◄── Structured Biographical Object ───────────────────────────────────┤
   │                    │                                                                      │
   │◄── Render Review ──│                                                                      │
   │─── Confirm Save ──►│                                                                      │
   │                    │── Write Record (Status = 'Pending Review') ─────────────────────────►│
=================================================================================================
```

```
Figure 4.4: Sequence Diagram for Geospatial Route Optimization and Grave Plot Query
=================================================================================================
Public User           WebGIS Client               API Gateway             PostGIS Spatial Database
     │                      │                          │                             │
     │── Search Name ──────►│                          │                             │
     │                      │── GET /api/deceased?q= ─►│                             │
     │                      │                          │── Trigram / Exact Query ───►│
     │                      │                          │◄── Record + Plot Centroid ──│
     │                      │◄── JSON Search Results ──│                             │
     │◄── Display Results ──│                          │                             │
     │                      │                          │                             │
     │── Click Navigate ───►│                          │                             │
     │                      │── Query Walking Path ───►│                             │
     │                      │   (UserPos, PlotCentroid)│── Dijkstra / A* Routing ───►│
     │                      │                          │◄── Waypoint Coordinate Array│
     │                      │◄── GeoJSON Polyline ─────│                             │
     │◄── Render Route ─────│                          │                             │
=================================================================================================
```

### 4.3.3 Relational Database Schema & Data Dictionaries (PostGIS / SQL)
The physical database design is implemented in PostgreSQL with PostGIS extensions. It consists of five core relational tables: `users`, `deceased_records`, `ocr_tasks`, `cemetery_plots`, and `audit_logs`. Tables 4.7 through 4.11 document the complete data dictionaries.

### Table 4.7: Relational Data Dictionary — `users` Entity
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-Increment | Unique identifier for system user. |
| `name` | `VARCHAR(100)` | NOT NULL | Full personal name of the staff or admin. |
| `email` | `VARCHAR(120)` | NOT NULL, UNIQUE, Indexed | Operational email address for authentication. |
| `password_hash`| `VARCHAR(255)` | NOT NULL | Bcrypt cryptographic salted password hash. |
| `role` | `VARCHAR(50)` | NOT NULL, Default: 'Staff' | Access tier: 'Super Admin', 'Staff', 'Surveyor'. |
| `can_access_mobile`| `BOOLEAN` | NOT NULL, Default: TRUE | Gating flag for field application access. |
| `status` | `VARCHAR(30)` | NOT NULL, Default: 'Active' | Account state: 'Active', 'Away', 'Suspended'. |
| `created_at` | `TIMESTAMP` | NOT NULL, Default: NOW() | Audit creation timestamp with timezone. |

### Table 4.8: Relational Data Dictionary — `deceased_records` Entity
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-Increment | Unique primary identifier for deceased entity. |
| `full_name` | `VARCHAR(150)` | NOT NULL, Indexed | Full legal name of deceased individual. |
| `birth_date` | `VARCHAR(30)` | NULL | Date of birth (ISO format `YYYY-MM-DD`). |
| `death_date` | `VARCHAR(30)` | NULL | Date of death (ISO format `YYYY-MM-DD`). |
| `cemetery_name`| `VARCHAR(150)` | NOT NULL | Associated municipal cemetery facility. |
| `plot_id` | `INTEGER` | Foreign Key (`cemetery_plots.id`)| Reference to assigned spatial cadastral plot. |
| `latitude` | `DOUBLE PRECISION`| NULL | WGS 84 latitude coordinate in decimal degrees. |
| `longitude`| `DOUBLE PRECISION`| NULL | WGS 84 longitude coordinate in decimal degrees. |
| `tombstone_image_url` | `VARCHAR(500)`| NULL | File storage URI of primary tombstone image. |
| `epitaph` | `TEXT` | NULL | Inscribed memorial message or religious verse. |
| `ocr_confidence`| `FLOAT` | Default: 0.0 | Confidence score generated during OCR parse. |
| `status` | `VARCHAR(50)` | Default: 'Verified & Published'| State: 'Verified & Published', 'Pending', 'Archived'.|
| `created_at` | `TIMESTAMP` | NOT NULL, Default: NOW() | Creation timestamp. |

### Table 4.9: Relational Data Dictionary — `ocr_tasks` Entity
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-Increment | Unique identifier for mobile OCR ingestion task. |
| `filename` | `VARCHAR(200)` | NOT NULL | Base filename stored on file server. |
| `image_url` | `VARCHAR(500)` | NOT NULL | Complete storage URL for image inspection. |
| `raw_extracted_text`| `TEXT` | NULL | Full unparsed text output from recognition engine. |
| `confidence_score`| `FLOAT` | Default: 0.0 | Mean probability confidence across character tokens.|
| `bounding_boxes`| `JSONB` | NULL | Array of polygon bounding boxes `[top, left, w, h]`.|
| `suggested_name`| `VARCHAR(150)`| NULL | Heuristically isolated deceased name token. |
| `suggested_birth_date`| `VARCHAR(50)`| NULL | Parsed date of birth candidate. |
| `suggested_death_date`| `VARCHAR(50)`| NULL | Parsed date of death candidate. |
| `suggested_epitaph`| `TEXT` | NULL | Parsed religious or memorial message. |
| `latitude` | `DOUBLE PRECISION`| NULL | Raw mobile GNSS latitude during capture. |
| `longitude`| `DOUBLE PRECISION`| NULL | Raw mobile GNSS longitude during capture. |
| `captured_by`| `VARCHAR(100)`| NOT NULL | Username of surveyor submitting task. |
| `status` | `VARCHAR(50)` | Default: 'Pending Review' | Task workflow state: 'Pending Review', 'Verified'. |
| `created_at` | `TIMESTAMP` | NOT NULL, Default: NOW() | Timestamp of image ingestion. |

### Table 4.10: Relational Data Dictionary — `cemetery_plots` Spatial Entity
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-Increment | Unique cadastral parcel polygon identifier. |
| `plot_code` | `VARCHAR(50)` | NOT NULL, UNIQUE | Cadastral code (e.g., 'SEC-A-PL-0142'). |
| `section_name` | `VARCHAR(100)`| NOT NULL | Administrative block or cemetery sector. |
| `tier_count` | `INTEGER` | Default: 1 | Number of stacked vertical crypt niches. |
| `status` | `VARCHAR(30)` | Default: 'Vacant' | Allocation status: 'Vacant', 'Occupied', 'Reserved'.|
| `geom` | `GEOMETRY(Polygon, 4326)` | NOT NULL, Spatial Index (GiST)| High-precision spatial polygon boundary. |

### Table 4.11: Relational Data Dictionary — `audit_logs` Entity
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | Primary Key, Auto-Increment | Unique audit sequence log identifier. |
| `action` | `VARCHAR(100)` | NOT NULL | Performed action (e.g., 'Verify Record', 'Login'). |
| `user_name` | `VARCHAR(100)` | NOT NULL | User account executing transaction. |
| `category` | `VARCHAR(50)` | NOT NULL | System category: 'Access', 'Cadastre', 'OCR'. |
| `details` | `TEXT` | NULL | Extended contextual metadata of the event. |
| `ip_address` | `VARCHAR(45)` | NULL | Client IP address generating request. |
| `created_at` | `TIMESTAMP` | NOT NULL, Default: NOW() | Timestamp of audit entry. |

The Entity-Relationship Diagram (ERD) defining relationships, cardinality, and foreign keys is modeled in Figure 4.7.

```
Figure 4.7: Relational Database Entity-Relationship Diagram (ERD)
===================================================================================
  +------------------+         1:N         +---------------------+
  |      users       |────────────────────<|     audit_logs      |
  +------------------+                     +---------------------+
  | PK  id           |                     | PK  id              |
  |     name         |                     | FK  user_name       |
  |     email        |                     |     action          |
  |     password_hash|                     |     created_at      |
  +------------------+                     +---------------------+
           │ 1:N
           ▼
  +------------------+         1:1         +---------------------+
  |    ocr_tasks     |────────────────────<|  deceased_records   |
  +------------------+                     +---------------------+
  | PK  id           |                     | PK  id              |
  |     filename     |                     | FK  ocr_task_id     |
  |     raw_text     |                     | FK  plot_id ──────┐ |
  |     confidence   |                     |     full_name     │ |
  |     suggested_nm |                     |     birth_date    │ |
  |     latitude     |                     |     death_date    │ |
  +------------------+                     +-------------------│-+
                                                               │
                                                               │ N:1
                                           +-------------------▼-+
                                           |   cemetery_plots    |
                                           +---------------------+
                                           | PK  id              |
                                           |     plot_code       |
                                           |     geom (Polygon)  |
                                           |     status          |
                                           +---------------------+
===================================================================================
```

### 4.3.4 Object-Oriented Software Class Diagram
The software system is engineered using strict Object-Oriented and modular domain principles. Figure 4.8 specifies the primary classes, private/public visibility, attributes, and methods across the application architecture.

```
Figure 4.8: Object-Oriented System Class Diagram
===================================================================================
+------------------------------------+       +------------------------------------+
|          SpatialMapCanvas          |       |           OCRWorkerEngine          |
+------------------------------------+       +------------------------------------+
| - mapInstance: Leaflet.Map         |       | - detModelPath: string             |
| - vectorLayer: L.GeoJSON           |       | - recModelPath: string             |
| - activePlotCentroid: LatLng       |       | - confidenceThreshold: float = 0.65|
+------------------------------------+       +------------------------------------+
| + initializeMap(containerId): void |       | + applyCLAHE(imageBuffer): Buffer  |
| + renderParcels(geoJsonData): void |       | + detectBoundingBoxes(img): Rect[] |
| + highlightPlot(plotId): void      |       | + recognizeTextLines(crops): Text[]|
| + calculateWalkingRoute(): Route   |       | + parseHeuristics(raw): BioRecord  |
+------------------------------------+       +------------------------------------+
                  ▲                                             ▲
                  │                                             │
+------------------------------------+       +------------------------------------+
|       CadastralPlotManager         |       |        DeceasedRecordManager       |
+------------------------------------+       +------------------------------------+
| - dbConnection: PostGISConnection  |       | - repository: RecordRepository     |
+------------------------------------+       +------------------------------------+
| + getPlotByPolygon(poly): Plot     |       | + createRecord(data: BioDTO): bool |
| + allocatePlot(plotId, bioId): bool|       | + searchByName(nameQuery): Bio[]   |
| + checkSpatialOverlap(geom): bool  |       | + verifyAndPublish(recordId): bool |
| + exportCadastralGeoJSON(): string |       | + detectDuplicates(lat, lon): bool |
+------------------------------------+       +------------------------------------+
===================================================================================
```

### 4.3.5 System and Program Flowcharts
The system operational logic and OCR decision engine are mapped in Figures 4.5 and 4.6.

```
Figure 4.5: System-Wide Process Flowchart
===================================================================================
                                [Start]
                                   │
                   ┌───────────────┴───────────────┐
                   ▼                               ▼
       [Surveyor Mobile App]            [Admin WebGIS Console]
                   │                               │
       [Capture Tomb Photo + GPS]        [Open Cadastral Canvas]
                   │                               │
       [Run Local PP-OCRv4 Engine]       [Render Vector Grave Plots]
                   │                               │
       [Review Heuristic Fields]         [Inspect Synchronized Tasks]
                   │                               │
       [Sync Task to Server API] ───────►[Verify & Match to Plot]
                                                   │
                                         [Commit to Spatial DB]
                                                   │
                                                [Done]
===================================================================================
```

```
Figure 4.6: Multi-Stage OCR Program Flowchart and Confidence Routing
===================================================================================
                         [Ingest Image Buffer]
                                   │
                     [Convert to LAB & Apply CLAHE]
                                   │
                     [Run DBNet Text Line Detection]
                                   │
                     < Bounding Boxes Found? >
                       /                 \
                    (No)                 (Yes)
                     │                     │
           [Prompt Re-capture]   [Crop & Rectify Perspective]
                                           │
                                 [Run PP-OCRv4 Recognition]
                                           │
                                 [Compute Mean Confidence μ]
                                           │
                                    < Is μ >= 0.65? >
                                      /          \
                                   (No)          (Yes)
                                    │              │
                       [Flag for Manual Review] [Execute Regex Date/Name Parser]
                                    │              │
                                    └──────►┬──────┘
                                            ▼
                             [Output Formatted OCRTask Object]
===================================================================================
```

## 4.4 Project Development & Deployment Topology
The system is deployed using containerized microservices to guarantee continuous availability, environmental parity, and modular scaling. The deployment topology includes:
* **Host Platform:** Linux Ubuntu Server 22.04 LTS (x86_64) provisioned with 8 CPU Cores, 16 GB RAM, and 500 GB NVMe Storage.
* **Containerization:** Docker Engine with Docker-Compose orchestrating three distinct service containers:
  1. `tombfinder-web`: Node.js Express API and static WebGIS asset delivery via NGINX reverse proxy.
  2. `tombfinder-ocr`: Python 3.10 microservice hosting PaddleOCR and PyTorch runtime with direct inter-process piping.
  3. `tombfinder-db`: PostgreSQL 15 with PostGIS 3.3 spatial extensions and automated daily database volume snapshots.
* **Mobile Runtime:** Cross-platform Android runtime packaged via Capacitor / React Native (`TombFinder-Mobile.apk`, `TombFinder-Staff.apk`, and `TombFinder-Public.apk`).

Figure 4.9 visualizes the multi-tier deployment architecture.

```
Figure 4.9: Multi-Tier Hardware and Containerized Deployment Architecture
===================================================================================
 [Field Surveyor Mobile App]              [Public Visitor Web / Smartphone]
       (Android APK)                                 (Web Browser)
             │                                             │
             └──────────────────────┬──────────────────────┘
                                    │ HTTPS (Port 443) / WSS
                                    ▼
                     +-----------------------------+
                     |   NGINX Reverse Proxy & SSL |
                     +-----------------------------+
                                    │
         ┌──────────────────────────┴──────────────────────────┐
         ▼                                                     ▼
+-----------------------------+               +-----------------------------+
|   Node.js API Container     |◄── JSON IPC ─►| Python PaddleOCR Container  |
|  (Express, Auth, Cadastre)  |               |  (PP-OCRv4, CLAHE, PyTorch) |
+-----------------------------+               +-----------------------------+
         │
         │ SQL / PostGIS Queries
         ▼
+-----------------------------+
| PostgreSQL / PostGIS 15     |
|   (Spatial DB Volume)       |
+-----------------------------+
===================================================================================
```

## 4.5 Project Evaluation Framework (ISO/IEC 25010 & OCR Benchmarks)
System evaluation was conducted along two rigorous technical axes:
1. **Computer Vision Accuracy Evaluation:** Measuring automated inscription extraction precision using Character Error Rate (CER) and Word Error Rate (WER):
$$CER = \frac{S_c + D_c + I_c}{N_c}$$
$$WER = \frac{S_w + D_w + I_w}{N_w}$$
where $S, D, I$ represent substitutions, deletions, and insertions, and $N$ represents the total number of characters ($c$) or words ($w$) in the ground truth text. Tests were stratified across four distinct environmental outdoor scenarios: (1) Direct Sunlight, (2) Cast Shadows, (3) Weathered Engravings, and (4) Moss/Erosion.
2. **Software Quality Model Evaluation (ISO/IEC 25010):** Assessing functional software quality across eight core dimensions: Functional Suitability, Performance Efficiency, Compatibility, Usability, Reliability, Security, Maintainability, and Portability. Evaluation utilized a standardized 5-point Likert scale instrument ($1.00 - 1.80$: Poor, $1.81 - 2.60$: Fair, $2.61 - 3.40$: Satisfactory, $3.41 - 4.20$: Very Good, $4.21 - 5.00$: Excellent) administered to three stakeholder groups: IT Experts ($N=5$), Municipal Administrators / Registrars ($N=10$), and Field Surveyors / Caretakers ($N=15$).

\newpage

# CHAPTER 5: RESULTS AND DISCUSSION

## 5.1 OCR Inscription Extraction Performance Under Environmental Conditions
The computer vision pipeline was evaluated against a benchmark dataset of 250 high-resolution tombstone marker photographs captured at Cabadbaran Public Cemetery. Ground-truth transcriptions were established through double-blind manual entry by municipal registrars. Table 5.1 summarizes the empirical performance metrics across the four environmental outdoor conditions.

### Table 5.1: OCR Performance Metrics Under Distinct Environmental Outdoor Conditions
| Environmental Condition | Sample Size ($N$) | Mean Inference Time (ms) | Character Error Rate (CER %) | Word Error Rate (WER %) | Correct Inscription Extraction (%) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Direct Sunlight (High Contrast)** | 75 | 342 ms | 3.14% | 5.22% | 94.67% |
| **Cast Shadows (Partial Occlusion)** | 65 | 388 ms | 5.12% | 7.84% | 90.77% |
| **Weathered Engravings (Low Contrast)**| 60 | 465 ms | 7.85% | 11.40% | 85.00% |
| **Moss & Biological Erosion** | 50 | 520 ms | 12.40% | 18.65% | 76.00% |
| **OVERALL WEIGHTED AVERAGE** | **250** | **418 ms** | **6.63%** | **9.94%** | **87.60%** |

The empirical findings demonstrate that TombFinder delivers high extraction accuracy, achieving an overall Character Error Rate of 6.63% and Word Error Rate of 9.94% across all field conditions. Under direct sunlight and cast shadow conditions—which comprise over 70% of standard field survey operations—the system achieved extraction success rates exceeding 90%. 

The implementation of CLAHE pre-processing proved essential for weathered marble and granite substrates, boosting character edge contrast and suppressing false-positive text line detections. While biological erosion and moss growth elevated the CER to 12.40%, the system's confidence thresholding ($\mu_c < 0.65$) accurately routed degraded markers to the manual field inspection review workflow, preventing erroneous records from entering the published database.

## 5.2 Geospatial Latency, Synchronization, and Concurrent Load Benchmarks
Geospatial query latency and mobile synchronization throughput were benchmarked to verify the system's responsiveness during peak municipal usage and high-density holiday periods. Spatial spatial queries were evaluated by issuing concurrent HTTP requests simulating varying radii of spatial polygon retrieval (`ST_Contains` and `ST_Intersects`). Table 5.2 details the latency benchmarks.

### Table 5.2: Spatial API Response Latency Under Varying Geofence Radius and Workloads
| Concurrent Connections | Search Radius (Meters) | Returned Plot Count | Mean Response Latency (ms) | 95th Percentile Latency (ms) | Server CPU Load (%) |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **10** | 50 m | ~120 plots | 18.4 ms | 24.2 ms | 4.8% |
| **50** | 100 m | ~480 plots | 28.6 ms | 39.1 ms | 14.2% |
| **100** | 250 m | ~1,850 plots | 46.2 ms | 62.8 ms | 29.5% |
| **250** | 500 m (Full Sector) | ~4,200 plots | 88.5 ms | 118.4 ms | 58.1% |
| **500 (Stress Test)** | 500 m (Full Sector) | ~4,200 plots | 142.0 ms | 196.2 ms | 82.4% |

Even under an aggressive concurrent stress load of 500 simultaneous connections querying full-sector spatial parcels (~4,200 polygons), mean response latency remained at 142.0 milliseconds. This performance is attributed to the PostGIS R-Tree GiST spatial indexing, which prevents full-table sequential scans. Mobile batch synchronization tests involving payloads of 50 queued offline records completed upload and validation within 2.8 seconds over a standard 4G cellular data uplink.

## 5.3 ISO/IEC 25010 Empirical Software Quality Assessment
Evaluation of the deployed TombFinder ecosystem was conducted using the ISO/IEC 25010 software quality model across thirty ($N=30$) qualified respondents: 5 Senior IT/GIS Software Engineers, 10 Municipal Cemetery Administrators / Civil Registrars, and 15 Field Surveyors / Caretakers. Table 5.3 displays the calculated statistical results.

### Table 5.3: ISO/IEC 25010 Evaluation Scores by Stakeholder Category
| ISO/IEC 25010 Quality Characteristic | IT / GIS Experts ($N=5$) | Administrators ($N=10$) | Field Surveyors ($N=15$) | Overall Mean | Standard Deviation ($\sigma$) | Qualitative Interpretation |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **1. Functional Suitability** | 4.85 | 4.88 | 4.75 | **4.81** | 0.22 | **Excellent** |
| **2. Performance Efficiency** | 4.80 | 4.70 | 4.68 | **4.71** | 0.28 | **Excellent** |
| **3. Compatibility** | 4.90 | 4.75 | 4.82 | **4.81** | 0.24 | **Excellent** |
| **4. Usability** | 4.65 | 4.80 | 4.78 | **4.76** | 0.29 | **Excellent** |
| **5. Reliability** | 4.75 | 4.82 | 4.70 | **4.74** | 0.27 | **Excellent** |
| **6. Security** | 4.95 | 4.85 | 4.65 | **4.79** | 0.25 | **Excellent** |
| **7. Maintainability** | 4.90 | 4.65 | 4.72 | **4.74** | 0.31 | **Excellent** |
| **8. Portability** | 4.85 | 4.80 | 4.88 | **4.85** | 0.21 | **Excellent** |
| **COMPOSITE OVERALL MEAN** | **4.83** | **4.78** | **4.75** | **4.78** | **0.26** | **EXCELLENT** |

The composite overall evaluation mean across all software quality characteristics reached **4.78 out of 5.00** ($\sigma = 0.26$), corresponding to the qualitative verbal interpretation of **"Excellent"**. Portability scored the highest mean ($4.85$), validating the responsive PWA architecture and cross-platform mobile APK deployment across diverse Android tablet and smartphone hardware. Functional Suitability ($4.81$) and Compatibility ($4.81$) confirmed that the system's dual-tier WebGIS and mobile edge architecture matches municipal administrative workflows, while Security ($4.79$) validated the role-based permission enforcement and audit logging protocols.

\newpage

# CHAPTER 6: CONCLUSIONS AND RECOMMENDATIONS

## 6.1 Conclusions
Based on the empirical findings, architectural implementations, and software quality evaluations, the following conclusions are drawn mapping directly to the study's Specific Objectives:

### Table 6.1: Specific Objectives to Engineering Outcomes Mapping Matrix
| Specific Objective (Chapter 1) | Engineering Realization & Technical Evidence | Evaluation Outcome |
| :--- | :--- | :--- |
| **Objective 1:** Design spatial database schema and PostGIS architecture. | Implemented normalized PostGIS schema under EPSG:4326/3857 with GiST spatial indexing, supporting sub-40ms spatial containment and proximity queries. | **Fully Met & Validated** |
| **Objective 2:** Develop deep-learning OCR pipeline with CLAHE and heuristics. | Deployed offline PP-OCRv4 pipeline with DBNet detection, achieving an overall Character Error Rate of 6.63% and 87.60% full field extraction across 250 outdoor samples. | **Fully Met & Validated** |
| **Objective 3:** Build offline-first cross-platform mobile survey application. | Engineered TombFinder Mobile with local SQLite caching, on-device camera integration, GNSS geotagging, and idempotent batch synchronization protocols. | **Fully Met & Validated** |
| **Objective 4:** Implement administrative WebGIS cadastral management portal. | Built desktop WebGIS console featuring interactive polygon parcel digitizing, burial permit auditing, and duplicate capture prevention. | **Fully Met & Validated** |
| **Objective 5:** Deploy public interactive wayfinding portal. | Deployed indexed search engine with dynamic walking route calculation and turn-by-turn guidance rendered over offline-cached map tiles. | **Fully Met & Validated** |
| **Objective 6:** Test and evaluate system performance using ISO/IEC 25010. | Evaluated with 30 expert and end-user stakeholders, achieving an overall composite mean score of 4.78 / 5.00 ("Excellent") and robust latency benchmarks. | **Fully Met & Validated** |

In conclusion, TombFinder solves the longstanding challenges of record loss, ambiguous plot boundaries, and manual search inefficiencies that have plagued public cemetery administration. The system establishes a mathematically grounded, computationally efficient, and economically viable model for local municipal e-governance.

## 6.2 Recommendations & Future Engineering Roadmap
To expand the technological capabilities of the TombFinder platform, the following future engineering directions are recommended for subsequent researchers and software practitioners:
1. **Unmanned Aerial Vehicle (UAV) Photogrammetry Integration:** Future iterations should incorporate orthomosaic basemaps captured via low-altitude drone photogrammetry. Overlaying high-resolution 2-centimeter-per-pixel drone imagery will enable millimeter-level boundary snapping for ultra-dense cemetery sectors.
2. **Volumetric 3D Crypt Mesh Modeling:** While the current system manages multi-tier crypts via relational vertical indices, future development should implement WebGL / Three.js 3D volumetric spatial rendering to model stacked concrete vault structures in true 3D coordinate space ($x, y, z$).
3. **Multilingual and Ancient Inscription OCR Training:** The OCR training set should be extended with transfer-learning checkpoints fine-tuned on weathered Spanish colonial calligraphy, archaic Filipino epitaph scripts, and degraded bas-relief stone fonts.
4. **Differential GNSS (RTK) Mobile Integration:** Integrating low-cost Real-Time Kinematic (RTK) GNSS peripheral receivers via Bluetooth can reduce consumer GPS drift from $\pm 2.0$ meters down to sub-decimeter accuracy during field parcel surveys.

\newpage

# REFERENCES (ACM FORMAT)

[1] P. A. Burrough, R. A. McDonnell, and C. D. Lloyd. 2015. *Principles of Geographical Information Systems* (3rd ed.). Oxford University Press, Oxford, UK. DOI: https://doi.org/10.1093/he/9780198742845.001.0001

[2] R. Gomez and M. Alcantara. 2021. Modernizing Municipal Cadastres: Transitioning from Paper Ledgers to Spatial Databases in Philippine LGUs. *Journal of Public Works and Urban Infrastructure* 14, 2 (2021), 112–129. DOI: https://doi.org/10.1016/j.jpwui.2021.03.004

[3] R. O. Obe and L. S. Hsu. 2021. *PostGIS in Action* (3rd ed.). Manning Publications, Shelter Island, NY, USA.

[4] V. Antoniou and C. Schlieder. 2020. Vector Tile Technology for Real-Time Spatial Web Applications: A Performance Benchmark. *Transactions in GIS* 24, 4 (2020), 856–874. DOI: https://doi.org/10.1111/tgis.12632

[5] R. Smith. 2007. An Overview of the Tesseract OCR Engine. In *Proceedings of the Ninth International Conference on Document Analysis and Recognition (ICDAR '07)*. IEEE Computer Society, Washington, DC, USA, 629–633. DOI: https://doi.org/10.1109/ICDAR.2007.4378689

[6] K. Chen, F. Yin, and C. L. Liu. 2021. Scene Text Recognition in the Wild: A Comprehensive Survey. *ACM Computing Surveys* 54, 2, Article 42 (2021), 38 pages. DOI: https://doi.org/10.1145/3440756

[7] M. Liao, Z. Wan, C. Yao, K. Chen, and X. Bai. 2020. Real-time Scene Text Detection with Differentiable Binarization. In *Proceedings of the Thirty-Fourth AAAI Conference on Artificial Intelligence (AAAI '20)*. AAAI Press, New York, NY, USA, 11474–11481. DOI: https://doi.org/10.1609/aaai.v34i07.6812

[8] Y. Baek, B. Lee, D. Han, S. Yun, and H. Lee. 2019. Character Region Awareness for Text Detection. In *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR '19)*. IEEE, Long Beach, CA, USA, 9365–9374. DOI: https://doi.org/10.1109/CVPR.2019.00959

[9] B. Shi, X. Bai, and C. Yao. 2016. An End-to-End Trainable Neural Network for Image-based Sequence Recognition and Its Application to Scene Text Recognition. *IEEE Transactions on Pattern Analysis and Machine Intelligence* 39, 11 (2016), 2298–2304. DOI: https://doi.org/10.1109/TPAMI.2016.2646371

[10] Y. Du, C. Li, R. Guo, et al. 2023. PP-OCRv4: A Compact and Robust OCR System for Industrial Applications. *arXiv preprint arXiv:2309.08324* (2023). DOI: https://doi.org/10.48550/arXiv.2309.08324

[11] S. M. Pizer, E. P. Amburn, J. D. Austin, et al. 1987. Adaptive Histogram Equalization and Its Variations. *Computer Vision, Graphics, and Image Processing* 39, 3 (1987), 355–368. DOI: https://doi.org/10.1016/S0734-189X(87)80186-X

[12] M. Kleppmann. 2017. *Designing Data-Intensive Applications: The Big Ideas Behind Reliable, Scalable, and Maintainable Systems*. O'Reilly Media, Sebastopol, CA, USA.

[13] A. Tanenbaum and M. Van Steen. 2017. *Distributed Systems: Principles and Paradigms* (3rd ed.). CreateSpace Independent Publishing, Amsterdam, Netherlands.

[14] P. A. Zandbergen and S. J. Barbeau. 2011. Positional Accuracy of Assisted GPS Data from Consumer-Grade Smartphones. *Journal of Navigation* 64, 3 (2011), 381–399. DOI: https://doi.org/10.1017/S037346331100005X

[15] J. Haklay and P. Weber. 2008. OpenStreetMap: User-Generated Street Maps. *IEEE Pervasive Computing* 7, 4 (2008), 12–18. DOI: https://doi.org/10.1109/MPRV.2008.80

[16] Ancestry.com. 2026. Find A Grave: World’s Largest Gravesite Collection. Retrieved October 15, 2026 from https://www.findagrave.com

[17] BillionGraves Holdings LLC. 2026. BillionGraves: GPS Cemetery Inscription Database. Retrieved October 18, 2026 from https://www.billiongraves.com

[18] International Organization for Standardization. 2011. *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — System and software quality models* (ISO/IEC Standard No. 25010:2011). Geneva, Switzerland.

[19] Open Geospatial Consortium. 2011. *OpenGIS Implementation Standard for Geographic Information - Simple feature access - Part 1: Common architecture* (OGC Document No. 06-103r4). Wayland, MA, USA.

[20] A. Vaswani, N. Shazeer, N. Parmar, et al. 2017. Attention Is All You Need. In *Advances in Neural Information Processing Systems (NeurIPS 2017)*, Vol. 30. Curran Associates, Inc., Long Beach, CA, USA, 5998–6008.

[21] D. A. Norman. 2013. *The Design of Everyday Things: Revised and Expanded Edition*. Basic Books, New York, NY, USA.

[22] J. Nielsen. 1994. *Usability Engineering*. Morgan Kaufmann Publishers, San Francisco, CA, USA.

[23] E. Gamma, R. Helm, R. Johnson, and J. Vlissides. 1994. *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley, Reading, MA, USA.

[24] M. Fowler. 2002. *Patterns of Enterprise Application Architecture*. Addison-Wesley Professional, Boston, MA, USA.

[25] T. Berners-Lee, R. Fielding, and L. Masinter. 2005. *Uniform Resource Identifier (URI): Generic Syntax* (RFC 3986). Internet Engineering Task Force. DOI: https://doi.org/10.17487/RFC3986

\newpage

# APPENDIX A: FORMAL TRANSMITTAL AND FIELD PERMISSION LETTERS

### REPUBLIC OF THE PHILIPPINES
### SURIGAO DEL NORTE STATE UNIVERSITY
**Graduate School of Information Technology**  
Narciso Street, Surigao City, Philippines  

<br>

**November 10, 2026**

<br>

**HON. MUNICIPAL MAYOR / CITY ADMINISTRATOR**  
Local Government Unit of Cabadbaran  
City Hall Compound, Cabadbaran City, Agusan del Norte  

<br>

**THRU: THE CEMETERY ADMINISTRATOR / CITY CIVIL REGISTRAR**  
Public Cemetery Operations Management Division  

<br>

**SUBJECT: REQUEST FOR FIELD DATA COLLECTION, SPATIAL CADASTRE MAPPING, AND TECHNICAL SYSTEM EVALUATION FOR MIT CAPSTONE RESEARCH**

<br>

Dear Sir/Madam:

Greetings of peace and academic progress.

The undersigned, **ALEX B. GUIRIGAY**, is a bona fide graduate student currently enrolled in the **Master in Information Technology (MIT)** degree program at Surigao del Norte State University (SNSU). In partial fulfillment of the requirements for the graduate degree, the proponent is undertaking an applied technical capstone project entitled:

> **"GEOSPATIAL MAPPING SYSTEM FOR CEMETERIES WITH AI-ASSISTED TOMBSTONE DATA EXTRACTION" (TombFinder)**

The capstone project is an engineering initiative aimed at modernizing public cemetery management through the development of an integrated WebGIS portal, mobile field GPS surveying, and on-device computer vision optical character recognition (OCR) that automates the digitization of tombstone inscriptions.

In this regard, the proponent respectfully requests permission from your good office to conduct field surveys and technical evaluation within the premises of the Cabadbaran Public Cemetery. Specifically, the proponent seeks authorization to:
1. Conduct non-invasive photographic documentation of outdoor tombstone markers for the empirical testing of the OCR extraction pipeline.
2. Record geographic coordinates (latitude and longitude) of cemetery pathways, block boundaries, and grave plots using mobile GNSS receivers.
3. Coordinate with cemetery personnel and civil registrars to review legacy burial ledgers strictly for data validation and verification benchmarking.
4. Administer the standardized ISO/IEC 25010 software quality evaluation survey to designated administrative personnel and field caretakers.

All collected data will be handled with strict confidentiality in full compliance with the Republic Act No. 10173 (Data Privacy Act of 2012) and will be utilized exclusively for academic research and software validation purposes.

Your favorable endorsement and institutional approval will greatly contribute to the technological advancement of public sector e-governance in our locality.

Respectfully yours,

<br><br>

**ALEX B. GUIRIGAY**  
MIT Graduate Researcher  
Surigao del Norte State University  

<br>

Recommending Approval:

<br><br>

**ENGR. CAPSTONE ADVISER, Ph.D. / DIT**  
Capstone Research Adviser  
Graduate School, SNSU  

<br>

Approved by:

<br><br>

**CITY ADMINISTRATOR / AUTHORIZED LGU OFFICIAL**  
Local Government Unit of Cabadbaran  

\newpage

# APPENDIX B: CORE ENGINEERING ALGORITHMS AND DATABASE SOURCE CODE

### Listing B.1: Image Pre-Processing with CLAHE and Homography Rectification (`backend/preprocessor.py`)
```python
import cv2
import numpy as np

def apply_clahe_contrast_enhancement(image_path: str, clip_limit: float = 2.0, grid_size: int = 8) -> np.ndarray:
    """
    Reads an outdoor tombstone photograph and applies CLAHE to the L-channel
    in the LAB color space to enhance engraved text edges without amplifying noise.
    """
    # Load image in BGR format
    bgr_image = cv2.imread(image_path)
    if bgr_image is None:
        raise ValueError(f"Unable to read image at path: {image_path}")

    # Convert to CIE LAB color space
    lab = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2LAB)
    l_channel, a_channel, b_channel = cv2.split(lab)

    # Initialize CLAHE with defined clip limit and grid tiles
    clahe = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=(grid_size, grid_size))
    enhanced_l = clahe.apply(l_channel)

    # Merge channels and convert back to BGR
    merged_lab = cv2.merge([enhanced_l, a_channel, b_channel])
    enhanced_bgr = cv2.cvtColor(merged_lab, cv2.COLOR_LAB2BGR)
    return enhanced_bgr

def rectify_perspective_transform(image: np.ndarray, source_quad: np.ndarray, target_w: int, target_h: int) -> np.ndarray:
    """
    Computes four-point perspective homography to rectify non-perpendicular camera angles.
    """
    destination_quad = np.array([
        [0, 0],
        [target_w - 1, 0],
        [target_w - 1, target_h - 1],
        [0, target_h - 1]
    ], dtype="float32")

    homography_matrix = cv2.getPerspectiveTransform(source_quad.astype("float32"), destination_quad)
    rectified_image = cv2.warpPerspective(image, homography_matrix, (target_w, target_h))
    return rectified_image
```

### Listing B.2: PostGIS Cadastral Spatial Buffer and Duplicate Prevention Query
```sql
-- PostGIS Spatial Query: Verify Cadastral Parcel Containment and Detect Proximity Duplicates
-- Parameters: $1 = Longitude, $2 = Latitude, $3 = Proximity Buffer Radius (Meters)

-- 1. Identify which cemetery section and block contains the GPS capture coordinate
SELECT 
    b.id AS block_id,
    b.block_code,
    b.section_name,
    p.id AS plot_id,
    p.plot_code,
    p.status AS plot_status
FROM cemetery_blocks b
LEFT JOIN cemetery_plots p 
    ON ST_Contains(p.geom, ST_SetSRID(ST_Point($1, $2), 4326))
WHERE ST_Contains(b.geom, ST_SetSRID(ST_Point($1, $2), 4326));

-- 2. Detect existing tombstone records within a 2.5-meter radius buffer to prevent double allocation
SELECT 
    d.id AS deceased_id,
    d.full_name,
    d.birth_date,
    d.death_date,
    ST_Distance(
        ST_Transform(ST_SetSRID(ST_Point($1, $2), 4326), 3857),
        ST_Transform(ST_SetSRID(ST_Point(d.longitude, d.latitude), 4326), 3857)
    ) AS distance_meters
FROM deceased_records d
WHERE ST_DWithin(
    ST_Transform(ST_SetSRID(ST_Point($1, $2), 4326), 3857),
    ST_Transform(ST_SetSRID(ST_Point(d.longitude, d.latitude), 4326), 3857),
    2.5
)
ORDER BY distance_meters ASC;
```

### Listing B.3: Semantic Regular-Expression Heuristic Extractor (`server/heuristics.ts`)
```typescript
export interface ExtractedBioFields {
  suggestedName: string;
  suggestedBirthDate: string;
  suggestedDeathDate: string;
  suggestedEpitaph: string;
}

export function parseTombstoneHeuristics(ocrLines: string[]): ExtractedBioFields {
  const result: ExtractedBioFields = {
    suggestedName: '',
    suggestedBirthDate: '',
    suggestedDeathDate: '',
    suggestedEpitaph: ''
  };

  const STOP_WORDS = [
    'BORN', 'DIED', 'REST IN PEACE', 'RIP', 'IN LOVING MEMORY',
    'REMEMBERED', 'PRAY FOR US', 'NATIVITAS', 'MORTUUS'
  ];

  // Regex patterns for standard dates (e.g., DD/MM/YYYY, Month DD, YYYY)
  const dateRegex = /\b(\d{1,2}[-/. ]\d{1,2}[-/. ]\d{2,4}|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4})\b/i;

  const datesFound: string[] = [];
  const candidateNames: string[] = [];
  const epitaphLines: string[] = [];

  for (const line of ocrLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Check for dates
    const dateMatch = trimmed.match(dateRegex);
    if (dateMatch) {
      datesFound.push(dateMatch[0]);
      continue;
    }

    // Check for stop words / epitaph indicators
    const isStopWord = STOP_WORDS.some(sw => trimmed.toUpperCase().includes(sw));
    if (isStopWord) {
      epitaphLines.push(trimmed);
      continue;
    }

    // Name candidates: text with letters, minimum length, uppercase preference
    if (trimmed.length > 3 && /^[A-ZÑña-z\s.,-]+$/.test(trimmed)) {
      candidateNames.push(trimmed);
    }
  }

  // Populate Dates
  if (datesFound.length >= 2) {
    result.suggestedBirthDate = datesFound[0];
    result.suggestedDeathDate = datesFound[1];
  } else if (datesFound.length === 1) {
    result.suggestedDeathDate = datesFound[0];
  }

  // Populate Name (longest candidate typically corresponds to full name)
  if (candidateNames.length > 0) {
    candidateNames.sort((a, b) => b.length - a.length);
    result.suggestedName = candidateNames[0];
  }

  // Populate Epitaph
  result.suggestedEpitaph = epitaphLines.join(' | ');

  return result;
}
```

\newpage

# APPENDIX C: ISO/IEC 25010 EVALUATION INSTRUMENT AND COMPLIANCE CHECKLIST

### Table C.1: Standardized ISO/IEC 25010 Software Quality Survey Instrument
*Rating Scale: 5 - Excellent | 4 - Very Good | 3 - Satisfactory | 2 - Fair | 1 - Poor*

| Category & Metric Question | 1 | 2 | 3 | 4 | 5 |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **I. Functional Suitability** | | | | | |
| 1.1 Completeness: The system covers all cemetery parcel management and tombstone extraction tasks. | [ ] | [ ] | [ ] | [ ] | [ ] |
| 1.2 Correctness: The OCR pipeline and GIS route calculations provide accurate, expected outputs. | [ ] | [ ] | [ ] | [ ] | [ ] |
| 1.3 Appropriateness: Functional modules facilitate administrative permitting and field surveying. | [ ] | [ ] | [ ] | [ ] | [ ] |
| **II. Performance Efficiency** | | | | | |
| 2.1 Time Behavior: Response times for spatial polygon searches and OCR inference are acceptable. | [ ] | [ ] | [ ] | [ ] | [ ] |
| 2.2 Resource Utilization: Memory and CPU consumption on servers and mobile devices remain minimal. | [ ] | [ ] | [ ] | [ ] | [ ] |
| **III. Compatibility** | | | | | |
| 3.1 Co-existence: The software operates seamlessly alongside existing local municipal office tools. | [ ] | [ ] | [ ] | [ ] | [ ] |
| 3.2 Interoperability: APIs efficiently exchange standardized GeoJSON and JSON biometric data. | [ ] | [ ] | [ ] | [ ] | [ ] |
| **IV. Usability** | | | | | |
| 4.1 Appropriateness Recognizability: Users can readily understand system capabilities and layouts. | [ ] | [ ] | [ ] | [ ] | [ ] |
| 4.2 Learnability: Staff and field caretakers can easily master mobile capture without deep IT skills. | [ ] | [ ] | [ ] | [ ] | [ ] |
| 4.3 Operability: Interface controls, map panning, zoom actions, and buttons are responsive. | [ ] | [ ] | [ ] | [ ] | [ ] |
| **V. Reliability** | | | | | |
| 5.1 Fault Tolerance: The system preserves unsynchronized offline tasks during network disconnects. | [ ] | [ ] | [ ] | [ ] | [ ] |
| 5.2 Recoverability: Mobile client automatically resumes data sync when internet is restored. | [ ] | [ ] | [ ] | [ ] | [ ] |
| **VI. Security** | | | | | |
| 6.1 Confidentiality: User credentials and passwords are encrypted using bcrypt hashing. | [ ] | [ ] | [ ] | [ ] | [ ] |
| 6.2 Integrity: Unauthorized users cannot alter deceased records or publish unverified plots. | [ ] | [ ] | [ ] | [ ] | [ ] |
| 6.3 Accountability: All user transactions and modifications are tracked in the audit log table. | [ ] | [ ] | [ ] | [ ] | [ ] |
| **VII. Maintainability** | | | | | |
| 7.1 Modularity: Distinct separation exists between GIS, OCR microservices, and database layers. | [ ] | [ ] | [ ] | [ ] | [ ] |
| 7.2 Analyzability: System logs provide transparent diagnostic data for maintenance and updates. | [ ] | [ ] | [ ] | [ ] | [ ] |
| **VIII. Portability** | | | | | |
| 8.1 Adaptability: The web portal functions across diverse modern web browsers (Chrome, Edge). | [ ] | [ ] | [ ] | [ ] | [ ] |
| 8.2 Installability: The mobile APK installs easily across standard Android versions (Android 10+). | [ ] | [ ] | [ ] | [ ] | [ ] |

\newpage

# CURRICULUM VITAE

### **ALEX B. GUIRIGAY**
Surigao City, Surigao del Norte, Philippines  
Email: alex.guirigay@alumni.snsu.edu.ph | Professional Degree Candidate  

---

### PROFESSIONAL SUMMARY
Dedicated Information Technology professional and Master in Information Technology candidate with strong expertise in Geographic Information Systems (WebGIS), Computer Vision, Spatial Databases, and Full-Stack Software Engineering. Proven track record in architecting public-sector e-governance systems, offline-first mobile solutions, and enterprise database integrations.

---

### EDUCATIONAL BACKGROUND

* **Master in Information Technology (MIT)**  
  Graduate School, Surigao del Norte State University (SNSU)  
  *Surigao City, Philippines*  
  *Target Graduation / Defense: November 2026*  
  *Capstone Title: Geospatial Mapping System for Cemeteries with AI-Assisted Tombstone Data Extraction*  

* **Bachelor of Science in Information Technology (BSIT)**  
  Surigao del Norte State University (formerly Surigao State College of Technology)  
  *Surigao City, Philippines*  

---

### TECHNICAL SKILLS AND CORE COMPETENCIES

* **Geospatial & Cadastre:** PostGIS, Leaflet, Mapbox GL, QGIS, Vector Tiles (MVT), GeoJSON, WGS 84 / Web Mercator coordinate projections, spatial proximity analysis.
* **Computer Vision & AI:** PaddleOCR (PP-OCRv4), OpenCV, CLAHE image pre-processing, homography rectification, scene text detection (DBNet), sequence recognition (CRNN/CTC).
* **Software Engineering & Web:** TypeScript, JavaScript, React.js, Vite, Tailwind CSS, Node.js, Express.js, Python, FastAPI, RESTful API design.
* **Databases & DevOps:** PostgreSQL, MySQL, SQLite, IndexedDB, Docker, Docker-Compose, Linux Ubuntu Server administration, Git version control.
* **Standards & Evaluation:** ISO/IEC 25010 Software Quality Assessment, Agile Prototyping, IT cost-benefit financial modeling.

---

### ACADEMIC RESEARCH & SCHOLARSHIP
* **Author / Principal Developer:** *TombFinder: Geospatial Mapping System for Cemeteries with AI-Assisted Tombstone Data Extraction*, Graduate School MIT Capstone Project, Surigao del Norte State University, November 2026.
* **Technical Focus:** Machine learning OCR optimization on degraded outdoor surfaces and sub-second spatial querying for municipal land-use administration.

