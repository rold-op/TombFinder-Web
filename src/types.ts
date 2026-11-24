export interface UserAccount {
  id: number;
  name: string;
  email: string;
  password?: string;
  role: 'Super Admin' | 'Staff';
  status: 'Active' | 'Away' | 'Suspended';
  avatar_url: string;
  last_active: string;
  is_current_admin: boolean;
  can_access_web?: boolean;
  can_access_mobile?: boolean;
}

export interface DeceasedRecord {
  id: number;
  full_name: string;
  prefix?: string;
  first_name?: string;
  surname?: string;
  middle_initial?: string;
  suffix?: string;
  birth_date: string;
  death_date: string;
  cemetery_name: string;
  cemetery?: string;
  latitude: number;
  longitude: number;
  tombstone_image_url: string;
  epitaph: string;
  ocr_confidence: number;
  verified_by: string;
  status: 'Verified & Published' | 'Pending Verification' | 'Archived' | 'Failed' | 'Draft';
  ocr_task_id?: number;
  created_at: string;
}

export interface OCRBoundingBox {
  id: string;
  label: string;
  text: string;
  confidence: number;
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface OCRTask {
  id: number;
  filename: string;
  image_url: string;
  raw_extracted_text: string;
  confidence_score: number;
  angle_classification: string;
  ocr_engine: string;
  bounding_boxes: OCRBoundingBox[];
  suggested_name: string;
  prefix?: string;
  first_name?: string;
  surname?: string;
  middle_initial?: string;
  suffix?: string;
  suggested_birth_date: string;
  suggested_death_date: string;
  suggested_epitaph: string;
  cemetery_name: string;
  cemetery?: string;
  latitude: number;
  longitude: number;
  captured_by: string;
  source?: string;
  status: 'Pending Review' | 'Verified' | 'Flagged' | 'Draft';
  created_at: string;
}

export interface CemeteryPlot {
  id?: number;
  status: 'Occupied' | 'Recently Buried' | 'Reserved' | 'Available';
  occupant_name: string;
  lifespan: string;
  record_id?: number;
  latitude: number;
  longitude: number;
  elevation_m: number;
  tombstone_image_url?: string;
}

export interface AuditLog {
  id: number;
  action: string;
  actor: string;
  category: 'OCR' | 'Records' | 'Access' | 'Geospatial' | 'Report';
  details: string;
  timestamp: string;
}

export interface ProjectFileItem {
  path: string;
  category: 'Docker & Setup' | 'Backend & PaddleOCR' | 'Database & Models' | 'REST API Routers' | 'Frontend UI';
  language: string;
  description: string;
  content: string;
}

export interface CemeteryFacility {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}
