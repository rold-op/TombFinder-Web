import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  MapPin,
  LayoutDashboard,
  ScanText,
  BookOpen,
  Map as MapIcon,
  Users,
  FileBarChart,
  FileUp,
  Search,
  Plus,
  Check,
  RefreshCw,
  Download,
  Upload,
  Edit3,
  Trash2,
  Camera,
  SlidersHorizontal,
  ArrowUpRight,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
  Compass,
  ZoomIn,
  ZoomOut,
  UserCheck,
  FileSpreadsheet,
  Printer,
  Settings,
  PanelLeftClose,
  Menu,
  LogOut,
  Bell,
  Navigation,
  Footprints,
  Clock,
  Layers,
  Move,
  Globe,
  Smartphone,
  ShieldCheck,
  TrendingUp,
  FileText
} from 'lucide-react';
import { LegalDocumentContent, LegalModal, type LegalDocType } from './LegalDocuments';
import type {
  UserAccount,
  DeceasedRecord,
  OCRTask,
  CemeteryPlot,
  AuditLog,
  CemeteryFacility
} from './types';
import OfflineMap, { OfflineMapMarker } from './OfflineMap';
import { CustomDropdown } from './CustomDropdown';
import { PHILIPPINE_PROVINCES, getCitiesAndMunicipalities } from './data/philippineLocations';
import exifr from 'exifr';
import { broadcastActivityMutation, subscribeToActivitySync } from './utils/systemSync';
import { resolveApiUrl } from './utils/api';

type NavTab = 'dashboard' | 'ocr' | 'records' | 'map' | 'team' | 'reports' | 'settings';
type ThemePreference = 'light' | 'dark' | 'system';

const BRAND_LOGO_URL = '/app-logo.png';

function formatDistance(meters: number): string {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

function formatWalkTime(meters: number): string {
  const minutes = Math.max(1, Math.round(meters / (1.2 * 60)));
  if (minutes < 60) return `~${minutes} min${minutes === 1 ? '' : 's'} walk`;
  const hours = Math.floor(minutes / 60);
  const remMin = minutes % 60;
  return `~${hours}h ${remMin}m walk`;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const HONORIFIC_PREFIXES = [
  'Dr.', 'Prof.', 'Assoc. Prof.', 'Asst. Prof.', 'Prof. Em.', 'Prof. Dr.',
  'Dean', 'Chancellor', 'Provost', 'Rector', 'President',
  'Atty.', 'Adv.', 'Counsel', 'Counsellor',
  'Engr.', 'Ir.', 'Ing.', 'Dipl.-Ing.', 'Arch.', 'Ar.', 'Capt.', 'Chief Engr.', 'Matron',
  'Hon.', 'The Hon.', 'Rt. Hon.', 'H.E.', 'Pres.', 'VP', 'PM', 'Sen.', 'Rep.', 'Cong.',
  'Gov.', 'Vice Gov.', 'Mayor', 'Vice Mayor', 'Sec.', 'Usec.', 'Asec.', 'Dir.', 'Exec. Dir.',
  'Comm.', 'Amb.', 'Consul', 'BM', 'Councilor', 'Coun.', 'Kon.',
  'Punong Brgy.', 'Brgy. Capt.', 'Kap.', 'Kgwd.', 'SK Chair',
  'Judge', 'Justice', 'Chief Justice', 'Magistrate',
  'Rev.', 'Most Rev.', 'Right Rev.', 'Very Rev.', 'Msgr.', 'Fr.', 'Sr.', 'Br.',
  'Pastor', 'Ptr.', 'Elder', 'Deacon', 'Bishop', 'Archbishop', 'Cardinal', 'Pope',
  'Imam', 'Sheikh', 'Sheikha', 'Shaykh', 'Mufti', 'Ustadh', 'Ustadha',
  'Rabbi', 'Cantor', 'Ven.', 'Swami', 'Guru',
  'MA', 'AM', 'MS', 'MSc', 'SM', 'MAEd', 'MEd', 'MBA', 'MFA', 'MPA', 'MPH', 'MPhil', 'LLM',
  'PhD', 'EdD', 'DBA', 'JD', 'MD', 'DDS', 'DMD', 'DVM',
  'CPA', 'LPT', 'RN', 'RMT', 'RPh', 'Esq.', 'PMP'
] as const;

const HONORIFIC_PREFIX_MATCHES = [...HONORIFIC_PREFIXES].sort((a, b) => b.length - a.length);

function parseNameComponents(fullName: string) {
  if (!fullName) return { prefix: '', first_name: '', surname: '', middle_initial: '', suffix: '' };
  let cleanName = fullName.replace(/^[\+\†\✝\*\#\~\-\_\:\.\,\s"'`]+/, '').trim();
  let prefix = '';
  for (const cand of HONORIFIC_PREFIX_MATCHES) {
    const escaped = cand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`^${escaped}(?:\\s+|$)`, 'i');
    if (re.test(cleanName)) {
      prefix = cand;
      cleanName = cleanName.replace(re, '').trim();
      break;
    }
  }
  const suffixes = ['jr', 'jr.', 'sr', 'sr.', 'ii', 'iii', 'iv', 'v'];
  const tokens = cleanName.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { prefix, first_name: '', surname: '', middle_initial: '', suffix: '' };
  if (tokens.length === 1) return { prefix, first_name: tokens[0], surname: '', middle_initial: '', suffix: '' };

  let suffix = '';
  const lastToken = tokens[tokens.length - 1];
  if (suffixes.includes(lastToken.toLowerCase().replace(',', ''))) {
    suffix = tokens.pop()!;
  }

  if (tokens.length === 1) {
    return { prefix, first_name: tokens[0], surname: '', middle_initial: '', suffix };
  }

  let middle_initial = '';
  // Check if second token or penultimate token is a middle initial
  if (tokens.length >= 3) {
    if (tokens[1].length <= 2 && /^[a-zA-Z]\.?$/.test(tokens[1])) {
      middle_initial = tokens.splice(1, 1)[0].replace('.', '').toUpperCase();
    }
  }

  const first_name = tokens[0];
  const surname = tokens.slice(1).join(' ');
  return { prefix, first_name, surname, middle_initial, suffix };
}

function formatFullName(first?: string, middle?: string, surname?: string, suffix?: string, prefix?: string): string {
  let f = (first || '').trim();
  const m = (middle || '').trim();
  let s = (surname || '').trim();
  const suf = (suffix || '').trim();
  const pre = (prefix || '').trim();

  if (pre && f.toLowerCase().startsWith(pre.toLowerCase() + ' ')) {
    f = f.slice(pre.length).trim();
  } else if (pre && f.toLowerCase() === pre.toLowerCase()) {
    f = '';
  }
  if (suf && s.toLowerCase().endsWith(' ' + suf.toLowerCase())) {
    s = s.slice(0, s.length - suf.length).trim();
  }

  const parts: string[] = [];
  if (pre) parts.push(pre);
  if (f) parts.push(f);
  if (m) parts.push(m.endsWith('.') ? m : `${m}.`);
  if (s) parts.push(s);
  if (suf) parts.push(suf);
  return parts.join(' ');
}

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = 1000,
  decimals = 0,
  prefix = '',
  suffix = '',
  className = ''
}) => {
  const [displayValue, setDisplayValue] = useState<number>(0);

  useEffect(() => {
    const target = Number(value) || 0;
    if (target === 0) {
      setDisplayValue(0);
      return;
    }

    let startTime: number | null = null;
    let animationFrameId: number;

    // Smooth cubic ease-out for a snappy start and gradual landing
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easedProgress = easeOutCubic(progress);

      const current = target * easedProgress;
      setDisplayValue(current);

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        setDisplayValue(target);
      }
    };

    animationFrameId = requestAnimationFrame(step);

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [value, duration]);

  const formatted = decimals > 0
    ? displayValue.toFixed(decimals)
    : Math.round(displayValue).toLocaleString();

  return (
    <span className={className}>
      {prefix}{formatted}{suffix}
    </span>
  );
};

export default function App() {
  // Default interface theme preference persisted in localStorage
  const [themePreference, setThemePreference] = useState<ThemePreference>(() => {
    try {
      const savedTheme = localStorage.getItem('tombfinder_theme') as ThemePreference | null;
      if (savedTheme && ['light', 'dark', 'system'].includes(savedTheme)) {
        return savedTheme;
      }
    } catch {}
    return 'light';
  });
  const [darkMode, setDarkMode] = useState<boolean>(false);
  // Dashboard is always the landing page whenever the system opens
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [dashboardKey, setDashboardKey] = useState<number>(0);

  useEffect(() => {
    if (activeTab === 'dashboard') {
      setDashboardKey(k => k + 1);
    }
  }, [activeTab]);

  // Velocity Graph Rising Animation on Section Landing
  const [velocityChartProgress, setVelocityChartProgress] = useState<number>(0);
  const velocityChartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTab !== 'dashboard') {
      setVelocityChartProgress(0);
      return;
    }

    let animId: number;
    let startTime: number | null = null;
    const duration = 1250;
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const startAnim = () => {
      startTime = null;
      const step = (timestamp: number) => {
        if (!startTime) startTime = timestamp;
        const elapsed = timestamp - startTime;
        const p = Math.min(elapsed / duration, 1);
        setVelocityChartProgress(easeOutCubic(p));
        if (p < 1) {
          animId = requestAnimationFrame(step);
        } else {
          setVelocityChartProgress(1);
        }
      };
      animId = requestAnimationFrame(step);
    };

    const el = velocityChartRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      startAnim();
      return;
    }

    let hasAnimated = false;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting && !hasAnimated) {
          hasAnimated = true;
          setVelocityChartProgress(0);
          startAnim();
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (animId) cancelAnimationFrame(animId);
    };
  }, [activeTab, dashboardKey]);

  // Login Page & Notion Sidebar State (persisted in localStorage, requires valid auth token)
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tombfinder_logged_in') === 'true' && Boolean(localStorage.getItem('tf_auth_token'));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onAuthExpired = () => {
      localStorage.removeItem('tf_auth_token');
      localStorage.removeItem('tombfinder_logged_in');
      setIsLoggedIn(false);
    };
    window.addEventListener('tf:auth-expired', onAuthExpired);
    return () => window.removeEventListener('tf:auth-expired', onAuthExpired);
  }, []);
  const [loginEmail, setLoginEmail] = useState<string>(() => {
    try {
      return localStorage.getItem('tombfinder_user_email') || '';
    } catch {
      return '';
    }
  });
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [signUpFirstName, setSignUpFirstName] = useState<string>('');
  const [signUpLastName, setSignUpLastName] = useState<string>('');
  const [signUpPassword, setSignUpPassword] = useState<string>('');
  const [isSignUpMode, setIsSignUpMode] = useState<boolean>(false);
  const [loginSuccessPopup, setLoginSuccessPopup] = useState<{
    show: boolean;
    userName?: string;
  } | null>(null);
  const loginTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);
  const [logoutSuccessPopup, setLogoutSuccessPopup] = useState<boolean>(false);
  const logoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [deleteSuccessPopup, setDeleteSuccessPopup] = useState<{
    show: boolean;
    itemName?: string;
  } | null>(null);
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (loginTimerRef.current) {
        clearTimeout(loginTimerRef.current);
      }
      if (logoutTimerRef.current) {
        clearTimeout(logoutTimerRef.current);
      }
      if (deleteTimerRef.current) {
        clearTimeout(deleteTimerRef.current);
      }
    };
  }, []);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 1024;
    }
    return false;
  });

  const handleTabSelect = (tab: NavTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarCollapsed(true);
    }
  };
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false);
  const [settingsModalTab, setSettingsModalTab] = useState<'preferences' | 'account' | 'notifications' | 'workspace' | 'terms' | 'privacy'>('preferences');
  const [legalModalDoc, setLegalModalDoc] = useState<LegalDocType | null>(null);
  const [showDeceasedDirectory, setShowDeceasedDirectory] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('tf_show_deceased_dir');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [showCemeteryMap, setShowCemeteryMap] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('tf_show_cemetery_map');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('tf_show_deceased_dir', String(showDeceasedDirectory));
    } catch (e) {
      console.warn('Failed to save tf_show_deceased_dir', e);
    }
  }, [showDeceasedDirectory]);

  useEffect(() => {
    try {
      localStorage.setItem('tf_show_cemetery_map', String(showCemeteryMap));
    } catch (e) {
      console.warn('Failed to save tf_show_cemetery_map', e);
    }
  }, [showCemeteryMap]);

  useEffect(() => {
    if (!showDeceasedDirectory && activeTab === 'records') {
      setActiveTab('dashboard');
    }
  }, [showDeceasedDirectory, activeTab]);

  useEffect(() => {
    if (!showCemeteryMap && activeTab === 'map') {
      setActiveTab('dashboard');
    }
  }, [showCemeteryMap, activeTab]);

  const [notifDropdownOpen, setNotifDropdownOpen] = useState<boolean>(false);
  const notifDropdownRef = useRef<HTMLDivElement>(null);

  // Automatically close notification dropdown when clicking outside or pressing Escape
  useEffect(() => {
    if (!notifDropdownOpen) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(e.target as Node)) {
        setNotifDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifDropdownOpen]);

  // Ensure legacy persisted tabs are cleared so Dashboard is strictly the landing page every open
  useEffect(() => {
    try {
      localStorage.removeItem('tombfinder_active_tab');
    } catch {}
  }, []);

  useEffect(() => {
    try {
      if (isLoggedIn) {
        localStorage.setItem('tombfinder_logged_in', 'true');
        if (loginEmail) localStorage.setItem('tombfinder_user_email', loginEmail);
      } else {
        localStorage.removeItem('tombfinder_logged_in');
        localStorage.removeItem('tombfinder_user_email');
      }
    } catch {}
  }, [isLoggedIn, loginEmail]);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('tf_notif_enabled');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [notifyUploadOrExtractFailure, setNotifyUploadOrExtractFailure] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('tf_notif_failure');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [notifyPendingDeceasedPublish, setNotifyPendingDeceasedPublish] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('tf_notif_pending');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [notifyUserLogin, setNotifyUserLogin] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('tf_notif_login');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [notifyIncomingDatabaseData, setNotifyIncomingDatabaseData] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('tf_notif_incoming');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('tf_notif_enabled', String(notificationsEnabled));
      localStorage.setItem('tf_notif_failure', String(notifyUploadOrExtractFailure));
      localStorage.setItem('tf_notif_pending', String(notifyPendingDeceasedPublish));
      localStorage.setItem('tf_notif_login', String(notifyUserLogin));
      localStorage.setItem('tf_notif_incoming', String(notifyIncomingDatabaseData));
    } catch {}
  }, [notificationsEnabled, notifyUploadOrExtractFailure, notifyPendingDeceasedPublish, notifyUserLogin, notifyIncomingDatabaseData]);
  const [systemNotifications, setSystemNotifications] = useState<
    Array<{
      id: string;
      category:
        | 'system_change'
        | 'upload_complete'
        | 'upload_pending'
        | 'upload_failed'
        | 'create_user'
        | 'data_link'
        | 'login'
        | 'import_file'
        | 'generate_report'
        | 'user_edit'
        | 'failure'
        | 'pending_publish'
        | 'incoming_data';
      title: string;
      message: string;
      timestamp: string;
    }>
  >(() => {
    try {
      const saved = localStorage.getItem('tf_system_notifications');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Purge any mock/dummy alerts from previous sessions and rename deceased edit alerts
          return parsed
            .filter(item => item && !String(item.id).startsWith('init-'))
            .map(item => {
              if (item.title === 'User Edit Information' && item.message && item.message.startsWith('Burial record for')) {
                return { ...item, title: 'Edit Information' };
              }
              return item;
            });
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('tf_system_notifications', JSON.stringify(systemNotifications));
    } catch {}
  }, [systemNotifications]);

  // Backend state
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [avatarPresets, setAvatarPresets] = useState<Record<string, string>>({});
  const [records, setRecords] = useState<DeceasedRecord[]>([]);
  const [ocrTasks, setOcrTasks] = useState<OCRTask[]>([]);
  const [plots, setPlots] = useState<CemeteryPlot[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [toast, setToast] = useState<{ message: string; type?: 'success' | 'info' | 'error' } | null>(null);

  // Mobile upload live notification refs
  const knownTaskIdsRef = useRef<Set<number>>(new Set());
  const isInitialLoadRef = useRef<boolean>(true);

  // Soft notification sound synthesizer
  const playNotificationChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12); // A5
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {}
  };

  // Command Palette (`/` or `Cmd+K`)
  const [cmdOpen, setCmdOpen] = useState<boolean>(false);
  const [cmdQuery, setCmdQuery] = useState<string>('');
  const cmdInputRef = useRef<HTMLInputElement>(null);

  // OCR Workbench state
  const [selectedOcrId, setSelectedOcrId] = useState<number>(1);
  const [ocrQueueStatusFilter, setOcrQueueStatusFilter] = useState<string>('ALL');
  const [ocrQueueLimit, setOcrQueueLimit] = useState<number>(10);
  const [ocrQueuePage, setOcrQueuePage] = useState<number>(1);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState<boolean>(true);
  const [imageZoom, setImageZoom] = useState<number>(1);
  const [imagePan, setImagePan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingImage, setIsDraggingImage] = useState<boolean>(false);
  const imageDragStartRef = useRef<{ startX: number; startY: number; panX: number; panY: number }>({
    startX: 0,
    startY: 0,
    panX: 0,
    panY: 0
  });
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const [, setIsScanningOcr] = useState<boolean>(false);
  const [ocrForm, setOcrForm] = useState({
    full_name: '',
    prefix: '',
    first_name: '',
    surname: '',
    middle_initial: '',
    suffix: '',
    birth_date: '',
    death_date: '',
    cemetery_name: '',
    epitaph: '',
    latitude: 9.124501,
    longitude: 125.53412,
    raw_text: ''
  });
  const [ocrSaveStatus, setOcrSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const isOcrDirtyRef = useRef<boolean>(false);
  const ocrFormRef = useRef(ocrForm);
  ocrFormRef.current = ocrForm;
  const ocrAutoSaveTimerRef = useRef<any>(null);

  // Deceased Records Filter & Modals
  const [recordSearch, setRecordSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [recordModalOpen, setRecordModalOpen] = useState<boolean>(false);
  const [editingRecord, setEditingRecord] = useState<DeceasedRecord | null>(null);
  const [detailRecord, setDetailRecord] = useState<DeceasedRecord | null>(null);
  const [detailUserCoords, setDetailUserCoords] = useState<[number, number] | null>(null);
  const [detailOriginSimulated, setDetailOriginSimulated] = useState<boolean>(false);
  const [detailLocating, setDetailLocating] = useState<boolean>(false);
  const [detailSatellite, setDetailSatellite] = useState<boolean>(false);
  const [recordForm, setRecordForm] = useState({
    prefix: '',
    full_name: '',
    birth_date: '',
    death_date: '',
    cemetery_name: '',
    latitude: 9.12445,
    longitude: 125.53412,
    epitaph: '',
    status: 'Verified & Published' as DeceasedRecord['status']
  });

  // Batch CSV Import Modal
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [csvPreviewRows, setCsvPreviewRows] = useState<Array<Record<string, string>>>([]);

  // Geospatial Map State (Cabadbaran City Map & Memorial Markers)
  const [selectedMarkerId, setSelectedMarkerId] = useState<string>('');
  const mapSatellite = false;
  const [plotEditModalOpen, setPlotEditModalOpen] = useState<boolean>(false);
  const [plotForm, setPlotForm] = useState({
    status: 'Occupied' as CemeteryPlot['status'],
    occupant_name: '',
    lifespan: '',
    latitude: 9.124501,
    longitude: 125.53412
  });

  // Cemetery Creation State (starts empty; user adds cemeteries)
  const [showCreateCemeteryForm, setShowCreateCemeteryForm] = useState<boolean>(false);
  const [editingCemetery, setEditingCemetery] = useState<CemeteryFacility | null>(null);
  const [cemeteryForm, setCemeteryForm] = useState<{
    name: string;
    province: string;
    city: string;
    address: string;
    latitude: string;
    longitude: string;
  }>({
    name: '',
    province: '',
    city: '',
    address: '',
    latitude: '',
    longitude: ''
  });
  const [newCemeteryName, setNewCemeteryName] = useState<string>('');
  const [newCemeteryProvince, setNewCemeteryProvince] = useState<string>('');
  const [newCemeteryCity, setNewCemeteryCity] = useState<string>('');
  const [newCemeteryAddress, setNewCemeteryAddress] = useState<string>('');
  const [newCemeteryLat, setNewCemeteryLat] = useState<string>('');
  const [newCemeteryLng, setNewCemeteryLng] = useState<string>('');
  const [cemeteries, setCemeteries] = useState<CemeteryFacility[]>([]);
  const [selectedCemeteryId, setSelectedCemeteryId] = useState<string>('');
  const [mapFocusQuery, setMapFocusQuery] = useState<string>(
    '9.090970481146158,125.54153058220292+(Cabadbaran+City)'
  );

  // Active Navigation State (route from user's exact location to deceased person's location)
  const [activeNavigation, setActiveNavigation] = useState<{
    deceasedName: string;
    cemeteryName: string;
    origin: [number, number];
    destination: [number, number];
    distanceMeters: number;
    isSimulatedOrigin?: boolean;
  } | null>(null);

  // Team & Account Management Modals
  const [userModalOpen, setUserModalOpen] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Staff' as UserAccount['role'],
    status: 'Active' as UserAccount['status'],
    avatar_url: '',
    can_access_web: true,
    can_access_mobile: true
  });

  const [avatarModalUser, setAvatarModalUser] = useState<UserAccount | null>(null);
  const [avatarModalOrigin, setAvatarModalOrigin] = useState<'settings' | 'team' | 'cmd' | null>(null);
  const [userModalOrigin, setUserModalOrigin] = useState<'settings' | 'team' | null>(null);

  // Ensure all fields are completely blank whenever creating a new user
  useEffect(() => {
    if (userModalOpen && !editingUser) {
      setUserForm({
        name: '',
        email: '',
        password: '',
        role: 'Staff',
        status: 'Active',
        avatar_url: avatarPresets.default || '',
        can_access_web: true,
        can_access_mobile: true
      });
    }
  }, [userModalOpen, editingUser]);
  const [avatarDraftUrl, setAvatarDraftUrl] = useState<string>('');

  // Global Delete Confirmation Modal State
  const [deleteConfirmModal, setDeleteConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    itemName?: string;
    onConfirm: () => void | Promise<void>;
  }>({
    isOpen: false,
    title: 'Confirm Deletion',
    message: 'Are you sure you want to delete this item? This action cannot be undone.',
    onConfirm: () => {}
  });
  const [isDeletingItem, setIsDeletingItem] = useState(false);

  const requestDeleteConfirmation = (options: {
    title: string;
    message: string;
    itemName?: string;
    onConfirm: () => void | Promise<void>;
  }) => {
    setDeleteConfirmModal({
      isOpen: true,
      title: options.title,
      message: options.message,
      itemName: options.itemName,
      onConfirm: options.onConfirm
    });
  };

  const closeDeleteConfirmation = () => {
    if (isDeletingItem) return;
    setDeleteConfirmModal(prev => ({ ...prev, isOpen: false }));
  };

  // Reports Generator State
  const [generatedReport] = useState<any | null>(null);

  // Dashboard Overview Rules State (Global vs Local Controls, Progressive Disclosure Drawer, UX States)
  const [trendChartSeries, setTrendChartSeries] = useState<'both' | 'ingested' | 'verified'>('both');
  const [dashQueueSearch, setDashQueueSearch] = useState<string>('');
  const [dashQueueStatus, setDashQueueStatus] = useState<'ALL' | 'Pending Review' | 'Verified'>('ALL');
  const [dashQueuePage, setDashQueuePage] = useState<number>(1);
  const [drawerOcrTask, setDrawerOcrTask] = useState<OCRTask | null>(null);
  const dashSkeletonLoading = false;
  const [trendCardError, setTrendCardError] = useState<boolean>(false);
  const [dashReportPeriod, setDashReportPeriod] = useState<'day' | 'weekly' | 'monthly' | 'year'>('monthly');

  const showNotice = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
    }, 3600);
  };

  const pushSystemNotification = (
    category:
      | 'system_change'
      | 'upload_complete'
      | 'upload_pending'
      | 'upload_failed'
      | 'create_user'
      | 'data_link'
      | 'login'
      | 'import_file'
      | 'generate_report'
      | 'user_edit'
      | 'failure'
      | 'pending_publish'
      | 'incoming_data',
    title: string,
    message: string,
    toastType: 'success' | 'info' | 'error' = 'info'
  ) => {
    if (!notificationsEnabled) return;

    const newEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      category,
      title,
      message,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setSystemNotifications(prev => [newEntry, ...prev.slice(0, 49)]);
    showNotice(`${title}: ${message}`, toastType);
  };

  // Sync themePreference ('light' | 'dark' | 'system') with darkMode and <html> class
  useEffect(() => {
    try {
      localStorage.setItem('tombfinder_theme', themePreference);
    } catch {}
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const shouldBeDark =
        themePreference === 'dark' || (themePreference === 'system' && mediaQuery.matches);
      setDarkMode(shouldBeDark);
      const root = document.documentElement;
      if (shouldBeDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };
    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [themePreference]);

  // Global keyboard shortcut `/` and `Cmd+K` for Command Palette, and `Ctrl+\` to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if ((e.key === '/' && !isInput) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setCmdOpen(true);
        setTimeout(() => cmdInputRef.current?.focus(), 40);
      } else if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        setSidebarCollapsed(prev => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setSettingsModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const fetchAllData = async () => {
    try {
      const [usersRes, recRes, ocrRes, plotsRes, summaryRes] = await Promise.all([
        fetch('/api/users'),
        fetch('/api/records'),
        fetch('/api/ocr/tasks'),
        fetch('/api/plots'),
        fetch('/api/reports/summary')
      ]);

      if (usersRes.ok) {
        const uData = await usersRes.json();
        let cachedPerms: Record<string, { can_access_web?: boolean; can_access_mobile?: boolean }> = {};
        try {
          cachedPerms = JSON.parse(localStorage.getItem('tf_user_permissions') || '{}');
        } catch {}

        const rawUsers: UserAccount[] = uData.users || [];
        const mergedUsers = rawUsers.map(u => {
          const cached = cachedPerms[String(u.id)];
          const web = cached?.can_access_web !== undefined ? cached.can_access_web : u.can_access_web;
          const mobile = cached?.can_access_mobile !== undefined ? cached.can_access_mobile : u.can_access_mobile;
          return {
            ...u,
            can_access_web: parseBooleanAccess(web),
            can_access_mobile: parseBooleanAccess(mobile)
          };
        });

        setUsers(mergedUsers);
        setAvatarPresets(uData.presets || {});
      }
      if (recRes.ok) {
        setRecords(await recRes.json());
      }
      if (ocrRes.ok) {
        const tasks: OCRTask[] = await ocrRes.json();
        setOcrTasks(tasks);
        tasks.forEach(t => knownTaskIdsRef.current.add(t.id));
        if (tasks.length > 0) {
          setSelectedOcrId(prev => (prev === 1 && tasks[0].id !== 1 ? tasks[0].id : (tasks.some(t => t.id === prev) ? prev : tasks[0].id)));
        }
      }
      if (plotsRes.ok) {
        setPlots(await plotsRes.json());
      }
      if (summaryRes.ok) {
        const sData = await summaryRes.json();
        setAuditLogs(sData.audit_logs || []);
      }
    } catch (err) {
      console.error('Error loading TombFinder data:', err);
    } finally {
      setLoading(false);
      isInitialLoadRef.current = false;
    }
  };

  useEffect(() => {
    fetchAllData();

    // System-wide Real-Time Activity Synchronization (Cross-Tab, Cross-Window & Component Bus)
    const unsubscribeSync = subscribeToActivitySync((event) => {
      // Instantly refresh all data when another tab or client mutates any system activity
      fetchAllData();
    });

    // Live polling: automatically detects and syncs new mobile scans & system activities in real-time
    const interval = setInterval(async () => {
      try {
        const [ocrRes, recRes, plotsRes] = await Promise.all([
          fetch('/api/ocr/tasks'),
          fetch('/api/records'),
          fetch('/api/plots')
        ]);
        if (ocrRes.ok) {
          const tasks: OCRTask[] = await ocrRes.json();

          // Check if any incoming task was not previously recorded
          const newMobileUploads = tasks.filter(t => !knownTaskIdsRef.current.has(t.id));

          if (newMobileUploads.length > 0 && !isInitialLoadRef.current) {
            newMobileUploads.forEach(t => knownTaskIdsRef.current.add(t.id));
            const newest = newMobileUploads[0];
            setSelectedOcrId(prev => {
              // Auto-select newest ONLY if admin had no task selected (0)
              // Never switch away from the task the admin is actively reviewing or editing!
              return prev === 0 ? newest.id : prev;
            });

            // Play notification chime
            playNotificationChime();

            const displayName = newest.suggested_name || newest.filename || 'Tombstone Capture';
            const uploader = newest.captured_by || 'Field Mobile Surveyor';

            pushSystemNotification(
              'incoming_data',
              'New Mobile Upload',
              `Field device uploaded "${displayName}" by ${uploader}. Ready for review.`,
              'success'
            );

            // Native browser desktop notification (if allowed)
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              try {
                new Notification('TombFinder: New Mobile Upload', {
                  body: `Received "${displayName}" from ${uploader}.`,
                  icon: BRAND_LOGO_URL
                });
              } catch {}
            }
          } else {
            tasks.forEach(t => knownTaskIdsRef.current.add(t.id));
          }

          // Preserve any uncommitted in-memory edits for the currently active task so background polling doesn't overwrite them
          setOcrTasks(() => {
            return tasks.map(t => {
              if (t.id === selectedOcrId && isOcrDirtyRef.current) {
                return {
                  ...t,
                  suggested_name: ocrFormRef.current.full_name,
                  suggested_birth_date: ocrFormRef.current.birth_date,
                  suggested_death_date: ocrFormRef.current.death_date,
                  suggested_epitaph: ocrFormRef.current.epitaph,
                  cemetery_name: ocrFormRef.current.cemetery_name,
                  latitude: ocrFormRef.current.latitude,
                  longitude: ocrFormRef.current.longitude
                };
              }
              return t;
            });
          });
        }
        if (recRes.ok) {
          setRecords(await recRes.json());
        }
        if (plotsRes.ok) {
          setPlots(await plotsRes.json());
        }
      } catch {}
    }, 3000);

    return () => {
      clearInterval(interval);
      unsubscribeSync();
    };
  }, []);

  const currentAdmin = useMemo<UserAccount>(() => {
    return users.find(u => u.is_current_admin) || users[0] || {
      id: 0,
      name: 'Admin',
      email: loginEmail || 'admin@tombfinder.local',
      role: 'Super Admin' as const,
      status: 'Active' as const,
      avatar_url: '',
      last_active: 'Online now',
      is_current_admin: true
    };
  }, [users, loginEmail]);

  const activeOcrTask = useMemo(() => {
    return ocrTasks.find(t => t.id === selectedOcrId) || ocrTasks[0] || null;
  }, [ocrTasks, selectedOcrId]);

  const filteredOcrTasks = useMemo(() => {
    return ocrTasks.filter(item => {
      if (ocrQueueStatusFilter === 'ALL') return true;
      if (ocrQueueStatusFilter === 'VERIFIED') return item.status === 'Verified' || (item.status as string) === 'Verified & Published';
      if (ocrQueueStatusFilter === 'PENDING') return item.status === 'Pending Review' || (item.status as string) === 'Pending Verification';
      return true;
    });
  }, [ocrTasks, ocrQueueStatusFilter]);

  const totalOcrQueuePages = Math.max(1, Math.ceil(filteredOcrTasks.length / ocrQueueLimit));
  const safeOcrQueuePage = Math.min(ocrQueuePage, totalOcrQueuePages);
  const paginatedOcrTasks = useMemo(() => {
    return filteredOcrTasks.slice(
      (safeOcrQueuePage - 1) * ocrQueueLimit,
      safeOcrQueuePage * ocrQueueLimit
    );
  }, [filteredOcrTasks, safeOcrQueuePage, ocrQueueLimit]);

  // Track the ID of the task currently loaded in the form
  const lastLoadedOcrTaskIdRef = useRef<number | null>(null);

  useEffect(() => {
    // Only populate ocrForm when switching to a different task ID
    if (activeOcrTask && lastLoadedOcrTaskIdRef.current !== activeOcrTask.id) {
      lastLoadedOcrTaskIdRef.current = activeOcrTask.id;
      isOcrDirtyRef.current = false;
      const matchedCemName = cemeteries.some(c => c.name === activeOcrTask.cemetery_name)
        ? activeOcrTask.cemetery_name
        : (cemeteries[0]?.name || '');
      const nameParts = parseNameComponents(activeOcrTask.suggested_name || '');
      const newForm = {
        full_name: activeOcrTask.suggested_name || '',
        prefix: activeOcrTask.prefix || nameParts.prefix || '',
        first_name: activeOcrTask.first_name || nameParts.first_name || '',
        surname: activeOcrTask.surname || nameParts.surname || '',
        middle_initial: activeOcrTask.middle_initial || nameParts.middle_initial || '',
        suffix: activeOcrTask.suffix || nameParts.suffix || '',
        birth_date: activeOcrTask.suggested_birth_date || '',
        death_date: activeOcrTask.suggested_death_date || '',
        cemetery_name: matchedCemName,
        epitaph: activeOcrTask.suggested_epitaph || '',
        latitude: activeOcrTask.latitude || 9.124501,
        longitude: activeOcrTask.longitude || 125.53412,
        raw_text: activeOcrTask.raw_extracted_text || ''
      };
      setOcrForm(newForm);
      ocrFormRef.current = newForm;
      setOcrSaveStatus('saved');
      setImageZoom(1);
      setImagePan({ x: 0, y: 0 });
    }
  }, [activeOcrTask?.id]);

  // Zoom & Drag Panning for Field Capture Preview
  useEffect(() => {
    if (!isDraggingImage) return;

    const handleMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - imageDragStartRef.current.startX;
      const dy = e.clientY - imageDragStartRef.current.startY;
      let nextX = imageDragStartRef.current.panX + dx;
      let nextY = imageDragStartRef.current.panY + dy;

      if (imageContainerRef.current) {
        const rect = imageContainerRef.current.getBoundingClientRect();
        const maxPanX = (rect.width * (imageZoom - 1)) / 2;
        const maxPanY = (rect.height * (imageZoom - 1)) / 2;
        nextX = Math.max(-maxPanX, Math.min(maxPanX, nextX));
        nextY = Math.max(-maxPanY, Math.min(maxPanY, nextY));
      }

      setImagePan({ x: nextX, y: nextY });
    };

    const handleMouseUp = () => {
      setIsDraggingImage(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingImage, imageZoom]);

  const handleZoomIn = () => {
    setImageZoom(z => Math.min(3, Number((z + 0.25).toFixed(2))));
  };

  const handleZoomOut = () => {
    setImageZoom(z => {
      const next = Math.max(1, Number((z - 0.25).toFixed(2)));
      if (next <= 1) {
        setImagePan({ x: 0, y: 0 });
      } else if (imageContainerRef.current) {
        const rect = imageContainerRef.current.getBoundingClientRect();
        const maxPanX = (rect.width * (next - 1)) / 2;
        const maxPanY = (rect.height * (next - 1)) / 2;
        setImagePan(prev => ({
          x: Math.max(-maxPanX, Math.min(maxPanX, prev.x)),
          y: Math.max(-maxPanY, Math.min(maxPanY, prev.y))
        }));
      }
      return next;
    });
  };

  const handleResetZoom = () => {
    setImageZoom(1);
    setImagePan({ x: 0, y: 0 });
  };

  const handleImageMouseDown = (e: React.MouseEvent) => {
    if (imageZoom <= 1) return;
    e.preventDefault();
    imageDragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      panX: imagePan.x,
      panY: imagePan.y
    };
    setIsDraggingImage(true);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (imageZoom <= 1 || e.touches.length !== 1) return;
    const t = e.touches[0];
    imageDragStartRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      panX: imagePan.x,
      panY: imagePan.y
    };
    setIsDraggingImage(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDraggingImage || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - imageDragStartRef.current.startX;
    const dy = t.clientY - imageDragStartRef.current.startY;
    let nextX = imageDragStartRef.current.panX + dx;
    let nextY = imageDragStartRef.current.panY + dy;

    if (imageContainerRef.current) {
      const rect = imageContainerRef.current.getBoundingClientRect();
      const maxPanX = (rect.width * (imageZoom - 1)) / 2;
      const maxPanY = (rect.height * (imageZoom - 1)) / 2;
      nextX = Math.max(-maxPanX, Math.min(maxPanX, nextX));
      nextY = Math.max(-maxPanY, Math.min(maxPanY, nextY));
    }

    setImagePan({ x: nextX, y: nextY });
  };

  const handleTouchEnd = () => {
    setIsDraggingImage(false);
  };

  const updateOcrField = (field: keyof typeof ocrForm, value: any) => {
    isOcrDirtyRef.current = true;
    const updated = { ...ocrFormRef.current, [field]: value };
    if (field === 'prefix' || field === 'first_name' || field === 'surname' || field === 'middle_initial' || field === 'suffix') {
      const derived = formatFullName(
        field === 'first_name' ? value : updated.first_name,
        field === 'middle_initial' ? value : updated.middle_initial,
        field === 'surname' ? value : updated.surname,
        field === 'suffix' ? value : updated.suffix,
        field === 'prefix' ? value : updated.prefix
      );
      if (derived) {
        updated.full_name = derived;
      }
    }
    setOcrForm(updated);
    ocrFormRef.current = updated;

    if (activeOcrTask) {
      setOcrTasks(prev =>
        prev.map(t =>
          t.id === activeOcrTask.id
            ? {
                ...t,
                suggested_name: updated.full_name,
                prefix: updated.prefix,
                first_name: updated.first_name,
                surname: updated.surname,
                middle_initial: updated.middle_initial,
                suffix: updated.suffix,
                suggested_birth_date: updated.birth_date,
                suggested_death_date: updated.death_date,
                suggested_epitaph: updated.epitaph,
                cemetery_name: updated.cemetery_name,
                latitude: updated.latitude,
                longitude: updated.longitude,
                raw_extracted_text: updated.raw_text
              }
            : t
        )
      );

      if (ocrAutoSaveTimerRef.current) clearTimeout(ocrAutoSaveTimerRef.current);
      setOcrSaveStatus('saving');
      ocrAutoSaveTimerRef.current = setTimeout(async () => {
        try {
          await fetch(`/api/ocr/tasks/${activeOcrTask.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              suggested_name: updated.full_name,
              prefix: updated.prefix,
              first_name: updated.first_name,
              surname: updated.surname,
              middle_initial: updated.middle_initial,
              suffix: updated.suffix,
              suggested_birth_date: updated.birth_date,
              suggested_death_date: updated.death_date,
              cemetery_name: updated.cemetery_name,
              suggested_epitaph: updated.epitaph,
              latitude: updated.latitude,
              longitude: updated.longitude,
              raw_extracted_text: updated.raw_text,
              quiet: true
            })
          });
          setOcrSaveStatus('saved');
        } catch {
          setOcrSaveStatus('saved');
        }
      }, 500);
    }
  };

  const handleSaveOcrPending = async () => {
    if (!activeOcrTask) return;
    try {
      setOcrSaveStatus('saving');
      const res = await fetch(`/api/ocr/tasks/${activeOcrTask.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          suggested_name: ocrForm.full_name,
          prefix: ocrForm.prefix,
          first_name: ocrForm.first_name,
          surname: ocrForm.surname,
          middle_initial: ocrForm.middle_initial,
          suffix: ocrForm.suffix,
          suggested_birth_date: ocrForm.birth_date,
          suggested_death_date: ocrForm.death_date,
          cemetery_name: ocrForm.cemetery_name,
          suggested_epitaph: ocrForm.epitaph,
          latitude: ocrForm.latitude,
          longitude: ocrForm.longitude,
          raw_extracted_text: ocrForm.raw_text,
          status: 'Pending Review',
          save_to_pending: true
        })
      });
      if (res.ok) {
        isOcrDirtyRef.current = false;
        setOcrSaveStatus('saved');
        setOcrTasks(prev =>
          prev.map(t =>
            t.id === activeOcrTask.id
              ? {
                  ...t,
                  suggested_name: ocrForm.full_name,
                  first_name: ocrForm.first_name,
                  surname: ocrForm.surname,
                  middle_initial: ocrForm.middle_initial,
                  suffix: ocrForm.suffix,
                  suggested_birth_date: ocrForm.birth_date,
                  suggested_death_date: ocrForm.death_date,
                  cemetery_name: ocrForm.cemetery_name,
                  suggested_epitaph: ocrForm.epitaph,
                  latitude: ocrForm.latitude,
                  longitude: ocrForm.longitude,
                  raw_extracted_text: ocrForm.raw_text,
                  status: 'Pending Review'
                }
              : t
          )
        );
        await fetchAllData();
        broadcastActivityMutation('OCR_MUTATED', 'update', activeOcrTask.id, 'Saved pending record');
        showNotice(`Saved pending record for "${ocrForm.full_name || 'Pending'}" to database.`, 'success');
      } else {
        showNotice('Failed to save pending details.', 'error');
      }
    } catch {
      showNotice('Network error while saving pending details.', 'error');
    }
  };

  const handleDeleteOcrTask = (taskId: number, name: string) => {
    requestDeleteConfirmation({
      title: 'Delete OCR Capture',
      message: 'Permanently remove this image capture from server storage? The image file will be deleted and all subsequent image sequences will automatically re-index without gaps (e.g. img_002 will occupy img_001).',
      itemName: `Capture #${taskId} ("${name}")`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/ocr/tasks/${taskId}`, { method: 'DELETE' });
          if (res.ok) {
            await fetchAllData();
            broadcastActivityMutation('OCR_MUTATED', 'delete', taskId, 'Permanently deleted OCR capture');
            showNotice(`Permanently deleted capture #${taskId}. Image sequence automatically re-indexed.`, 'info');
          } else {
            const err = await res.json().catch(() => ({}));
            showNotice(err.error || 'Failed to delete OCR capture.', 'error');
          }
        } catch {
          showNotice('Network error while deleting OCR capture.', 'error');
        }
      }
    });
  };

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const q = recordSearch.toLowerCase().trim();
      const matchesQuery =
        !q ||
        r.full_name.toLowerCase().includes(q) ||
        r.cemetery_name.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'VERIFIED' && r.status === 'Verified & Published') ||
        (statusFilter === 'PENDING' && (r.status === 'Pending Verification' || (r.status as string) === 'Pending Review'));
      return matchesQuery && matchesStatus;
    });
  }, [records, recordSearch, statusFilter]);

  const selectedPlotObj = useMemo(() => {
    return plots.find(p => String(p.id) === selectedMarkerId) || plots[0] || null;
  }, [plots, selectedMarkerId]);

  // ==================== OFFLINE MAP DATA (Leaflet + cached OSM tiles) ====================
  const plotMapMarkers = useMemo<OfflineMapMarker[]>(() => {
    const statusColor: Record<string, string> = {
      Occupied: '#ea4335',
      'Recently Buried': '#f59e0b',
      Reserved: '#8b5cf6',
      Available: '#10b981'
    };
    return [
      ...plots.map((p, idx) => ({
        id: String(p.id || idx + 1),
        lat: p.latitude,
        lng: p.longitude,
        label: p.occupant_name || 'Memorial Marker',
        detail: [p.status, p.occupant_name].filter(Boolean).join(' · '),
        color: statusColor[p.status] || '#ea4335'
      })),
      ...cemeteries.map(c => ({
        id: `cem:${c.id}`,
        lat: c.latitude,
        lng: c.longitude,
        label: c.name,
        detail: `${records.filter(r => r.cemetery_name === c.name).length} records mapped`,
        color: '#0ea5e9'
      }))
    ];
  }, [plots, cemeteries, records]);

  const mapFocusCenter = useMemo<[number, number]>(() => {
    const m = mapFocusQuery.match(/^\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    return m ? [Number(m[1]), Number(m[2])] : [9.090970481146158, 125.54153058220292];
  }, [mapFocusQuery]);

  const handleMapMarkerClick = (id: string) => {
    if (id.startsWith('cem:')) {
      setSelectedCemeteryId(id.slice(4));
      return;
    }
    const plot = plots.find(p => String(p.id) === id);
    if (plot) {
      setSelectedMarkerId(String(plot.id));
    }
  };

  // ==================== PERSIST CEMETERIES TO THE LOCAL SQLITE DATABASE ====================
  const cemeteriesLoadedRef = useRef(false);
  useEffect(() => {
    fetch('/api/cemeteries')
      .then(r => {
        if (!r.ok) throw new Error('Failed to load cemeteries');
        return r.json();
      })
      .then((list: CemeteryFacility[]) => {
        if (Array.isArray(list)) setCemeteries(list);
        // Only start saving after the saved list was loaded, so we never overwrite it with an empty list
        cemeteriesLoadedRef.current = true;
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!cemeteriesLoadedRef.current) return;
    const t = setTimeout(() => {
      fetch('/api/cemeteries', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cemeteries })
      }).then(() => {
        broadcastActivityMutation('CEMETERY_MUTATED', 'update', undefined, 'Cemeteries updated');
      }).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [cemeteries]);

  // ==================== HANDLERS: PADDLE-OCR ====================
  const handleUploadTombstoneFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onerror = () => {
      pushSystemNotification(
        'upload_failed',
        'Upload Failed',
        `Failed to read or upload photo "${file.name}".`,
        'error'
      );
    };
    reader.onload = async evt => {
      const dataUrl = evt.target?.result as string;
      if (!dataUrl) {
        pushSystemNotification(
          'upload_failed',
          'Upload Failed',
          `Empty image payload for "${file.name}".`,
          'error'
        );
        return;
      }
      setIsScanningOcr(true);
      setActiveTab('ocr');
      pushSystemNotification(
        'upload_pending',
        'Upload Pending',
        `Photo "${file.name}" uploaded and processing PaddleOCR extraction.`,
        'info'
      );
      try {
        // Try extracting accurate GPS coordinates from photo's EXIF metadata
        let detectedLat = 9.124501;
        let detectedLng = 125.53412;
        try {
          const exifGps = await exifr.gps(file);
          if (exifGps && Number.isFinite(exifGps.latitude) && Number.isFinite(exifGps.longitude)) {
            detectedLat = Number(exifGps.latitude.toFixed(6));
            detectedLng = Number(exifGps.longitude.toFixed(6));
            showNotice(`Extracted real hardware GPS from photo: ${detectedLat}° N, ${detectedLng}° E`, 'success');
          }
        } catch {
          // EXIF reading skipped if absent
        }

        const res = await fetch('/api/ocr/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            image_data_url: dataUrl,
            latitude: detectedLat,
            longitude: detectedLng
          })
        });
        if (!res.ok) {
          pushSystemNotification(
            'upload_failed',
            'Upload Failed',
            `System failed to upload photo or extract data from "${file.name}".`,
            'error'
          );
          return;
        }
        const payload: any = await res.json();
        if (payload?.duplicate && payload?.existing_task) {
          await fetchAllData();
          setSelectedOcrId(payload.existing_task.id);
          showNotice(payload.message || 'This tombstone image is already uploaded.', 'info');
          return;
        }
        const newTask: OCRTask = payload;
        await fetchAllData();
        broadcastActivityMutation('OCR_MUTATED', 'create', newTask.id, 'Uploaded new OCR scan');
        setSelectedOcrId(newTask.id);
        if (!newTask.suggested_name || !newTask.raw_extracted_text) {
          pushSystemNotification(
            'upload_failed',
            'Upload Failed',
            `Failed to extract inscription data from "${file.name}".`,
            'error'
          );
        } else {
          pushSystemNotification(
            'upload_complete',
            'Upload Complete',
            `PaddleOCR completed for "${newTask.suggested_name || file.name}" with ${Math.round(newTask.confidence_score || 95)}% confidence.`,
            'success'
          );
        }
      } catch (err) {
        pushSystemNotification(
          'upload_failed',
          'Upload Failed',
          `Failed to upload photo "${file.name}" or run OCR extraction.`,
          'error'
        );
      } finally {
        setIsScanningOcr(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleVerifyAndSaveOcr = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!activeOcrTask) return;

    const derivedName = formatFullName(ocrForm.first_name, ocrForm.middle_initial, ocrForm.surname, ocrForm.suffix, ocrForm.prefix) || ocrForm.full_name.trim();
    if (!derivedName && !ocrForm.first_name.trim() && !ocrForm.surname.trim()) {
      showNotice('Please enter the deceased person\'s First Name or Surname before publishing.', 'error');
      return;
    }
    const finalName = derivedName || ocrForm.first_name.trim() || ocrForm.surname.trim();

    const res = await fetch('/api/ocr/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ocr_task_id: activeOcrTask.id,
        full_name: finalName,
        prefix: ocrForm.prefix.trim(),
        first_name: ocrForm.first_name.trim(),
        surname: ocrForm.surname.trim(),
        middle_initial: ocrForm.middle_initial.trim(),
        suffix: ocrForm.suffix.trim(),
        birth_date: ocrForm.birth_date,
        death_date: ocrForm.death_date,
        cemetery_name: ocrForm.cemetery_name || (cemeteries[0]?.name || 'Cabadbaran Memorial Garden'),
        epitaph: ocrForm.epitaph.trim(),
        latitude: ocrForm.latitude,
        longitude: ocrForm.longitude
      })
    });
    if (res.ok) {
      isOcrDirtyRef.current = false;
      setOcrSaveStatus('saved');
      await fetchAllData();
      broadcastActivityMutation('OCR_MUTATED', 'verify', activeOcrTask.id, `Verified and linked record for "${finalName}"`);
      pushSystemNotification(
        'data_link',
        'Data Links',
        `Linked OCR capture #${activeOcrTask.id} for "${finalName}".`,
        'success'
      );
      showNotice(`Verified & published "${finalName}" to Master Database.`, 'success');
    } else {
      const err = await res.json().catch(() => ({}));
      showNotice(err.error || 'Failed to verify and publish record.', 'error');
    }
  };

  // ==================== HANDLERS: DECEASED RECORDS & CSV ====================
  const resolveCurrentLocationForRecord = (rec: DeceasedRecord) => {
    const matchedCem = cemeteries.find(
      c => c.name.toLowerCase() === (rec.cemetery_name || '').toLowerCase()
    ) || cemeteries[0];
    const fallbackOrigin: [number, number] = matchedCem
      ? [matchedCem.latitude, matchedCem.longitude]
      : [9.09097, 125.54153];

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setDetailLocating(true);
      navigator.geolocation.getCurrentPosition(
        pos => {
          setDetailUserCoords([pos.coords.latitude, pos.coords.longitude]);
          setDetailOriginSimulated(false);
          setDetailLocating(false);
        },
        () => {
          setDetailUserCoords(fallbackOrigin);
          setDetailOriginSimulated(true);
          setDetailLocating(false);
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
      );
    } else {
      setDetailUserCoords(fallbackOrigin);
      setDetailOriginSimulated(true);
    }
  };

  const openDeceasedDetailModal = (rec: DeceasedRecord) => {
    setDetailUserCoords(null);
    setDetailRecord(rec);
    resolveCurrentLocationForRecord(rec);
  };

  const openEditRecordModal = (rec: DeceasedRecord) => {
    const parsed = parseNameComponents(rec.full_name || '');
    setEditingRecord(rec);
    setRecordForm({
      prefix: rec.prefix || parsed.prefix || '',
      full_name: rec.full_name,
      birth_date: rec.birth_date,
      death_date: rec.death_date,
      cemetery_name: rec.cemetery_name,
      latitude: rec.latitude,
      longitude: rec.longitude,
      epitaph: rec.epitaph,
      status: rec.status
    });
    setRecordModalOpen(true);
  };

  const handleSaveRecord = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    const url = editingRecord ? `/api/records/${editingRecord.id}` : '/api/records';
    const method = editingRecord ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(recordForm)
    });
    if (res.ok) {
      await fetchAllData();
      broadcastActivityMutation('RECORD_MUTATED', editingRecord ? 'update' : 'create', recordForm.full_name, `Burial record for "${recordForm.full_name}" saved`);
      setRecordModalOpen(false);
      if (editingRecord) {
        pushSystemNotification(
          'user_edit',
          'Edit Information',
          `Burial record for "${recordForm.full_name}" was edited and updated.`,
          'info'
        );
      } else {
        pushSystemNotification(
          'system_change',
          'Changes in System',
          `New deceased record "${recordForm.full_name}" added to registry.`,
          'success'
        );
      }
    }
  };

  const handleDeleteRecord = (id: number, name: string) => {
    requestDeleteConfirmation({
      title: 'Delete Deceased Record',
      message: 'Are you sure you want to permanently delete this deceased person from the cemetery registry? This action cannot be undone.',
      itemName: name,
      onConfirm: async () => {
        const res = await fetch(`/api/records/${id}`, { method: 'DELETE' });
        if (res.ok) {
          await fetchAllData();
          broadcastActivityMutation('RECORD_MUTATED', 'delete', id, `Removed record "${name}" from registry`);
          pushSystemNotification(
            'system_change',
            'Changes in System',
            `Removed record "${name}" from cemetery registry.`,
            'info'
          );
          showNotice(`Removed record "${name}" from registry.`, 'info');
        } else {
          showNotice('Failed to delete record.', 'error');
        }
      }
    });
  };

  const handleCsvFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = evt => {
      const text = String(evt.target?.result || '');
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      if (lines.length < 2) return;
      const headers = lines[0].split(',').map(h => h.trim());
      const rows = lines.slice(1).map(line => {
        const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = cols[i] || '';
        });
        return obj;
      });
      setCsvPreviewRows(rows);
    };
    reader.readAsText(file);
  };

  const loadSampleCsvBatch = () => {
    setCsvPreviewRows([
      {
        full_name: 'Gabriela Silang',
        birth_date: '1942-03-19',
        death_date: '2019-10-24',
        cemetery_name: 'Cabadbaran Memorial Garden',
        epitaph: 'Brave heart and loving grandmother.'
      },
      {
        full_name: 'Apolinario Mabini',
        birth_date: '1939-07-23',
        death_date: '2017-05-13',
        cemetery_name: 'Cabadbaran Memorial Garden',
        epitaph: 'Wisdom and service remembered.'
      },
      {
        full_name: 'Melchora Aquino',
        birth_date: '1934-01-06',
        death_date: '2020-02-19',
        cemetery_name: 'Cabadbaran Memorial Garden',
        epitaph: 'Mother of compassion and grace.'
      }
    ]);
  };

  const handleCommitCsvImport = async () => {
    const rowsToImport = csvPreviewRows.length > 0 ? csvPreviewRows : [
      {
        full_name: 'Gabriela Silang',
        birth_date: '1942-03-19',
        death_date: '2019-10-24',
        cemetery_name: 'Cabadbaran Memorial Garden',
        epitaph: 'Brave heart and loving grandmother.'
      },
      {
        full_name: 'Apolinario Mabini',
        birth_date: '1939-07-23',
        death_date: '2017-05-13',
        cemetery_name: 'Cabadbaran Memorial Garden',
        epitaph: 'Wisdom and service remembered.'
      }
    ];
    const res = await fetch('/api/records/import-csv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: rowsToImport })
    });
    if (res.ok) {
      const data = await res.json();
      await fetchAllData();
      broadcastActivityMutation('RECORD_MUTATED', 'import', undefined, `Imported ${data.imported} records via CSV`);
      setImportModalOpen(false);
      setCsvPreviewRows([]);
      pushSystemNotification(
        'import_file',
        'Import CSV/XML File',
        `Batch file imported to registry: ${data.imported} records added (${data.duplicates_skipped} duplicates skipped).`,
        'success'
      );
    }
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Full Name', 'Birth Date', 'Death Date', 'Cemetery', 'Latitude', 'Longitude', 'Status'];
    const csvLines = [
      headers.join(','),
      ...records.map(r =>
        [
          r.id,
          `"${r.full_name}"`,
          r.birth_date,
          r.death_date,
          `"${r.cemetery_name}"`,
          r.latitude,
          r.longitude,
          `"${r.status}"`
        ].join(',')
      )
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TombFinder_Deceased_Registry_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushSystemNotification(
      'generate_report',
      'Generate Reports',
      `Exported ${records.length} burial records to CSV spreadsheet report.`,
      'info'
    );
    showNotice('Downloaded TombFinder Master Registry CSV.');
  };

  const handleExportReportLogs = async () => {
    try {
      let logsToExport = auditLogs;
      try {
        const res = await fetch('/api/system/summary');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.audit_logs) && data.audit_logs.length > 0) {
            logsToExport = data.audit_logs;
            setAuditLogs(data.audit_logs);
          }
        }
      } catch (e) {
        console.warn('Fallback to in-memory audit logs for export:', e);
      }

      if (!logsToExport || logsToExport.length === 0) {
        showNotice('No activity report logs available to download yet.', 'info');
        return;
      }

      const headers = ['Log ID', 'Timestamp', 'Actor / User', 'Category', 'Action Performed', 'Activity Details'];
      const csvLines = [
        headers.join(','),
        ...logsToExport.map(log =>
          [
            log.id,
            `"${(log.timestamp || '').replace(/"/g, '""')}"`,
            `"${(log.actor || 'System').replace(/"/g, '""')}"`,
            `"${(log.category || 'General').replace(/"/g, '""')}"`,
            `"${(log.action || '').replace(/"/g, '""')}"`,
            `"${(log.details || '').replace(/"/g, '""')}"`
          ].join(',')
        )
      ];

      const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TombFinder_Activity_Report_Logs_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      pushSystemNotification(
        'generate_report',
        'Generate Reports',
        `Downloaded ${logsToExport.length} system activity report logs to CSV spreadsheet.`,
        'info'
      );
      showNotice(`Downloaded ${logsToExport.length} activity report logs successfully.`, 'success');
    } catch (err) {
      console.error('Failed to export activity logs:', err);
      showNotice('Failed to download activity report logs.', 'error');
    }
  };

  // Helper to reliably parse boolean access flags regardless of 0/1/boolean/string
  const parseBooleanAccess = (val: unknown): boolean => {
    if (val === false || val === 0 || val === '0' || val === 'false') return false;
    return true;
  };

  // ==================== HANDLERS: TEAM & ADMIN ACCOUNTS ====================
  const openCreateUserModal = () => {
    if (currentAdmin.role !== 'Super Admin') {
      showNotice('Access Denied: Only a Super Admin is allowed to create a new user.', 'error');
      return;
    }
    setEditingUser(null);
    setUserForm({
      name: '',
      email: '',
      password: '',
      role: 'Staff',
      status: 'Active',
      avatar_url: avatarPresets.default || '',
      can_access_web: true,
      can_access_mobile: true
    });
    setUserModalOpen(true);
  };

  const openEditUserModal = (user: UserAccount, origin: 'settings' | 'team' = 'team') => {
    let cachedPerms: Record<string, { can_access_web?: boolean; can_access_mobile?: boolean }> = {};
    try {
      cachedPerms = JSON.parse(localStorage.getItem('tf_user_permissions') || '{}');
    } catch {}
    const cached = cachedPerms[String(user.id)];
    const webVal = cached?.can_access_web !== undefined ? cached.can_access_web : user.can_access_web;
    const mobileVal = cached?.can_access_mobile !== undefined ? cached.can_access_mobile : user.can_access_mobile;

    setEditingUser(user);
    setUserForm({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      status: user.status,
      avatar_url: user.avatar_url,
      can_access_web: parseBooleanAccess(webVal),
      can_access_mobile: parseBooleanAccess(mobileVal)
    });
    setUserModalOrigin(origin);
    setUserModalOpen(true);
  };

  const closeUserModal = () => {
    const origin = userModalOrigin;
    setUserModalOpen(false);
    setEditingUser(null);
    setUserModalOrigin(null);
    if (origin === 'settings') {
      setSettingsModalTab('account');
      setSettingsModalOpen(true);
    }
  };

  const isPasswordComplexEnough = (pwd: string) =>
    pwd.length >= 8 && /[A-Z]/.test(pwd) && /[0-9]/.test(pwd) && /[^A-Za-z0-9]/.test(pwd);

  const handleSaveUser = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!editingUser && currentAdmin.role !== 'Super Admin') {
      showNotice('Access Denied: Only a Super Admin is allowed to create a new user.', 'error');
      return;
    }
    if ((!editingUser || userForm.password.trim() !== '') && !isPasswordComplexEnough(userForm.password)) {
      showNotice(
        'Password must be at least 8 characters and contain at least 1 capital letter, 1 number, and 1 special character.',
        'error'
      );
      return;
    }
    const canWeb = parseBooleanAccess(userForm.can_access_web);
    const canMobile = parseBooleanAccess(userForm.can_access_mobile);
    const payload = {
      ...userForm,
      can_access_web: canWeb,
      can_access_mobile: canMobile,
      requester_email: currentAdmin.email
    };

    // Cache permissions immediately in localStorage
    try {
      const cached = JSON.parse(localStorage.getItem('tf_user_permissions') || '{}');
      if (editingUser) {
        cached[String(editingUser.id)] = { can_access_web: canWeb, can_access_mobile: canMobile };
        localStorage.setItem('tf_user_permissions', JSON.stringify(cached));
      }
    } catch {}

    // Optimistically update React state immediately
    if (editingUser) {
      setUsers(prev =>
        prev.map(u => (u.id === editingUser.id ? { ...u, ...payload, can_access_web: canWeb, can_access_mobile: canMobile } : u))
      );
    }

    const url = editingUser ? `/api/users/${editingUser.id}` : '/api/users';
    const method = editingUser ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-admin-email': currentAdmin.email
      },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      await fetchAllData();
      const origin = userModalOrigin;
      setUserModalOpen(false);
      setEditingUser(null);
      setUserModalOrigin(null);
      if (origin === 'settings') {
        setSettingsModalTab('account');
        setSettingsModalOpen(true);
      }
      if (editingUser) {
        pushSystemNotification(
          'user_edit',
          'User Edit Information',
          `User account "${userForm.name}" details were edited and updated.`,
          'info'
        );
      } else {
        pushSystemNotification(
          'create_user',
          'Create New User',
          `Created new ${userForm.role} account for "${userForm.name}" (${userForm.email}).`,
          'success'
        );
      }
      showNotice(editingUser ? `Updated account for ${userForm.name}.` : `Created new ${userForm.role} account for ${userForm.name}.`);
    } else {
      const err = await res.json();
      showNotice(err.error || 'Could not save user account.', 'error');
    }
  };

  const handleDeleteUser = (user: UserAccount) => {
    if (currentAdmin.role !== 'Super Admin') {
      showNotice('Access Denied: Only a Super Admin is authorized to delete accounts.', 'error');
      return;
    }
    if (user.role === 'Super Admin') {
      showNotice('Super Admin accounts cannot be deleted. Only Staff accounts can be deleted.', 'error');
      return;
    }
    requestDeleteConfirmation({
      title: 'Delete Staff Account',
      message: 'Are you sure you want to permanently delete this staff account? Web and mobile permissions will be immediately revoked.',
      itemName: `${user.name} (${user.email})`,
      onConfirm: async () => {
        const res = await fetch(`/api/users/${user.id}`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-email': currentAdmin.email
          }
        });
        if (res.ok) {
          await fetchAllData();
          broadcastActivityMutation('USER_MUTATED', 'delete', user.id, `Deleted staff account "${user.name}"`);
          pushSystemNotification(
            'system_change',
            'Changes in System',
            `Deleted staff account "${user.name}".`,
            'info'
          );
          showNotice(`Deleted staff account "${user.name}".`, 'info');
        } else {
          const data = await res.json().catch(() => null);
          showNotice(data?.error || 'Failed to delete staff account.', 'error');
        }
      }
    });
  };

  const handleDeleteCemetery = (cem: CemeteryFacility) => {
    requestDeleteConfirmation({
      title: 'Delete Cemetery Facility',
      message: 'Are you sure you want to permanently delete this cemetery facility and unlink its associated sector plots?',
      itemName: cem.name,
      onConfirm: () => {
        setCemeteries(prev => {
          const remaining = prev.filter(item => item.id !== cem.id);
          if (selectedCemeteryId === cem.id) {
            setSelectedCemeteryId(remaining[0]?.id || '');
          }
          return remaining;
        });
        showNotice(`Deleted cemetery "${cem.name}".`, 'info');
      }
    });
  };

  const openEditCemeteryModal = (cem: CemeteryFacility) => {
    setEditingCemetery(cem);
    const parts = (cem.address || '').split(',').map(s => s.trim());
    let detectedProv = '';
    let detectedCity = '';
    if (parts.length >= 2) {
      detectedCity = parts[0];
      detectedProv = parts.slice(1).join(', ').trim();
    } else if (parts.length === 1) {
      if (PHILIPPINE_PROVINCES.includes(parts[0])) {
        detectedProv = parts[0];
      } else {
        detectedCity = parts[0];
      }
    }
    setCemeteryForm({
      name: cem.name,
      province: detectedProv,
      city: detectedCity,
      address: cem.address,
      latitude: String(cem.latitude),
      longitude: String(cem.longitude)
    });
  };

  const handleSaveCemeteryEdit = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!editingCemetery) return;
    const trimmedName = cemeteryForm.name.trim();
    if (!trimmedName) return;

    const lat = parseFloat(cemeteryForm.latitude);
    const lng = parseFloat(cemeteryForm.longitude);
    const validLat = Number.isFinite(lat) ? Number(lat.toFixed(6)) : editingCemetery.latitude;
    const validLng = Number.isFinite(lng) ? Number(lng.toFixed(6)) : editingCemetery.longitude;

    const fullAddress = cemeteryForm.city && cemeteryForm.province
      ? `${cemeteryForm.city}, ${cemeteryForm.province}`
      : (cemeteryForm.city || cemeteryForm.province || cemeteryForm.address || '').trim();

    const updated: CemeteryFacility = {
      ...editingCemetery,
      name: trimmedName,
      address: fullAddress,
      latitude: validLat,
      longitude: validLng
    };

    const oldName = editingCemetery.name;
    setCemeteries(prev => prev.map(c => c.id === editingCemetery.id ? updated : c));

    if (oldName !== trimmedName) {
      setRecords(prev => prev.map(r => r.cemetery_name === oldName ? { ...r, cemetery_name: trimmedName } : r));
      setOcrTasks(prev => prev.map(t => t.cemetery_name === oldName ? { ...t, cemetery_name: trimmedName } : t));
    }

    showNotice(`Updated cemetery "${updated.name}".`, 'success');
    setEditingCemetery(null);
  };

  const handleCreateCemetery = (e: React.SyntheticEvent) => {
    e.preventDefault();
    const trimmed = newCemeteryName.trim();
    if (!trimmed) return;
    const parsedLat = parseFloat(newCemeteryLat);
    const parsedLng = parseFloat(newCemeteryLng);
    const lat = Number.isFinite(parsedLat) ? Number(parsedLat.toFixed(6)) : 0;
    const lng = Number.isFinite(parsedLng) ? Number(parsedLng.toFixed(6)) : 0;
    const newId = `cem-${Date.now()}`;
    const fullAddress = newCemeteryCity && newCemeteryProvince
      ? `${newCemeteryCity}, ${newCemeteryProvince}`
      : (newCemeteryCity || newCemeteryProvince || newCemeteryAddress || '').trim();
    const created: CemeteryFacility = {
      id: newId,
      name: trimmed,
      address: fullAddress,
      latitude: lat,
      longitude: lng
    };
    setCemeteries(prev => [created, ...prev]);
    setSelectedCemeteryId(newId);
    if (lat !== 0 || lng !== 0) {
      setMapFocusQuery(
        `${created.latitude},${created.longitude}+(${encodeURIComponent(created.name)})`
      );
    }
    // Set ALL form fields into empty
    setNewCemeteryName('');
    setNewCemeteryProvince('');
    setNewCemeteryCity('');
    setNewCemeteryAddress('');
    setNewCemeteryLat('');
    setNewCemeteryLng('');
    setShowCreateCemeteryForm(false);
    showNotice(`Created cemetery "${created.name}".`, 'success');
  };

  const openAvatarChanger = (user: UserAccount, origin: 'settings' | 'team' | 'cmd' = 'team') => {
    setAvatarModalUser(user);
    setAvatarDraftUrl(user.avatar_url);
    setAvatarModalOrigin(origin);
  };

  const closeAvatarChanger = () => {
    const origin = avatarModalOrigin;
    setAvatarModalUser(null);
    setAvatarModalOrigin(null);
    if (origin === 'settings') {
      setSettingsModalTab('account');
      setSettingsModalOpen(true);
    }
  };

  const handleAvatarFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = evt => {
      if (evt.target?.result) {
        setAvatarDraftUrl(evt.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAvatar = async () => {
    if (!avatarModalUser || !avatarDraftUrl) return;
    const res = await fetch(`/api/users/${avatarModalUser.id}/avatar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ avatar_url: avatarDraftUrl })
    });
    if (res.ok) {
      await fetchAllData();
      pushSystemNotification(
        'user_edit',
        'User Edit Information',
        `Updated profile picture for ${avatarModalUser.name}.`,
        'info'
      );
      const origin = avatarModalOrigin;
      setAvatarModalUser(null);
      setAvatarModalOrigin(null);
      if (origin === 'settings') {
        setSettingsModalTab('account');
        setSettingsModalOpen(true);
      }
      showNotice(`Updated profile picture for ${avatarModalUser.name}.`);
    }
  };

  // ==================== HANDLERS: GEOSPATIAL PLOT UPDATE ====================
  const handleSavePlotCalibration = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!selectedPlotObj) return;
    const res = await fetch(`/api/plots/${selectedPlotObj.id || 1}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(plotForm)
    });
    if (res.ok) {
      await fetchAllData();
      broadcastActivityMutation('PLOT_MUTATED', 'update', selectedPlotObj.id, `Updated marker coordinates & status for plot ${selectedPlotObj.id}`);
      setPlotEditModalOpen(false);
      pushSystemNotification(
        'data_link',
        'Data Links',
        `Linked marker coordinates with ${plotForm.occupant_name || 'occupant'}.`,
        'success'
      );
      showNotice(`Updated marker coordinates & status.`);
    }
  };

  // ==================== HANDLERS: REPORTS & VS CODE DOWNLOAD ====================
  const handleDownloadReportHtml = () => {
    if (!generatedReport) return;
    const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${generatedReport.title}</title>
  <style>
    body { font-family: 'Geist', -apple-system, sans-serif; color: #1e293b; padding: 40px; max-width: 1000px; margin: 0 auto; }
    h1 { margin-bottom: 4px; color: #0f172a; }
    .meta { color: #64748b; font-size: 13px; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 28px; }
    .stat { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; background: #f8fafc; }
    .stat-label { font-size: 12px; color: #64748b; }
    .stat-val { font-size: 22px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 16px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 10px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; color: #334155; }
  </style>
</head>
<body>
  <h1>${generatedReport.title}</h1>
  <div class="meta">Generated by ${generatedReport.generated_by} · ${generatedReport.generated_at} · ${generatedReport.cemetery}</div>
  <div class="grid">
    <div class="stat"><div class="stat-label">Total Deceased Records</div><div class="stat-val">${generatedReport.metrics.total_records}</div></div>
    <div class="stat"><div class="stat-label">PaddleOCR Extractions</div><div class="stat-val">${generatedReport.metrics.ocr_tasks_processed}</div></div>
    <div class="stat"><div class="stat-label">Mean OCR Confidence</div><div class="stat-val">${generatedReport.metrics.avg_confidence}%</div></div>
    <div class="stat"><div class="stat-label">Total Records</div><div class="stat-val">${generatedReport.metrics.occupied_plots}</div></div>
  </div>
  <h2>Official Verified Deceased Registry</h2>
  <table>
    <thead>
      <tr><th>ID</th><th>Full Name</th><th>Birth Date</th><th>Death Date</th><th>Coordinates (WGS84)</th><th>Status</th></tr>
    </thead>
    <tbody>
      ${generatedReport.records
        .map(
          (r: DeceasedRecord) =>
            `<tr><td>#${r.id}</td><td><strong>${r.full_name}</strong></td><td>${r.birth_date}</td><td>${r.death_date}</td><td>${r.latitude}, ${r.longitude}</td><td>${r.status}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
</body>
</html>`;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TombFinder_${generatedReport.report_type}_${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Downloaded printable HTML Report.');
  };

  const pendingOcrCount = ocrTasks.filter(t => t.status === 'Pending Review').length;

  // ==================== NOTION-INSPIRED LOGIN / FIRST-OPEN SIGN UP PAGE ====================
  if (!isLoggedIn) {
    const isFirstTimeSetup = users.length === 0;
    const showSignUpForm = isFirstTimeSetup;
    const cleanFirst = signUpFirstName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanLast = signUpLastName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const generatedSignUpEmail =
      cleanFirst && cleanLast
        ? `${cleanFirst}.${cleanLast}@tombfinder.com`
        : cleanFirst || cleanLast
        ? `${cleanFirst}${cleanFirst && cleanLast ? '.' : ''}${cleanLast}@tombfinder.com`
        : '';

    return (
      <div className="min-h-screen w-screen bg-white dark:bg-[#191919] text-[#37352f] dark:text-[#ebebeb] flex flex-col justify-between items-center px-4 py-10 select-none relative">
        {/* Log In Successfully Modal Pop-up with Check Animation (1-Second Delay) */}
        {loginSuccessPopup?.show && (
          <div
            className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 transition-opacity animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-success-title"
          >
            <div className="w-full max-w-[340px] rounded-2xl bg-white dark:bg-[#202020] border border-[#e6e5e3] dark:border-[#333333] shadow-2xl p-7 flex flex-col items-center text-center animate-login-popup">
              {/* Checkmark Animation Container */}
              <div className="relative mb-4 flex items-center justify-center w-20 h-20">
                {/* Radiant Pulsing Ring */}
                <div className="absolute inset-1 rounded-full bg-[#2383e2]/20 dark:bg-blue-400/20 animate-ping opacity-60" />

                {/* Circular Badge with Spring Bounce */}
                <div className="relative w-16 h-16 rounded-full bg-blue-50/80 dark:bg-blue-950/40 border-2 border-[#2383e2] dark:border-blue-400 flex items-center justify-center shadow-md animate-checkmark-bounce">
                  <svg
                    className="w-8 h-8 text-[#2383e2] dark:text-blue-400"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline
                      points="4 12 9 17 20 6"
                      className="animate-checkmark-draw"
                    />
                  </svg>
                </div>
              </div>

              {/* Title & Subtitle */}
              <h2
                id="login-success-title"
                className="text-lg font-bold text-[#111111] dark:text-white tracking-tight mb-1"
              >
                Log in successfully
              </h2>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97] leading-relaxed">
                Welcome back{loginSuccessPopup.userName ? `, ${loginSuccessPopup.userName}` : ''}! Entering cemetery workspace...
              </p>
            </div>
          </div>
        )}

        {/* Toast Notification Banner on Login Page */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#202020] text-white dark:bg-[#2383e2] shadow-lg border border-white/10 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-white shrink-0" />
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Center Notion-Style Login / First-Open Sign Up Container */}
        <div className="w-full max-w-[360px] my-auto flex flex-col items-center">
          {/* Top Centered TombFinder Brand Logo */}
          <img
            src={BRAND_LOGO_URL}
            alt="TombFinder Brand Logo"
            className="w-12 h-12 rounded-xl object-contain mb-5 shadow-xs"
          />

          {/* Two-Line Notion Typography Header */}
          <div className="text-center mb-6">
            <h1 className="text-[22px] font-bold tracking-tight text-[#111111] dark:text-white leading-snug">
              Your cemetery workspace.
            </h1>
            <p className="text-[20px] font-semibold tracking-tight text-[#9b9a97] dark:text-[#7f7e7a] leading-snug">
              {showSignUpForm ? 'Create your Super Admin account' : 'Log in to your TombFinder account'}
            </p>
          </div>

          {showSignUpForm ? (
            /* First-Open Mandatory Sign Up Form (First Name + Last Name + Password -> firstname.lastname@tombfinder.com as Super Admin) */
            <form
              onSubmit={async e => {
                e.preventDefault();
                if (!cleanFirst || !cleanLast) {
                  showNotice('Please enter both your first name and last name.', 'error');
                  return;
                }
                if (!isPasswordComplexEnough(signUpPassword)) {
                  showNotice(
                    'Password must be at least 8 characters and include at least 1 capital letter, 1 number, and 1 special character.',
                    'error'
                  );
                  return;
                }
                const fullName = `${signUpFirstName.trim()} ${signUpLastName.trim()}`.trim();
                const autoEmail = `${cleanFirst}.${cleanLast}@tombfinder.com`;
                try {
                  const res = await fetch('/api/users', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      name: fullName,
                      email: autoEmail,
                      password: signUpPassword,
                      role: 'Super Admin',
                      status: 'Active',
                      is_current_admin: true
                    })
                  });
                  if (res.ok) {
                    const created = await res.json().catch(() => ({}));
                    if (created?.token) {
                      localStorage.setItem('tf_auth_token', created.token);
                    }
                    await fetchAllData();
                    setLoginEmail(autoEmail);
                    setSignUpFirstName('');
                    setSignUpLastName('');
                    setSignUpPassword('');
                    setIsSignUpMode(false);
                    setLoginSuccessPopup({ show: true, userName: fullName });
                    if (loginTimerRef.current) clearTimeout(loginTimerRef.current);
                    loginTimerRef.current = setTimeout(() => {
                      setActiveTab('dashboard');
                      setIsLoggedIn(true);
                      setLoginSuccessPopup(null);
                      pushSystemNotification(
                        'create_user',
                        'Create New User',
                        `New Super Admin account registered for "${fullName}".`,
                        'success'
                      );
                      pushSystemNotification(
                        'login',
                        'User Log In',
                        `${fullName} logged in as Super Admin.`,
                        'info'
                      );
                    }, 1000);
                  } else {
                    const err = await res.json();
                    showNotice(err.error || 'Could not create account.', 'error');
                  }
                } catch {
                  showNotice('Failed to create Super Admin account.', 'error');
                }
              }}
              className="w-full space-y-3.5"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#787774] dark:text-[#9b9a97] mb-1.5">
                    First Name
                  </label>
                  <input
                    type="text"
                    required
                    value={signUpFirstName}
                    onChange={e => {
                      const val = e.target.value.replace(/(^|\s)([a-z])/g, (_, s, c) => s + c.toUpperCase());
                      setSignUpFirstName(val);
                    }}
                    placeholder="e.g. Juan"
                    className="w-full px-3 py-2 rounded-lg border border-[#d3d1cb] dark:border-[#373737] focus:border-[#2383e2] bg-white dark:bg-[#202020] font-sans text-sm text-[#37352f] dark:text-white placeholder:text-[#9b9a97] focus:outline-none focus:ring-3 focus:ring-[#2383e2]/20 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#787774] dark:text-[#9b9a97] mb-1.5">
                    Last Name
                  </label>
                  <input
                    type="text"
                    required
                    value={signUpLastName}
                    onChange={e => {
                      const val = e.target.value.replace(/(^|\s)([a-z])/g, (_, s, c) => s + c.toUpperCase());
                      setSignUpLastName(val);
                    }}
                    placeholder="e.g. Dela Cruz"
                    className="w-full px-3 py-2 rounded-lg border border-[#d3d1cb] dark:border-[#373737] focus:border-[#2383e2] bg-white dark:bg-[#202020] font-sans text-sm text-[#37352f] dark:text-white placeholder:text-[#9b9a97] focus:outline-none focus:ring-3 focus:ring-[#2383e2]/20 transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-[#787774] dark:text-[#9b9a97]">
                    Generated Email
                  </label>
                </div>
                <input
                  type="email"
                  readOnly
                  value={generatedSignUpEmail}
                  placeholder="juan.delacruz@tombfinder.com"
                  className="w-full px-3 py-2 rounded-lg border border-[#e6e5e3] dark:border-[#2f2f2f] bg-[#f7f7f5] dark:bg-[#262626] font-sans text-sm text-[#37352f] dark:text-white placeholder:text-[#9b9a97] focus:outline-none"
                />
                <p className="text-[11px] text-[#9b9a97] mt-1.5">
                  Automatically formatted as firstname.lastname@tombfinder.com and assigned Super Admin privileges.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#787774] dark:text-[#9b9a97] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={signUpPassword}
                  onChange={e => setSignUpPassword(e.target.value)}
                  placeholder="Enter your password..."
                  className="w-full px-3 py-2 rounded-lg border border-[#d3d1cb] dark:border-[#373737] focus:border-[#2383e2] bg-white dark:bg-[#202020] font-sans text-sm text-[#37352f] dark:text-white placeholder:text-[#9b9a97] focus:outline-none focus:ring-3 focus:ring-[#2383e2]/20 transition-all"
                />
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 mt-1.5 text-[11px] text-center justify-items-center">
                  <span className={`text-center ${signUpPassword.length >= 8 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#9b9a97]'}`}>
                    {signUpPassword.length >= 8 ? '✓' : '•'} Minimum 8 characters
                  </span>
                  <span className={`text-center ${/[A-Z]/.test(signUpPassword) ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#9b9a97]'}`}>
                    {/[A-Z]/.test(signUpPassword) ? '✓' : '•'} 1 capital letter (A-Z)
                  </span>
                  <span className={`text-center ${/[0-9]/.test(signUpPassword) ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#9b9a97]'}`}>
                    {/[0-9]/.test(signUpPassword) ? '✓' : '•'} 1 numeric digit (0-9)
                  </span>
                  <span className={`text-center ${/[^A-Za-z0-9]/.test(signUpPassword) ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#9b9a97]'}`}>
                    {/[^A-Za-z0-9]/.test(signUpPassword) ? '✓' : '•'} 1 special character
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={Boolean(loginSuccessPopup?.show)}
                className="w-full py-2.5 rounded-lg bg-[#2383e2] hover:bg-[#1b6ec2] text-white font-semibold text-xs tracking-wide shadow-xs transition-colors cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
              >
                {loginSuccessPopup?.show ? 'Creating Account...' : 'Sign up as Super Admin'}
              </button>
            </form>
          ) : (
            /* Returning User Email & Password Login Form */
            <form
              onSubmit={async e => {
                e.preventDefault();
                if (loginSuccessPopup?.show) return;
                const trimmedEmail = loginEmail.trim().toLowerCase();
                if (!trimmedEmail || !loginPassword) {
                  showNotice('Please enter your email and password.', 'error');
                  return;
                }
                try {
                  const res = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      email: trimmedEmail,
                      password: loginPassword,
                      platform: 'web'
                    })
                  });
                  const data = await res.json().catch(() => ({}));
                  if (!res.ok || !data.success) {
                    showNotice(data.error || 'Invalid email or password.', 'error');
                    return;
                  }
                  if (data.token) {
                    localStorage.setItem('tf_auth_token', data.token);
                  }
                  await fetchAllData();
                  setLoginPassword('');
                  setLoginSuccessPopup({ show: true, userName: data.user?.name || trimmedEmail });
                  if (loginTimerRef.current) clearTimeout(loginTimerRef.current);
                  loginTimerRef.current = setTimeout(() => {
                    setActiveTab('dashboard');
                    setIsLoggedIn(true);
                    setLoginSuccessPopup(null);
                    pushSystemNotification(
                      'login',
                      'User Login Activity',
                      `${data.user?.name || trimmedEmail} (${data.user?.role || 'Admin'}) logged in to the system.`,
                      'success'
                    );
                  }, 1000);
                } catch {
                  showNotice('Unable to reach TombFinder server. Please check your connection.', 'error');
                }
              }}
              className="w-full space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-[#787774] dark:text-[#9b9a97] mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  disabled={Boolean(loginSuccessPopup?.show)}
                  value={loginEmail}
                  onChange={e => setLoginEmail(e.target.value)}
                  placeholder="juan.delacruz@tombfinder.com"
                  className="w-full px-3 py-2 rounded-lg border-2 border-[#2383e2] bg-white dark:bg-[#202020] text-sm text-[#37352f] dark:text-white placeholder:text-[#9b9a97] focus:outline-none focus:ring-3 focus:ring-[#2383e2]/20 transition-all disabled:opacity-75"
                />
                <p className="text-[11px] text-[#9b9a97] mt-1.5">
                  Enter your @tombfinder.com email address
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#787774] dark:text-[#9b9a97] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  disabled={Boolean(loginSuccessPopup?.show)}
                  value={loginPassword}
                  onChange={e => setLoginPassword(e.target.value)}
                  placeholder="Enter your password..."
                  className="w-full px-3 py-2 rounded-lg border border-[#d3d1cb] dark:border-[#373737] focus:border-[#2383e2] bg-white dark:bg-[#202020] text-sm text-[#37352f] dark:text-white placeholder:text-[#9b9a97] focus:outline-none focus:ring-3 focus:ring-[#2383e2]/20 transition-all disabled:opacity-75"
                />
              </div>

              <button
                type="submit"
                disabled={Boolean(loginSuccessPopup?.show)}
                className="w-full py-2.5 rounded-lg bg-[#2383e2] hover:bg-[#1b6ec2] text-white font-semibold text-xs tracking-wide shadow-xs transition-colors cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
              >
                {loginSuccessPopup?.show ? 'Logging in...' : 'Continue'}
              </button>
            </form>
          )}

          {/* Registration Notice (Only Super Admin can create accounts) */}
          {!isFirstTimeSetup && (
            <div className="mt-6 text-xs text-[#787774] dark:text-[#9b9a97] text-center">
              <span>Account registration is restricted to authorized Super Administrators.</span>
            </div>
          )}

          {/* Mobile APK Download */}
          <div className="mt-5 w-full pt-5 border-t border-[#e9e8e4] dark:border-[#2f2f2f]">
            <a
              href="/downloads/TombFinder-Mobile.apk"
              download="TombFinder-Mobile.apk"
              className="w-full py-2.5 px-3 rounded-lg border border-[#d3d1cb] dark:border-[#373737] bg-white dark:bg-[#202020] hover:bg-[#f7f6f3] dark:hover:bg-[#2a2a2a] text-[#37352f] dark:text-white font-medium text-xs flex items-center justify-center gap-2 shadow-2xs transition-colors"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#2383e2]" />
              <span>Download Mobile App (APK)</span>
              <Download className="w-3.5 h-3.5 text-[#9b9a97]" />
            </a>
          </div>
        </div>

        {/* Bottom Terms & Privacy Footer */}
        <div className="text-center text-[11px] text-[#9b9a97] max-w-sm leading-relaxed">
          By continuing, you acknowledge that you understand and agree to the{' '}
          <button
            type="button"
            onClick={() => setLegalModalDoc('terms')}
            className="underline cursor-pointer hover:text-[#37352f] dark:hover:text-white bg-transparent p-0 font-inherit"
          >
            Terms &amp; Conditions
          </button>{' '}
          and{' '}
          <button
            type="button"
            onClick={() => setLegalModalDoc('privacy')}
            className="underline cursor-pointer hover:text-[#37352f] dark:hover:text-white bg-transparent p-0 font-inherit"
          >
            Privacy Policy
          </button>
        </div>

        <LegalModal
          isOpen={legalModalDoc !== null}
          activeDoc={legalModalDoc || 'terms'}
          onChangeDoc={setLegalModalDoc}
          onClose={() => setLegalModalDoc(null)}
        />
      </div>
    );
  }

  // Reusable Sidebar Navigation Content (used in both pinned sidebar & hover-peek sidebar from reference video)
  const renderSidebarContent = () => (
    <>
      <div className="p-3 flex flex-col flex-1 overflow-y-auto custom-scroll">
        {/* Top Row: Brand Logo (/assets/aistudio/logo_71a597d5.svg) + Brand Name + Collapse & New Action Icons (00:00 & 00:40 in video) */}
        <div className="flex items-center justify-between gap-2 px-1.5 py-1 mb-2">
          <div
            onClick={() => {
              setActiveTab('dashboard');
              setDashboardKey(k => k + 1);
            }}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
          >
            <img
              src={BRAND_LOGO_URL}
              alt="TombFinder Logo"
              className="w-7 h-7 rounded-lg object-contain shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-[14px] tracking-tight text-[#37352f] dark:text-[#ebebeb] truncate">
                TombFinder
              </span>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="p-1.5 rounded-md text-[#787774] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#2c2c2c] hover:text-[#37352f] dark:hover:text-white bouncy-toggle cursor-pointer transition-colors"
              title="Close sidebar (Ctrl+\\)"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Primary Navigation (Preserving Original Section Titles & Items) */}
        <nav className="space-y-5">
          <div>
            <div className="text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] px-2.5 mb-1.5">
              Core Operations
            </div>
            <div className="space-y-0.5">
              <button
                onClick={() => {
                  handleTabSelect('dashboard');
                  setDashboardKey(k => k + 1);
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${ activeTab ==='dashboard'
                    ? 'bg-[#e8e7e4] text-[#37352f] dark:bg-[#2c2c2c] dark:text-white font-semibold'
                    : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626] hover:text-[#37352f] dark:hover:text-white'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                <span>Dashboard Overview</span>
              </button>

              <button
                onClick={() => handleTabSelect('ocr')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${ activeTab ==='ocr'
                    ? 'bg-[#e8e7e4] text-[#37352f] dark:bg-[#2c2c2c] dark:text-white font-semibold'
                    : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626] hover:text-[#37352f] dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ScanText className="w-4 h-4 shrink-0" />
                  <span>Image Process</span>
                </div>
              </button>

              {showDeceasedDirectory && (
                <button
                  onClick={() => handleTabSelect('records')}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${ activeTab ==='records'
                      ? 'bg-[#e8e7e4] text-[#37352f] dark:bg-[#2c2c2c] dark:text-white font-semibold'
                      : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626] hover:text-[#37352f] dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-4 h-4 shrink-0" />
                    <span>Deceased Directory</span>
                  </div>
                </button>
              )}

              {showCemeteryMap && (
                <button
                  onClick={() => handleTabSelect('map')}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${ activeTab ==='map'
                      ? 'bg-[#e8e7e4] text-[#37352f] dark:bg-[#2c2c2c] dark:text-white font-semibold'
                      : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626] hover:text-[#37352f] dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <MapIcon className="w-4 h-4 shrink-0" />
                    <span>Cemetery Map</span>
                  </div>
                </button>
              )}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] px-2.5 mb-1.5">
              System &amp; Governance
            </div>
            <div className="space-y-0.5">
              <button
                onClick={() => handleTabSelect('team')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${ activeTab ==='team'
                    ? 'bg-[#e8e7e4] text-[#37352f] dark:bg-[#2c2c2c] dark:text-white font-semibold'
                    : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626] hover:text-[#37352f] dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Team &amp; Access</span>
                </div>
              </button>

              <button
                onClick={() => handleTabSelect('reports')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${ activeTab ==='reports'
                    ? 'bg-[#e8e7e4] text-[#37352f] dark:bg-[#2c2c2c] dark:text-white font-semibold'
                    : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626] hover:text-[#37352f] dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FileBarChart className="w-4 h-4 shrink-0" />
                  <span>Reports &amp; Audits</span>
                </div>
              </button>

              <button
                onClick={() => setImportModalOpen(true)}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg font-medium text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626] hover:text-[#37352f] dark:hover:text-white transition-colors whitespace-nowrap"
              >
                <FileUp className="w-4 h-4 shrink-0" />
                <span>Import CSV / Excel</span>
              </button>
            </div>
          </div>
        </nav>
      </div>

      {/* Bottom Sidebar Footer: User profile info, settings, and logout */}
      <div className="p-2.5 bg-[#f7f7f5] dark:bg-[#202020] relative space-y-1">
        <div className="flex items-center justify-between gap-1 pt-0.5">
          <div className="flex-1 flex items-center gap-2 px-2 py-1.5 min-w-0">
            <img
              src={currentAdmin.avatar_url || avatarPresets.default || ''}
              alt={currentAdmin.name}
              referrerPolicy="no-referrer"
              className="w-5 h-5 rounded-md object-cover shrink-0"
            />
            <span className="font-medium text-xs text-[#37352f] dark:text-[#ebebeb] truncate">
              {currentAdmin.name.trim().split(/\s+/)[0]}
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSettingsModalTab('preferences');
                setSettingsModalOpen(true);
              }}
              className="p-1.5 rounded-md text-[#787774] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#2c2c2c] hover:text-[#37352f] dark:hover:text-white transition-colors"
              title="Settings"
              aria-label="Settings"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsModalOpen(false);
                setShowLogoutConfirm(true);
              }}
              className="p-1.5 rounded-md text-[#787774] dark:text-[#9b9a97] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
              title="Log out"
              aria-label="Log out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white text-[#37352f] dark:bg-[#191919] dark:text-[#ebebeb] transition-colors duration-150 text-[13px] antialiased select-none relative">
      {/* Toast Notification Banner */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#202020] text-white dark:bg-[#2383e2] shadow-lg border border-white/10 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-white shrink-0" />
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Log Out Confirmation Pop-up Modal */}
      {showLogoutConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 transition-opacity animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          onClick={() => setShowLogoutConfirm(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-[340px] rounded-2xl bg-white dark:bg-[#202020] border border-[#e6e5e3] dark:border-[#333333] shadow-2xl p-6 sm:p-7 flex flex-col items-center text-center animate-login-popup"
          >
            {/* Soft Danger Logout Icon Badge */}
            <div className="w-14 h-14 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-3.5 shadow-xs">
              <LogOut className="w-6 h-6 ml-0.5" />
            </div>

            <h2
              id="logout-confirm-title"
              className="text-base font-bold text-[#111111] dark:text-white tracking-tight mb-1.5"
            >
              Log out of TombFinder?
            </h2>
            <p className="text-xs text-[#787774] dark:text-[#9b9a97] leading-relaxed mb-5">
              Are you sure you want to log out? You will need to enter your credentials again to access the workspace.
            </p>

            <div className="flex items-center gap-2.5 w-full">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 py-2 px-3 rounded-lg hover:bg-[#efefed] dark:hover:bg-[#2c2c2c] text-[#37352f] dark:text-white font-medium text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  setLogoutSuccessPopup(true);
                  if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
                  logoutTimerRef.current = setTimeout(() => {
                    localStorage.removeItem('tf_auth_token');
                    setActiveTab('dashboard');
                    setIsLoggedIn(false);
                    setLogoutSuccessPopup(false);
                    pushSystemNotification(
                      'login',
                      'User Sign Out',
                      'You have safely signed out of TombFinder.',
                      'info'
                    );
                  }, 1000);
                }}
                className="flex-1 py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs tracking-wide shadow-xs transition-colors cursor-pointer"
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Out Successfully Modal Pop-up with Blue Check Animation (No Progress Bar) */}
      {logoutSuccessPopup && (
        <div
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 transition-opacity animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-success-title"
        >
          <div className="w-full max-w-[340px] rounded-2xl bg-white dark:bg-[#202020] border border-[#e6e5e3] dark:border-[#333333] shadow-2xl p-7 flex flex-col items-center text-center animate-login-popup">
            {/* Checkmark Animation Container */}
            <div className="relative mb-4 flex items-center justify-center w-20 h-20">
              {/* Radiant Pulsing Ring */}
              <div className="absolute inset-1 rounded-full bg-[#2383e2]/20 dark:bg-blue-400/20 animate-ping opacity-60" />

              {/* Circular Badge with Spring Bounce */}
              <div className="relative w-16 h-16 rounded-full bg-blue-50/80 dark:bg-blue-950/40 border-2 border-[#2383e2] dark:border-blue-400 flex items-center justify-center shadow-md animate-checkmark-bounce">
                <svg
                  className="w-8 h-8 text-[#2383e2] dark:text-blue-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline
                    points="4 12 9 17 20 6"
                    className="animate-checkmark-draw"
                  />
                </svg>
              </div>
            </div>

            {/* Title & Subtitle */}
            <h2
              id="logout-success-title"
              className="text-lg font-bold text-[#111111] dark:text-white tracking-tight mb-1"
            >
              Log out successfully
            </h2>
            <p className="text-xs text-[#787774] dark:text-[#9b9a97] leading-relaxed">
              You have been safely signed out. Returning to login screen...
            </p>
          </div>
        </div>
      )}

      {/* Mobile Backdrop Overlay (visible when sidebar drawer is open on < lg screens) */}
      {!sidebarCollapsed && (
        <div
          onClick={() => setSidebarCollapsed(true)}
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs lg:hidden transition-opacity duration-200"
          aria-hidden="true"
        />
      )}

      {/* ==================== SIDEBAR (Desktop Static/Collapsible + Mobile Slide-Over Drawer) ==================== */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] lg:static lg:w-60 lg:z-20 shrink-0 flex flex-col justify-between bg-[#f7f7f5] dark:bg-[#202020] border-r border-[#e8e7e4] dark:border-[#2e2e2e] shadow-2xl lg:shadow-none transition-transform duration-200 ease-in-out ${
          sidebarCollapsed ? '-translate-x-full lg:hidden' : 'translate-x-0'
        }`}
      >
        {renderSidebarContent()}
      </aside>

      {/* ==================== MAIN WORKSPACE AREA ==================== */}
      <main className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#191919] min-w-0">
        {/* STICKY TOP BAR: Notion-Style Breadcrumb + Sidebar Access Button + Global Controls */}
        <header className="sticky top-0 z-20 px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 bg-white/95 dark:bg-[#191919]/95 backdrop-blur-xs shrink-0 border-b border-[#e8e7e4]/60 dark:border-[#2e2e2e]/60">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
            {/* Zone 1: Sidebar Reveal Button (always on mobile, or when collapsed on desktop) */}
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarCollapsed(prev => !prev)}
                className={`p-1.5 -ml-1 rounded-md text-[#787774] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626] hover:text-[#37352f] dark:hover:text-white bouncy-toggle cursor-pointer transition-colors ${ sidebarCollapsed ?'block' : 'lg:hidden block'
                }`}
                title="Toggle navigation (Ctrl+\\)"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>

            {/* Zone 2: Notification Bell Icon & Active Rules Dropdown */}
            <div ref={notifDropdownRef} className="relative flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNotifDropdownOpen(prev => !prev)}
                className="relative p-1.5 -mr-1.5 rounded-lg text-[#787774] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626] hover:text-[#37352f] dark:hover:text-white transition-colors"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {notificationsEnabled && notifyPendingDeceasedPublish && (ocrTasks.some(t => t.status === 'Pending Review') || records.some(r => r.status === 'Pending Verification')) && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#2383e2]" />
                )}
              </button>

            {/* Notification Bell Dropdown Popover */}
            {notifDropdownOpen && (() => {
              const pendingOcr = notifyPendingDeceasedPublish ? ocrTasks.filter(t => t.status === 'Pending Review') : [];
              const pendingRecs = notifyPendingDeceasedPublish ? records.filter(r => r.status === 'Pending Verification') : [];
              const totalPending = pendingOcr.length + pendingRecs.length;

              return (
                <div className="absolute top-10 right-0 w-[calc(100vw-32px)] sm:w-96 max-w-sm rounded-2xl bg-white dark:bg-[#202020] border border-[#e6e5e3] dark:border-[#333333] shadow-2xl p-4 z-50 text-xs space-y-3 animate-in fade-in zoom-in-95 duration-100">
                  <div className="flex items-center justify-between pb-2 border-b border-[#e8e7e4] dark:border-[#2e2e2e]">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#2383e2]" />
                      <span className="font-semibold text-[#37352f] dark:text-white">Notifications</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#2383e2]/10 text-[#2383e2]">
                        {notificationsEnabled ? `${totalPending} pending` : 'Muted'}
                      </span>
                    </div>
                  </div>

                  {/* Pending Names Awaiting Publication (displayed in notification bell) */}
                  {totalPending === 0 ? (
                    <div className="py-8 text-center text-[#787774] dark:text-[#9b9a97] space-y-1">
                      <Bell className="w-6 h-6 mx-auto stroke-1 opacity-30 text-[#787774]" />
                      <div className="text-[12px] font-medium text-[#37352f] dark:text-[#ebebeb]">No pending notifications</div>
                      <div className="text-[10px] opacity-70">All records and OCR captures are verified and published.</div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                          Pending Names Awaiting Publication
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          {totalPending} pending
                        </span>
                      </div>
                      <div className="divide-y divide-[#e6e5e3] dark:divide-[#2e2e2e] max-h-72 overflow-y-auto custom-scroll pr-1">
                        {pendingOcr.map(task => (
                          <div
                            key={`notif-ocr-${task.id}`}
                            className="flex items-center justify-between gap-3 py-3 px-1 text-[11px] hover:bg-[#f7f7f5]/60 dark:hover:bg-[#262626]/50 rounded-lg transition-colors"
                          >
                            <div className="min-w-0 truncate space-y-0.5">
                              <div className="font-semibold text-[#37352f] dark:text-white truncate">
                                {task.suggested_name || 'Unnamed Capture'}
                              </div>
                              <div className="text-[10px] text-[#787774] dark:text-[#9b9a97] truncate">
                                Pending Publish
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedOcrId(task.id);
                                setActiveTab('ocr');
                                setNotifDropdownOpen(false);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium text-[10px] whitespace-nowrap shrink-0 shadow-xs transition-colors cursor-pointer"
                            >
                              Review &amp; Publish
                            </button>
                          </div>
                        ))}
                        {pendingRecs.map(rec => (
                          <div
                            key={`notif-rec-${rec.id}`}
                            className="flex items-center justify-between gap-3 py-3 px-1 text-[11px] hover:bg-[#f7f7f5]/60 dark:hover:bg-[#262626]/50 rounded-lg transition-colors"
                          >
                            <div className="min-w-0 truncate space-y-0.5">
                              <div className="font-semibold text-[#37352f] dark:text-white truncate">
                                {rec.full_name}
                              </div>
                              <div className="text-[10px] text-[#787774] dark:text-[#9b9a97] truncate">
                                Pending Verification
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                openEditRecordModal(rec);
                                setNotifDropdownOpen(false);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 font-medium text-[10px] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                            >
                              Pending
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
            </div>
          </div>
        </header>

        {/* ==================== VIEWPORT CONTENT BY ACTIVE TAB ==================== */}
        <div className="flex-1 overflow-y-auto custom-scroll p-3 sm:p-5 lg:p-8 pb-24 md:pb-8">
          <div className="max-w-[1440px] mx-auto w-full">
          {/* TAB 1: OVERVIEW DASHBOARD (Inverted Pyramid + 12-Col Grid + 60-30-10 Semantic Palette) */}
          {activeTab === 'dashboard' && (() => {
            // Compute contextual metrics scaled by global filters
            const rangeMultiplier = 1;
            const rangeLabel = 'vs. last month';

            const meanOcrConfidence =
              ocrTasks.length > 0
                ? Number((ocrTasks.reduce((a, b) => a + b.confidence_score, 0) / ocrTasks.length).toFixed(1))
                : 0;
            const ocrSlaTarget = 92.0;
            const ocrDelta = (meanOcrConfidence - ocrSlaTarget).toFixed(1);

            const verifiedOcrCount = ocrTasks.filter(t => t.status === 'Verified').length;

            // Report period calculation for KPI 4
            const now = new Date();
            const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
            const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).getTime();
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
            const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();

            const getLogTimestamp = (dateStr?: string) => {
              if (!dateStr) return 0;
              const t = new Date(dateStr).getTime();
              return isNaN(t) ? 0 : t;
            };

            const isLogWithinReportPeriod = (dateStr?: string) => {
              const t = getLogTimestamp(dateStr);
              if (t === 0) return true;
              if (dashReportPeriod === 'day') return t >= startOfDay;
              if (dashReportPeriod === 'weekly') return t >= startOfWeek;
              if (dashReportPeriod === 'monthly') return t >= startOfMonth;
              if (dashReportPeriod === 'year') return t >= startOfYear;
              return true;
            };

            const periodTasks = ocrTasks.filter(t => isLogWithinReportPeriod(t.created_at));
            const periodRecords = records.filter(r => isLogWithinReportPeriod(r.created_at));
            const reportPeriodCount = periodTasks.length + periodRecords.length;
            const reportPeriodLabel =
              dashReportPeriod === 'day'
                ? 'Day Report'
                : dashReportPeriod === 'weekly'
                ? 'Weekly Report'
                : dashReportPeriod === 'monthly'
                ? 'Monthly Report'
                : 'Year Report';

            // Time-series points derived from actual database tasks & records (0 when database is empty)
            const baseIngested = ocrTasks.length;
            const baseVerified = verifiedOcrCount + records.length;
            const timeSeriesPoints = [
              { period: 'W1', ingested: Math.round(baseIngested * 0.2 * rangeMultiplier), verified: Math.round(baseVerified * 0.2 * rangeMultiplier) },
              { period: 'W2', ingested: Math.round(baseIngested * 0.35 * rangeMultiplier), verified: Math.round(baseVerified * 0.35 * rangeMultiplier) },
              { period: 'W3', ingested: Math.round(baseIngested * 0.5 * rangeMultiplier), verified: Math.round(baseVerified * 0.5 * rangeMultiplier) },
              { period: 'W4', ingested: Math.round(baseIngested * 0.7 * rangeMultiplier), verified: Math.round(baseVerified * 0.7 * rangeMultiplier) },
              { period: 'W5', ingested: Math.round(baseIngested * 0.85 * rangeMultiplier), verified: Math.round(baseVerified * 0.85 * rangeMultiplier) },
              { period: 'W6', ingested: Math.round(baseIngested * rangeMultiplier), verified: Math.round(baseVerified * rangeMultiplier) }
            ];
            const maxY = Math.max(10, ...timeSeriesPoints.map(d => Math.max(d.ingested, d.verified, 10)));

            // Local filtered & paginated OCR queue for Tier 3 Bottom Granular Table
            const filteredDashQueue = ocrTasks.filter(task => {
              const matchesStatus = dashQueueStatus === 'ALL' || task.status === dashQueueStatus;
              const q = dashQueueSearch.trim().toLowerCase();
              const matchesSearch =
                !q ||
                task.suggested_name.toLowerCase().includes(q) ||
                task.filename.toLowerCase().includes(q);
              return matchesStatus && matchesSearch;
            });

            const pageSize = 5;
            const totalQueuePages = Math.max(1, Math.ceil(filteredDashQueue.length / pageSize));
            const safeQueuePage = Math.min(dashQueuePage, totalQueuePages);
            const paginatedQueue = filteredDashQueue.slice(
              (safeQueuePage - 1) * pageSize,
              safeQueuePage * pageSize
            );

            // Rule 6: Skeleton screen matching exact 12-column card layout when loading
            if (loading || dashSkeletonLoading) {
              return (
                <div className="space-y-6 w-full animate-pulse" aria-busy="true">
                  <div className="grid grid-cols-12 gap-5">
                    {[1, 2, 3, 4].map(n => (
                      <div
                        key={n}
                        className="col-span-12 sm:col-span-6 lg:col-span-3 h-36 rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 flex flex-col justify-between"
                      >
                        <div className="h-4 w-32 rounded bg-[#dbe6f5] dark:bg-[#232c3d]" />
                        <div className="h-9 w-24 rounded bg-[#cbd8ea] dark:bg-[#2a3548]" />
                        <div className="h-3 w-40 rounded bg-[#dbe6f5] dark:bg-[#232c3d]" />
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-12 gap-5">
                    <div className="col-span-12 lg:col-span-8 h-96 rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6" />
                    <div className="col-span-12 lg:col-span-4 h-96 rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6" />
                  </div>
                  <div className="col-span-12 h-72 rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6" />
                </div>
              );
            }

            return (
              <div key={dashboardKey} className="space-y-6 w-full">
                {/* ==================== TIER 1 (TOP): PROMINENT HIGH-IMPACT KPI CARDS ==================== */}
                <div className="grid grid-cols-12 gap-5">
                  {/* KPI 1 (TOP PRIORITY): Unverified OCR Queue (Action Required) */}
                  <div
                    onClick={() => setActiveTab('ocr')}
                    className="col-span-12 sm:col-span-6 lg:col-span-3 p-4 sm:p-5 lg:p-6 rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] hover:border-[#2563eb] dark:hover:border-[#3b82f6] hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/5 hover:-translate-y-1 active:scale-[0.99] transition-all duration-200 cursor-pointer flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-[#2563eb] dark:text-[#60a5fa] flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-blue-500/20 transition-all duration-200">
                            <ScanText className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-semibold text-[#132030] dark:text-white truncate whitespace-nowrap">
                            Unverified Queue
                          </span>
                        </div>
                        <span
                          className={`inline-flex items-center justify-center text-center whitespace-nowrap px-2.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase shrink-0 ${
                            pendingOcrCount > 0
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {pendingOcrCount > 0 ? 'Action Needed' : 'All Clear'}
                        </span>
                      </div>

                      <div className="my-3 flex items-baseline gap-2">
                        <span className="text-3xl sm:text-4xl lg:text-5xl font-extrabold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                          <AnimatedNumber value={pendingOcrCount} />
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#586c85] dark:text-[#8b9bb4] whitespace-nowrap">
                          / <AnimatedNumber value={ocrTasks.length} /> captures
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#e6eef8] dark:border-[#222b3b] flex items-center justify-between text-[11px] font-mono">
                      <span className={pendingOcrCount <= 5 ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-amber-700 dark:text-amber-400 font-semibold'}>
                        {pendingOcrCount <= 5 ? '● Within SLA Target' : '▲ SLA Target Exceeded'}
                      </span>
                      <span className="text-[#586c85] dark:text-[#8b9bb4] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors flex items-center gap-1">
                        Review Now <span className="inline-block transition-transform duration-200 group-hover:translate-x-1">→</span>
                      </span>
                    </div>
                  </div>

                  {/* KPI 2: Verified Deceased Registry */}
                  <div
                    onClick={() => setActiveTab('records')}
                    className="col-span-12 sm:col-span-6 lg:col-span-3 p-4 sm:p-5 lg:p-6 rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] hover:border-[#2563eb] dark:hover:border-[#3b82f6] hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/5 hover:-translate-y-1 active:scale-[0.99] transition-all duration-200 cursor-pointer flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-[#2563eb] dark:text-[#60a5fa] flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-blue-500/20 transition-all duration-200">
                            <BookOpen className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-semibold text-[#132030] dark:text-white truncate whitespace-nowrap">
                            Deceased Registry
                          </span>
                        </div>
                        <span className="inline-flex items-center justify-center text-center whitespace-nowrap px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
                          +14.2%
                        </span>
                      </div>

                      <div className="my-3 flex items-baseline gap-2">
                        <span className="text-3xl sm:text-4xl lg:text-5xl font-extrabold font-mono tabular-nums text-[#132030] dark:text-white">
                          <AnimatedNumber value={records.length} />
                        </span>
                        <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
                          verified &amp; active
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#e6eef8] dark:border-[#222b3b] flex items-center justify-between text-[11px] font-mono">
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        ● 100% GPS Indexed
                      </span>
                      <span className="text-[#586c85] dark:text-[#8b9bb4] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors flex items-center gap-1">
                        View Registry <span className="inline-block transition-transform duration-200 group-hover:translate-x-1">→</span>
                      </span>
                    </div>
                  </div>

                  {/* KPI 3: PaddleOCR Mean Confidence */}
                  <div
                    onClick={() => setActiveTab('ocr')}
                    className="col-span-12 sm:col-span-6 lg:col-span-3 p-4 sm:p-5 lg:p-6 rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] hover:border-[#2563eb] dark:hover:border-[#3b82f6] hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/5 hover:-translate-y-1 active:scale-[0.99] transition-all duration-200 cursor-pointer flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-[#2563eb] dark:text-[#60a5fa] flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-blue-500/20 transition-all duration-200">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-semibold text-[#132030] dark:text-white truncate whitespace-nowrap">
                            PP-OCRv4 Accuracy
                          </span>
                        </div>
                        <span className={`inline-flex items-center justify-center text-center whitespace-nowrap px-2.5 py-1 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                          meanOcrConfidence >= ocrSlaTarget
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                        }`}>
                          {Number(ocrDelta) >= 0 ? `+${ocrDelta}%` : `${ocrDelta}%`} vs SLA
                        </span>
                      </div>

                      <div className="my-3 flex items-baseline gap-2">
                        <span className="text-3xl sm:text-4xl lg:text-5xl font-extrabold font-mono tabular-nums text-[#132030] dark:text-white">
                          <AnimatedNumber value={meanOcrConfidence} decimals={1} suffix="%" />
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#586c85] dark:text-[#8b9bb4] whitespace-nowrap">
                          SVTR accuracy
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#e6eef8] dark:border-[#222b3b] flex items-center justify-between text-[11px] font-mono">
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        ● Above {ocrSlaTarget.toFixed(0)}% Benchmark
                      </span>
                      <span className="text-[#586c85] dark:text-[#8b9bb4] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors flex items-center gap-1">
                        Image Process <span className="inline-block transition-transform duration-200 group-hover:translate-x-1">→</span>
                      </span>
                    </div>
                  </div>

                  {/* KPI 4: Reports & Analytics Overview */}
                  <div
                    onClick={() => setActiveTab('reports')}
                    className="col-span-12 sm:col-span-6 lg:col-span-3 p-4 sm:p-5 lg:p-6 rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] hover:border-[#2563eb] dark:hover:border-[#3b82f6] hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/5 hover:-translate-y-1 active:scale-[0.99] transition-all duration-200 cursor-pointer flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-[#2563eb] dark:text-[#60a5fa] flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-blue-500/20 transition-all duration-200">
                            <FileBarChart className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-semibold text-[#132030] dark:text-white truncate whitespace-nowrap">
                            Reports
                          </span>
                        </div>
                        <div onClick={e => e.stopPropagation()} className="shrink-0 relative">
                          <CustomDropdown<'day' | 'weekly' | 'monthly' | 'year'>
                            value={dashReportPeriod}
                            onChange={val => setDashReportPeriod(val)}
                            options={[
                              { value: 'day', label: 'Day' },
                              { value: 'weekly', label: 'Weekly' },
                              { value: 'monthly', label: 'Monthly' },
                              { value: 'year', label: 'Year Report' }
                            ]}
                            size="sm"
                            className="!h-7 !py-0 !text-[11px] !pr-6 !pl-2.5 font-medium rounded-lg"
                            menuClassName="right-0 left-auto min-w-[130px]"
                            ariaLabel="Filter report period"
                          />
                        </div>
                      </div>

                      <div className="my-3 flex items-baseline gap-2">
                        <span className="text-3xl sm:text-4xl lg:text-5xl font-extrabold font-mono tabular-nums text-[#132030] dark:text-white">
                          <AnimatedNumber value={reportPeriodCount} />
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#586c85] dark:text-[#8b9bb4] whitespace-nowrap">
                          {reportPeriodLabel.toLowerCase()} entries
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#e6eef8] dark:border-[#222b3b] flex items-center justify-between text-[11px] font-mono">
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        ● {reportPeriodLabel} Ready
                      </span>
                      <span className="text-[#586c85] dark:text-[#8b9bb4] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors flex items-center gap-1">
                        View Reports <span className="inline-block transition-transform duration-200 group-hover:translate-x-1">→</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* ==================== TIER 2 (PRIMARY OPERATIONS): TOMBSTONE INGESTION & AUDIT ACTIVITY ==================== */}
                <div className="grid grid-cols-12 gap-5 items-stretch">
                  {/* Left 8 Columns: Granular Paginated OCR Queue Table with Sticky Header & Progressive Disclosure Drawer */}
                  <div className="col-span-12 lg:col-span-8 rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] flex flex-col justify-between overflow-hidden shadow-xs">
                    {/* Sticky Table Control Header */}
                    <div className="p-6 border-b border-[#dde7f4] dark:border-[#222b3b] bg-[#fafcff] dark:bg-[#151b26] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <h2 className="text-base font-bold text-[#132030] dark:text-white">
                              Tombstone Ingestion &amp; Verification Queue
                            </h2>
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                              <AnimatedNumber value={pendingOcrCount} /> Pending
                            </span>
                          </div>
                          <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-1.5">
                            Review mobile-uploaded tombstone scans, verify extracted registry details, or open the inspection modal
                          </p>
                        </div>
                      </div>

                      {/* Local Card Search, Status Filter & Actions */}
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <div className="relative inline-flex items-center">
                          <Search className="w-4 h-4 text-[#647892] dark:text-[#8b9bb4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={dashQueueSearch}
                            onChange={e => {
                              setDashQueueSearch(e.target.value);
                              setDashQueuePage(1);
                            }}
                            placeholder="Filter name..."
                            className="h-9 pl-9 pr-7 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#1c2433] text-xs font-normal text-[#132030] dark:text-white placeholder-[#647892] dark:placeholder-[#8b9bb4] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] w-52 transition-all"
                          />
                          {dashQueueSearch && (
                            <button
                              type="button"
                              onClick={() => {
                                setDashQueueSearch('');
                                setDashQueuePage(1);
                              }}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[#647892] hover:text-[#132030] dark:hover:text-white transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <CustomDropdown<'ALL' | 'Pending Review' | 'Verified'>
                          value={dashQueueStatus}
                          onChange={val => {
                            setDashQueueStatus(val);
                            setDashQueuePage(1);
                          }}
                          options={[
                            { value: 'ALL', label: `All Captures (${ocrTasks.length})` },
                            { value: 'Pending Review', label: `Pending Review (${pendingOcrCount})` },
                            { value: 'Verified', label: `Verified (${verifiedOcrCount})` }
                          ]}
                          size="md"
                          ariaLabel="Filter Queue by Verification Status"
                        />
                      </div>
                    </div>

                    {/* Responsive Paginated Table Viewport - Fit Container with Zero Scrollbars */}
                    <div className="overflow-hidden flex-1 min-h-[375px]">
                      {paginatedQueue.length === 0 ? (
                        /* Rule 6: Actionable Empty State */
                        <div className="p-12 text-center space-y-3 min-h-[375px] flex flex-col items-center justify-center">
                          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-[#2563eb] dark:text-[#60a5fa] flex items-center justify-center mx-auto">
                            <ScanText className="w-6 h-6" />
                          </div>
                          <div className="text-sm font-semibold text-[#132030] dark:text-white">
                            No Tombstone Captures Match Filter
                          </div>
                          <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] max-w-sm mx-auto">
                            Reset your search filter or scan new gravestones from the mobile app to populate the verification queue.
                          </p>
                          <div className="flex items-center justify-center gap-2.5 pt-2">
                            <button
                              onClick={() => {
                                setDashQueueSearch('');
                                setDashQueueStatus('ALL');
                                setDashQueuePage(1);
                              }}
                              className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#132030] dark:text-white hover:bg-[#efefed] dark:hover:bg-[#202020] transition-colors"
                            >
                              Reset Filters
                            </button>
                            <button
                              onClick={() => setActiveTab('ocr')}
                              className="px-3.5 py-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium transition-colors"
                            >
                              Open Image Process
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                        {/* Mobile Cards for Ingestion Queue (< 768px Viewports) */}
                        <div className="md:hidden divide-y divide-[#e6eef8] dark:divide-[#1e2636]">
                          {paginatedQueue.map(task => (
                            <div
                              key={task.id}
                              onClick={() => setDrawerOcrTask(task)}
                              className="p-4 space-y-2 hover:bg-[#eef4fb] dark:hover:bg-[#1a2230] transition-colors cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img
                                    src={resolveApiUrl(task.image_url)}
                                    alt={task.suggested_name}
                                    referrerPolicy="no-referrer"
                                    className="w-10 h-10 rounded-lg object-cover border border-[#cbd8ea] dark:border-[#2a3447] shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-semibold text-xs text-[#132030] dark:text-white truncate">
                                      {task.suggested_name || task.filename}
                                    </div>
                                    <div className="text-[11px] font-mono text-[#586c85] dark:text-[#8b9bb4] truncate">
                                      {task.suggested_birth_date || '??'} · {task.suggested_death_date || '??'}
                                    </div>
                                  </div>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 whitespace-nowrap ${
                                    task.status === 'Verified'
                                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                  }`}
                                >
                                  {task.status}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[11px] pt-1 text-[#586c85] dark:text-[#8b9bb4]">
                                <span>Confidence: <strong className="font-mono text-emerald-600 dark:text-emerald-400">{task.confidence_score.toFixed(1)}%</strong></span>
                                <span className="text-[#2563eb] dark:text-[#60a5fa] font-medium flex items-center gap-1">Inspect Modal →</span>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Tablet & Desktop Data Table (>= 768px Viewports) */}
                        <div className="hidden md:block overflow-x-auto table-scroll-container">
                          <table className="w-full table-fixed text-left border-collapse">
                            <thead className="sticky top-0 z-10 bg-[#f5f8fc] dark:bg-[#111621] border-b border-[#dde7f4] dark:border-[#222b3b]">
                              <tr className="text-[11px] font-semibold uppercase tracking-wider text-[#647892] dark:text-[#8b9bb4]">
                                <th className="py-3 pl-6 pr-3 w-[28%] text-left">Capture File</th>
                                <th className="py-3 px-3 w-[26%] text-left">Extracted Details</th>
                                <th className="py-3 px-3 w-[22%] text-left">Facility</th>
                                <th className="py-3 px-3 text-center w-[11%]">Confidence</th>
                                <th className="py-3 pr-6 pl-3 text-center w-[13%]">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e6eef8] dark:divide-[#1e2636] text-xs">
                              {paginatedQueue.map(task => (
                                <tr
                                  key={task.id}
                                  onClick={() => setDrawerOcrTask(task)}
                                  className="h-[70px] hover:bg-[#eef4fb] dark:hover:bg-[#1a2230] transition-colors cursor-pointer group"
                                >
                                  <td className="py-3.5 pl-6 pr-3 align-middle">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#cbd8ea] dark:border-[#2a3447] shrink-0 bg-[#e3ecf7] dark:bg-[#1c2433] shadow-xs">
                                        <img
                                          src={resolveApiUrl(task.image_url)}
                                          alt={task.suggested_name}
                                          referrerPolicy="no-referrer"
                                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                        />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <div className="font-mono text-xs font-semibold text-[#1e2d40] dark:text-[#e2e8f0] truncate" title={task.filename}>
                                          {task.filename}
                                        </div>
                                        <div className="text-[11px] font-mono text-[#647892] dark:text-[#8b9bb4] tabular-nums mt-0.5 truncate">
                                          {task.created_at}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-3 align-middle">
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-[#132030] dark:text-white truncate" title={task.suggested_name || '—'}>
                                        {task.suggested_name || '—'}
                                      </div>
                                      <div className="text-[11px] font-mono tabular-nums text-[#586c85] dark:text-[#8b9bb4] mt-0.5 truncate">
                                        {task.suggested_birth_date || '??'} · {task.suggested_death_date || '??'}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-3 align-middle">
                                    <div className="flex items-center gap-1.5 min-w-0 text-left">
                                      <MapPin className="w-3.5 h-3.5 text-[#2563eb] dark:text-[#60a5fa] shrink-0" />
                                      <span
                                        className="font-mono text-xs font-medium text-[#2563eb] dark:text-[#60a5fa] truncate"
                                        title={task.cemetery_name || 'Cabadbaran'}
                                      >
                                        {task.cemetery_name || 'Cabadbaran'}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-3 text-center font-mono tabular-nums align-middle">
                                    <span
                                      className={`inline-block text-xs font-semibold whitespace-nowrap ${
                                        task.confidence_score >= 90
                                          ? 'text-emerald-700 dark:text-emerald-400'
                                          : 'text-amber-700 dark:text-amber-400'
                                      }`}
                                    >
                                      {task.confidence_score.toFixed(1)}%
                                    </span>
                                  </td>
                                  <td className="py-3.5 pr-6 pl-3 text-center align-middle">
                                    <span
                                      className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
                                        task.status === 'Verified'
                                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                      }`}
                                    >
                                      {task.status}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        </>
                      )}
                    </div>

                    {/* Sticky Pagination & Audit Trail Footer */}
                    <div className="px-6 py-4 border-t border-[#dde7f4] dark:border-[#222b3b] bg-[#f5f8fc] dark:bg-[#111621] flex flex-wrap items-center justify-between gap-3 text-xs text-[#586c85] dark:text-[#8b9bb4]">
                      <div className="font-mono tabular-nums text-xs">
                        Showing {filteredDashQueue.length === 0 ? 0 : (safeQueuePage - 1) * pageSize + 1}–
                        {Math.min(safeQueuePage * pageSize, filteredDashQueue.length)} of {filteredDashQueue.length} captures
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          disabled={safeQueuePage <= 1}
                          onClick={() => setDashQueuePage(p => Math.max(1, p - 1))}
                          className="px-3 py-1.5 rounded-lg disabled:opacity-40 text-xs font-medium text-[#132030] dark:text-white hover:bg-[#eef4fb] dark:hover:bg-[#1a2230] transition-colors"
                        >
                          Prev
                        </button>
                        <span className="font-mono tabular-nums text-xs px-2 font-medium">
                          Page {safeQueuePage} of {totalQueuePages}
                        </span>
                        <button
                          disabled={safeQueuePage >= totalQueuePages}
                          onClick={() => setDashQueuePage(p => Math.min(totalQueuePages, p + 1))}
                          className="px-3 py-1 rounded-lg disabled:opacity-40 text-xs font-medium text-[#132030] dark:text-white hover:bg-[#eef4fb] dark:hover:bg-[#1a2230] transition-colors"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right 4 Columns: Granular Recent Audit Log Card */}
                  <div className="col-span-12 lg:col-span-4 flex flex-col">
                    <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-4 h-full flex flex-col justify-between shadow-xs">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#dde7f4] dark:border-[#222b3b]">
                          <div>
                            <span className="text-sm font-semibold text-[#132030] dark:text-white block">
                              Recent Activity Trail
                            </span>
                            <span className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">
                              Live registrar &amp; mobile audit log
                            </span>
                          </div>
                          <button
                            onClick={() => setActiveTab('reports')}
                            className="text-xs font-medium text-[#2563eb] dark:text-[#60a5fa] hover:underline"
                          >
                            Full Log →
                          </button>
                        </div>
                        <div className="space-y-3 divide-y divide-[#e6eef8] dark:divide-[#1e2636]">
                          {auditLogs.slice(0, 6).map(log => (
                            <div key={log.id} className="pt-3 first:pt-0 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#132030] dark:text-white truncate">
                                  {log.action}
                                </span>
                                <span className="font-mono tabular-nums text-[10px] text-[#647892] dark:text-[#8b9bb4] shrink-0">
                                  {log.timestamp}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] truncate mt-0.5">
                                {log.details}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ==================== TIER 3 (ANALYTICS): DIGITIZATION & VERIFICATION VELOCITY ==================== */}
                <div
                  ref={velocityChartRef}
                  className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 flex flex-col justify-between shadow-xs transition-all"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#dde7f4] dark:border-[#222b3b]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-[#2563eb] dark:text-[#60a5fa] flex items-center justify-center shrink-0">
                        <TrendingUp className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-semibold text-[#132030] dark:text-white">
                          Tombstone Digitization &amp; Verification Velocity
                        </h2>
                        <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-0.5">
                          Time-series throughput anchored at zero baseline with weekly target benchmark
                        </p>
                      </div>
                    </div>

                    {/* Component-Level Local Controls */}
                    <div className="flex items-center gap-2">
                      <CustomDropdown<'both' | 'ingested' | 'verified'>
                        value={trendChartSeries}
                        onChange={val => setTrendChartSeries(val)}
                        options={[
                          { value: 'both', label: 'Ingested vs. Verified' },
                          { value: 'ingested', label: 'Captures Ingested Only' },
                          { value: 'verified', label: 'Verified Records Only' }
                        ]}
                        size="md"
                        ariaLabel="Filter Chart Series"
                      />
                      <button
                        onClick={handleExportCsv}
                        className="h-9 w-9 rounded-xl bg-[#f5f8fc] dark:bg-[#1c2433] text-[#42556d] dark:text-[#94a3b8] hover:text-[#2563eb] dark:hover:text-[#60a5fa] flex items-center justify-center transition-colors shrink-0"
                        title="Download Trend CSV"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Rule 6: Card-Level Error Boundary Isolation */}
                  {trendCardError ? (
                    <div className="my-6 p-6 rounded-xl border border-rose-500/30 bg-rose-500/5 text-center space-y-2">
                      <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400 mx-auto" />
                      <div className="text-xs font-semibold text-[#132030] dark:text-white">
                        Telemetry Series Stream Interrupted
                      </div>
                      <p className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] max-w-md mx-auto">
                        Card-level error boundary isolated this failure so the rest of the registrar console remains operational.
                      </p>
                      <button
                        onClick={() => setTrendCardError(false)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-medium"
                      >
                        Retry Card Stream
                      </button>
                    </div>
                  ) : (
                    <div className="pt-4 flex flex-col gap-3">
                      {/* SVG Time-Series Line/Area Chart with Zero Baseline */}
                      <div className="w-full overflow-hidden">
                        <svg
                          viewBox="0 0 920 220"
                          className="w-full h-auto max-h-60 sm:max-h-64 block"
                          preserveAspectRatio="xMidYMid meet"
                        >
                          <defs>
                            <linearGradient id="ingestedGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
                              <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>

                          {/* Horizontal Y-Axis Gridlines Starting Strictly at 0 */}
                          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                            const y = 170 - ratio * 140;
                            const val = Math.round(ratio * maxY);
                            return (
                              <g key={idx}>
                                <line
                                  x1="52"
                                  y1={y}
                                  x2="890"
                                  y2={y}
                                  stroke={darkMode ? '#1e2636' : '#dde7f4'}
                                  strokeWidth="1"
                                />
                                <text
                                  x="42"
                                  y={y + 3.5}
                                  textAnchor="end"
                                  fontSize="10"
                                  fontFamily="Geist Mono, monospace"
                                  fill={darkMode ? '#64748b' : '#647892'}
                                >
                                  {val}
                                </text>
                              </g>
                            );
                          })}

                          {/* Target SLA Benchmark Line */}
                          <line
                            x1="52"
                            y1={170 - 0.68 * 140}
                            x2="890"
                            y2={170 - 0.68 * 140}
                            stroke={darkMode ? '#94a3b8' : '#64748b'}
                            strokeWidth="1"
                            strokeDasharray="4 4"
                            opacity={Math.min(velocityChartProgress * 1.5, 1)}
                          />
                          <text
                            x="890"
                            y={170 - 0.68 * 140 - 6}
                            textAnchor="end"
                            fontSize="9"
                            fontFamily="Geist Mono, monospace"
                            fill={darkMode ? '#94a3b8' : '#586c85'}
                            opacity={Math.min(velocityChartProgress * 1.5, 1)}
                          >
                            Target Benchmark ({Math.round(maxY * 0.68)}/wk)
                          </text>

                          {/* Ingested Captures Area + Line (Neutral Primary Blue) */}
                          {(trendChartSeries === 'both' || trendChartSeries === 'ingested') && (() => {
                            const startX = 85;
                            const stepX = (860 - 85) / Math.max(timeSeriesPoints.length - 1, 1);
                            const coords = timeSeriesPoints.map((pt, i) => {
                              const x = startX + i * stepX;
                              const y = 170 - (pt.ingested / maxY) * 140 * velocityChartProgress;
                              return { x, y, ...pt };
                            });
                            const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
                            const areaPath = `${linePath} L ${coords[coords.length - 1].x} 170 L ${coords[0].x} 170 Z`;
                            return (
                              <g>
                                <path d={areaPath} fill="url(#ingestedGrad)" />
                                <path d={linePath} fill="none" stroke="#2563eb" strokeWidth="2.2" />
                                {coords.map((c, i) => (
                                  <circle
                                    key={i}
                                    cx={c.x}
                                    cy={c.y}
                                    r={4 * Math.min(velocityChartProgress * 1.3, 1)}
                                    fill="#2563eb"
                                    stroke={darkMode ? '#151b26' : '#ffffff'}
                                    strokeWidth="1.5"
                                  />
                                ))}
                              </g>
                            );
                          })()}

                          {/* Verified Records Line (Semantic Emerald for Positive Completion) */}
                          {(trendChartSeries === 'both' || trendChartSeries === 'verified') && (() => {
                            const startX = 85;
                            const stepX = (860 - 85) / Math.max(timeSeriesPoints.length - 1, 1);
                            const coords = timeSeriesPoints.map((pt, i) => {
                              const x = startX + i * stepX;
                              const y = 170 - (pt.verified / maxY) * 140 * velocityChartProgress;
                              return { x, y, ...pt };
                            });
                            const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
                            return (
                              <g>
                                <path d={linePath} fill="none" stroke="#10b981" strokeWidth="2.2" />
                                {coords.map((c, i) => (
                                  <circle
                                    key={i}
                                    cx={c.x}
                                    cy={c.y}
                                    r={4 * Math.min(velocityChartProgress * 1.3, 1)}
                                    fill="#10b981"
                                    stroke={darkMode ? '#151b26' : '#ffffff'}
                                    strokeWidth="1.5"
                                  />
                                ))}
                              </g>
                            );
                          })()}

                          {/* X-Axis Period Labels */}
                          {timeSeriesPoints.map((pt, i) => {
                            const startX = 85;
                            const stepX = (860 - 85) / Math.max(timeSeriesPoints.length - 1, 1);
                            const x = startX + i * stepX;
                            return (
                              <text
                                key={pt.period}
                                x={x}
                                y="198"
                                textAnchor="middle"
                                fontSize="11"
                                fontWeight="500"
                                fontFamily="Geist Mono, monospace"
                                fill={darkMode ? '#8b9bb4' : '#586c85'}
                              >
                                {pt.period}
                              </text>
                            );
                          })}
                        </svg>
                      </div>

                      {/* Legend & Benchmark Summary Footer */}
                      <div className="pt-3.5 mt-1 border-t border-[#e6eef8] dark:border-[#222b3b] flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-5">
                          <span className="flex items-center gap-2 text-[#2c3e55] dark:text-[#cbd5e1] font-medium">
                            <span className="w-2.5 h-2.5 rounded-xs bg-[#2563eb] shrink-0" />
                            <span>Captures Ingested</span>
                          </span>
                          <span className="flex items-center gap-2 text-[#2c3e55] dark:text-[#cbd5e1] font-medium">
                            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 shrink-0" />
                            <span>Verified &amp; Published</span>
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{(94.2 * (velocityChartProgress || 0)).toFixed(1)}% verification completion rate ({rangeLabel})</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* ==================== CENTERED MODAL: DECEASED INFORMATION INSPECTOR ==================== */}
                {drawerOcrTask && (
                  <div
                    className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-150"
                    onClick={() => setDrawerOcrTask(null)}
                  >
                    <div
                      onClick={e => e.stopPropagation()}
                      role="dialog"
                      aria-modal="true"
                      className="w-full max-w-xl max-h-[90vh] bg-white dark:bg-[#151b26] rounded-2xl border border-[#cbd8ea] dark:border-[#232c3d] p-6 flex flex-col justify-between shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
                    >
                      {/* Modal Header */}
                      <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#dde7f4] dark:border-[#222b3b] shrink-0">
                        <div>
                          <span className="text-[11px] font-mono uppercase tracking-wider text-[#2563eb] dark:text-[#60a5fa] font-semibold">
                            Deceased Information Inspector
                          </span>
                          <h3 className="text-base sm:text-lg font-bold text-[#132030] dark:text-white mt-0.5">
                            {drawerOcrTask.suggested_name || drawerOcrTask.filename}
                          </h3>
                          <p className="text-xs font-mono tabular-nums text-[#586c85] dark:text-[#8b9bb4]">
                            {drawerOcrTask.filename} · Ingested {drawerOcrTask.created_at}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDrawerOcrTask(null)}
                          className="p-1.5 rounded-lg text-[#586c85] hover:text-[#132030] dark:hover:text-white hover:bg-[#eef4fb] dark:hover:bg-[#1e2636] transition-colors"
                          title="Close modal"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Modal Content - Scrollable */}
                      <div className="flex-1 overflow-y-auto custom-scroll pr-1 py-4 space-y-4">
                        <div className="relative rounded-xl overflow-hidden border border-[#cbd8ea] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] max-h-60 flex items-center justify-center">
                          <img
                            src={resolveApiUrl(drawerOcrTask.image_url)}
                            alt={drawerOcrTask.suggested_name}
                            referrerPolicy="no-referrer"
                            className="w-full h-56 object-contain"
                          />
                          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded text-[10px] font-mono bg-black/60 text-white backdrop-blur-xs">
                            PaddleOCR Capture
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="p-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#222b3b]">
                            <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] font-medium">Confidence Score</div>
                            <div
                              className={`text-sm font-mono tabular-nums font-bold mt-1 ${
                                drawerOcrTask.confidence_score >= 90
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {drawerOcrTask.confidence_score.toFixed(1)}% (SLA ≥92%)
                            </div>
                          </div>
                          <div className="p-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#222b3b]">
                            <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] font-medium">Lifespan Dates</div>
                            <div className="text-xs font-mono tabular-nums font-semibold text-[#132030] dark:text-white mt-1">
                              {drawerOcrTask.suggested_birth_date || 'Unknown'} → {drawerOcrTask.suggested_death_date || 'Unknown'}
                            </div>
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#222b3b] space-y-1">
                          <div className="text-[11px] font-medium text-[#586c85] dark:text-[#8b9bb4]">
                            Extracted Inscription / Epitaph
                          </div>
                          <p className="text-xs font-mono text-[#132030] dark:text-[#e2e8f0] italic leading-relaxed">
                            "{drawerOcrTask.suggested_epitaph || 'No epitaph extracted'}"
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="p-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#222b3b] space-y-1">
                            <div className="text-[11px] font-medium text-[#586c85] dark:text-[#8b9bb4]">
                              Cemetery Facility
                            </div>
                            <p className="text-xs font-semibold text-[#132030] dark:text-[#e2e8f0] truncate">
                              {drawerOcrTask.cemetery_name || 'Cabadbaran Memorial Garden'}
                            </p>
                          </div>
                          <div className="p-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#222b3b] space-y-1">
                            <div className="text-[11px] font-medium text-[#586c85] dark:text-[#8b9bb4]">
                              WGS84 GPS Coordinates
                            </div>
                            <p className="text-xs font-mono tabular-nums text-[#132030] dark:text-[#e2e8f0]">
                              {drawerOcrTask.latitude}° N, {drawerOcrTask.longitude}° E
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Modal Footer Actions */}
                      <div className="pt-4 border-t border-[#dde7f4] dark:border-[#222b3b] flex items-center justify-end gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDrawerOcrTask(null)}
                          className="px-4 py-2.5 rounded-xl text-xs font-medium text-[#586c85] dark:text-[#8b9bb4] hover:bg-[#eef4fb] dark:hover:bg-[#1e2636] transition-colors"
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const id = drawerOcrTask.id;
                            setDrawerOcrTask(null);
                            setSelectedOcrId(id);
                            setActiveTab('ocr');
                          }}
                          className="px-5 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium transition-colors shadow-xs"
                        >
                          Open in Full Image Process →
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ==================== TAB 2: PADDLE-OCR WORKBENCH STUDIO ==================== */}
          {activeTab === 'ocr' && (
            <div className="space-y-6 w-full">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#cbd8ea] dark:border-[#1e2636]">
                <div>
                  <h2 className="text-base font-semibold text-[#132030] dark:text-white">
                    PaddleOCR Tombstone Data Extraction &amp; Verification Studio
                  </h2>
                  <p className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                    Automated text extraction, orientation correction, and inscription verification
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <label className="px-3.5 py-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-xs">
                    <Upload
                      className="w-3.5 h-3.5 text-white stroke-white shrink-0"
                      data-icon="white"
                      data-preserve-color="true"
                      style={{ color: '#ffffff', stroke: '#ffffff', opacity: 1 }}
                    />
                    <span>Upload Tombstone Photo</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleUploadTombstoneFile} />
                  </label>
                </div>
              </div>

              {!activeOcrTask ? (
                <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-10 text-center space-y-3">
                  <ScanText className="w-8 h-8 text-[#2563eb] mx-auto" />
                  <div className="text-sm font-semibold text-[#132030] dark:text-white">
                    No Tombstone Captures in the Queue Yet
                  </div>
                  <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] max-w-md mx-auto">
                    Upload a tombstone photo above to run PaddleOCR inscription extraction and commit verified records to the database.
                  </p>
                </div>
              ) : (
                <>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  {/* Column 1 (4 cols): Field Tombstone Image with PaddleOCR Bounding Boxes */}
                  <div className="lg:col-span-4 h-full rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 flex flex-col justify-between gap-4">
                    <div className="pb-3 border-b border-[#dde7f4] dark:border-[#222b3b] flex items-center justify-between min-h-[52px]">
                      <div>
                        <span className="text-sm font-semibold text-[#132030] dark:text-white block">
                          Field Capture Preview
                        </span>
                        <span className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                          High-resolution field photo
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={handleZoomOut}
                          className="p-1 rounded-lg hover:bg-[#eef4fb] dark:hover:bg-[#1e2636] transition-colors"
                          title="Zoom Out"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={handleResetZoom}
                          className="font-mono text-[11px] tabular-nums px-1 hover:text-[#2563eb] transition-colors cursor-pointer"
                          title="Click to reset zoom (100%)"
                        >
                          {Math.round(imageZoom * 100)}%
                        </button>
                        <button
                          onClick={handleZoomIn}
                          className="p-1 rounded-lg hover:bg-[#eef4fb] dark:hover:bg-[#1e2636] transition-colors"
                          title="Zoom In"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div
                      ref={imageContainerRef}
                      onMouseDown={handleImageMouseDown}
                      onTouchStart={handleTouchStart}
                      onTouchMove={handleTouchMove}
                      onTouchEnd={handleTouchEnd}
                      onTouchCancel={handleTouchEnd}
                      className={`relative rounded-xl overflow-hidden bg-[#0f172a] aspect-[4/3] border border-[#cbd8ea] dark:border-[#252f42] flex-1 min-h-[220px] select-none ${
                        imageZoom > 1 ? (isDraggingImage ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
                      }`}
                    >
                      <div
                        className="w-full h-full relative"
                        style={{
                          transform: `translate(${imagePan.x}px, ${imagePan.y}px) scale(${imageZoom})`,
                          transformOrigin: 'center center',
                          transition: isDraggingImage ? 'none' : 'transform 150ms ease-out',
                        }}
                      >
                        <img
                          src={resolveApiUrl(activeOcrTask.image_url)}
                          alt={activeOcrTask.filename}
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="w-full h-full object-cover pointer-events-none select-none"
                        />
                      </div>
                      {imageZoom > 1 && (
                        <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-[10px] text-white/90 pointer-events-none flex items-center gap-1 font-sans">
                          <Move className="w-2.5 h-2.5" />
                          <span>Drag to pan</span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-3 pt-2 border-t border-[#dde7f4] dark:border-[#222b3b]">
                      <div className="text-xs space-y-1 text-[#586c85] dark:text-[#8b9bb4] font-mono tabular-nums">
                        <div className="flex justify-between">
                          <span>File:</span>
                          <span className="text-[#132030] dark:text-white truncate max-w-[200px]">
                            {activeOcrTask.filename}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Angle Cls:</span>
                          <span className="text-emerald-700 dark:text-emerald-400">
                            {activeOcrTask.angle_classification}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>GPS Telemetry:</span>
                          <span className="text-[#132030] dark:text-white">
                            {activeOcrTask.latitude}° N, {activeOcrTask.longitude}° E
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Column 2 (4 cols): Raw Text Output & Confidence Metrics */}
                  <div className="lg:col-span-4 h-full rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 flex flex-col justify-between gap-4">
                    <div className="pb-3 border-b border-[#dde7f4] dark:border-[#222b3b] flex items-center justify-between min-h-[52px]">
                      <div>
                        <span className="text-sm font-semibold text-[#132030] dark:text-white block">
                          Text Output
                        </span>
                        <span className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                          {activeOcrTask.ocr_engine?.replace(/\s*\(local,\s*offline\)/gi, '')}
                        </span>
                      </div>
                    </div>

                    <textarea
                      value={ocrForm.raw_text}
                      onChange={e => updateOcrField('raw_text', e.target.value)}
                      rows={10}
                      className="w-full flex-1 p-3.5 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2563eb] resize-none"
                    />

                    <div className="space-y-2.5 pt-3 border-t border-[#dde7f4] dark:border-[#222b3b]">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#586c85] dark:text-[#8b9bb4]">Overall OCR Confidence</span>
                        <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {activeOcrTask.confidence_score.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#dde8f6] dark:bg-[#1e2636] overflow-hidden">
                        <div
                          className="h-full bg-[#2563eb] rounded-full transition-all"
                          style={{ width: `${Math.min(100, activeOcrTask.confidence_score)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] leading-normal">
                        Raw OCR text tokens extracted upon receiving capture from mobile staff.
                      </p>
                    </div>
                  </div>

                  {/* Column 3 (4 cols): Database Verification & Commit Form */}
                  <div className="lg:col-span-4 h-full rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 flex flex-col justify-between gap-4">
                    <div className="pb-3 border-b border-[#dde7f4] dark:border-[#222b3b] space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h3 className="text-sm font-semibold text-[#132030] dark:text-white truncate">
                            Verify and Confirm
                          </h3>
                          {activeOcrTask.status === 'Verified' ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold whitespace-nowrap shrink-0">
                              Verified
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-semibold whitespace-nowrap shrink-0">
                              Pending Review
                            </span>
                          )}
                        </div>

                        {/* Saving & Saved Confirmation Badge (persists after save) */}
                        <div className="shrink-0 flex items-center">
                          {ocrSaveStatus === 'saving' && (
                            <span
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-semibold whitespace-nowrap shrink-0 animate-pulse"
                              title="Saving data to database..."
                            >
                              <RefreshCw className="w-3 h-3 animate-spin shrink-0" />
                              <span>Saving...</span>
                            </span>
                          )}
                          {ocrSaveStatus === 'saved' && (
                            <span
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-blue-500/10 text-[#2563eb] dark:text-[#60a5fa] text-[11px] font-semibold whitespace-nowrap shrink-0 animate-in fade-in duration-200"
                              title="Data successfully saved to database"
                            >
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              <span>Saved</span>
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                        Confirm extracted fields and link to cemetery facility
                      </p>
                    </div>

                    <form onSubmit={handleVerifyAndSaveOcr} className="flex-1 flex flex-col justify-between space-y-3.5">
                      <div className="space-y-3">
                        {/* Honorific Prefix (Academic & Professional) */}
                        <div>
                          <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                            Honorific Prefix (Academic / Professional)
                          </label>
                          <CustomDropdown<string>
                            value={ocrForm.prefix}
                            onChange={val => updateOcrField('prefix', val)}
                            options={[
                              { value: '', label: 'None (No Prefix)' },
                              ...HONORIFIC_PREFIXES.map(p => ({ value: p, label: p }))
                            ]}
                            placeholder="Select honorific prefix..."
                            fullWidth
                            searchable
                            size="md"
                            ariaLabel="Honorific Prefix"
                          />
                        </div>

                        {/* Row 1: First Name & Surname */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                              First Name
                            </label>
                            <input
                              type="text"
                              value={ocrForm.first_name}
                              onChange={e => updateOcrField('first_name', e.target.value)}
                              placeholder="e.g. Juan"
                              autoCapitalize="words"
                              className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                              Surname
                            </label>
                            <input
                              type="text"
                              value={ocrForm.surname}
                              onChange={e => updateOcrField('surname', e.target.value)}
                              placeholder="e.g. Dela Cruz"
                              autoCapitalize="words"
                              className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                            />
                          </div>
                        </div>

                        {/* Row 2: Middle Initial & Suffix */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                              Middle Initial
                            </label>
                            <input
                              type="text"
                              maxLength={10}
                              value={ocrForm.middle_initial}
                              onChange={e => updateOcrField('middle_initial', e.target.value)}
                              placeholder="e.g. M."
                              className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                              Suffix
                            </label>
                            <input
                              type="text"
                              maxLength={15}
                              value={ocrForm.suffix}
                              onChange={e => updateOcrField('suffix', e.target.value)}
                              placeholder="e.g. Jr., III"
                              className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                            />
                          </div>
                        </div>

                        {/* Row 3: Birth Date & Death Date */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                              Birth Date
                            </label>
                            <input
                              type="date"
                              value={ocrForm.birth_date}
                              onChange={e => updateOcrField('birth_date', e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                              Death Date
                            </label>
                            <input
                              type="date"
                              value={ocrForm.death_date}
                              onChange={e => updateOcrField('death_date', e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                            />
                          </div>
                        </div>

                        {/* Field: Cemetery Facility */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1]">
                              Cemetery Facility
                            </label>
                            {cemeteries.length === 0 && (
                              <button
                                type="button"
                                onClick={() => setActiveTab('map')}
                                className="text-[10px] text-[#2563eb] dark:text-[#60a5fa] hover:underline"
                              >
                                + Create in Map
                              </button>
                            )}
                          </div>
                          <CustomDropdown
                            value={ocrForm.cemetery_name}
                            onChange={val => updateOcrField('cemetery_name', val)}
                            options={
                              cemeteries.length === 0
                                ? [{ value: '', label: 'No cemetery found in Cemetery Map' }]
                                : cemeteries.map(c => ({ value: c.name, label: c.name }))
                            }
                            fullWidth
                            size="lg"
                            placeholder="Select cemetery..."
                            className="bg-[#f5f8fc] dark:bg-[#101520]"
                          />
                          {cemeteries.length === 0 && (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">
                              No cemeteries in Cemetery Map. Go to Cemetery Map to create one.
                            </p>
                          )}
                        </div>

                        {/* Row 5: Inscribed Epitaph / Notes */}
                        <div>
                          <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                            Inscribed Epitaph / Notes
                          </label>
                          <textarea
                            rows={2}
                            value={ocrForm.epitaph}
                            onChange={e => updateOcrField('epitaph', e.target.value)}
                            placeholder="e.g. Your memories will remain in our hearts"
                            className="w-full px-3.5 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs italic focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                          />
                        </div>

                        {/* Row 6: GPS Coordinates */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                              GPS Latitude
                            </label>
                            <input
                              type="number"
                              step="0.000001"
                              value={ocrForm.latitude}
                              onChange={e => updateOcrField('latitude', Number(e.target.value))}
                              className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                              GPS Longitude
                            </label>
                            <input
                              type="number"
                              step="0.000001"
                              value={ocrForm.longitude}
                              onChange={e => updateOcrField('longitude', Number(e.target.value))}
                              className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Row 7: Action Buttons (Save as Pending & Approve and Publish) */}
                      <div className="pt-3 border-t border-[#dde7f4] dark:border-[#222b3b]">
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={handleSaveOcrPending}
                            className="w-full py-2.5 px-3 rounded-xl bg-[#2563eb]/10 hover:bg-[#2563eb]/20 text-[#2563eb] dark:text-[#60a5fa] font-semibold text-xs transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-2xs"
                            title="Save details as pending review without publishing live yet"
                          >
                            <CheckCircle2
                              className="w-4 h-4 shrink-0 text-[#2563eb] dark:text-[#60a5fa]"
                              data-icon="pending-blue"
                              data-preserve-color="true"
                            />
                            <span className="truncate">Save as Pending</span>
                          </button>
                          <button
                            type="submit"
                            className="w-full py-2.5 px-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            title="Verify details and publish record live to public master directory"
                          >
                            <Check
                              color="#ffffff"
                              stroke="#ffffff"
                              className="w-4 h-4 !text-white !stroke-white shrink-0"
                              data-icon="white"
                              data-preserve-color="true"
                              style={{ color: '#ffffff', stroke: '#ffffff', opacity: 1 }}
                            />
                            <span className="truncate text-white">Approve &amp; Publish</span>
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>
                </div>

                {/* Beneath the 3-Column Div: Select Capture from Field Queue (List View) */}
                <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#dde7f4] dark:border-[#222b3b]">
                    <div className="text-xs font-semibold text-[#132030] dark:text-white">
                      Select Capture from Field Queue ({filteredOcrTasks.length})
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Items to Display Dropdown: 10, 50, 100 */}
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-[#586c85] dark:text-[#8b9bb4] font-medium hidden sm:inline">Show:</span>
                        <CustomDropdown<string>
                          value={String(ocrQueueLimit)}
                          onChange={val => {
                            setOcrQueueLimit(Number(val));
                            setOcrQueuePage(1);
                          }}
                          options={[
                            { value: '10', label: '10' },
                            { value: '50', label: '50' },
                            { value: '100', label: '100' }
                          ]}
                          size="sm"
                          className="!h-8 !w-20 !text-xs !px-2.5 font-medium rounded-lg"
                          menuClassName="min-w-[80px] right-0 left-auto"
                          ariaLabel="Select items to display"
                        />
                      </div>

                      {/* Status Filter Pills Inline */}
                      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#dfe9f5] dark:bg-[#161c28]">
                        {(
                          [
                            { id: 'ALL', label: 'All Statuses' },
                            { id: 'VERIFIED', label: 'Verified & Published' },
                            { id: 'PENDING', label: 'Pending Review' }
                          ] as const
                        ).map(st => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => {
                              setOcrQueueStatusFilter(st.id);
                              setOcrQueuePage(1);
                            }}
                            className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${ ocrQueueStatusFilter === st.id ?'bg-white dark:bg-[#20293a] text-[#132030] dark:text-white shadow-xs'
                                : 'text-[#586c85] dark:text-[#8b9bb4] hover:text-[#132030] dark:hover:text-white'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Fixed Size Scrollable List Container for 10, 50, 100 items */}
                  <div className="divide-y divide-[#dde7f4] dark:divide-[#222b3b] max-h-[580px] overflow-y-auto custom-scroll">
                    {paginatedOcrTasks.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#586c85] dark:text-[#8b9bb4]">
                        No capture tasks match the selected status filter.
                      </div>
                    ) : (
                      paginatedOcrTasks.map(item => {
                        const isSelected = activeOcrTask ? item.id === activeOcrTask.id : false;
                        return (
                          <div
                            key={item.id}
                            onClick={() => setSelectedOcrId(item.id)}
                            role="button"
                            tabIndex={0}
                            className={`w-full flex items-center justify-between gap-4 px-4 py-4.5 transition-colors cursor-pointer border-l-4 ${
                              isSelected
                                ? 'border-l-[#2563eb] dark:border-l-[#60a5fa] bg-transparent'
                                : 'border-l-transparent hover:bg-[#f8fafc]/70 dark:hover:bg-[#161f2e]/50'
                            }`}
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <img
                                src={resolveApiUrl(item.image_url)}
                                alt={item.suggested_name}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-lg object-cover border border-[#cbd8ea] dark:border-[#2a3447] shrink-0"
                              />
                              <div className="min-w-0">
                                <div className={`text-xs font-semibold truncate ${
                                  isSelected ? 'text-[#2563eb] dark:text-[#60a5fa]' : 'text-[#132030] dark:text-white'
                                }`}>
                                  {item.suggested_name || item.filename}
                                </div>
                                <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] font-mono tabular-nums truncate mt-0.5">
                                  {item.filename} · {item.created_at}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                  {item.confidence_score.toFixed(1)}%
                                </span>
                                <span
                                  className={`px-2.5 py-0.5 rounded text-[11px] font-sans font-medium ${
                                    item.status === 'Verified'
                                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                      : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                  }`}
                                >
                                  {item.status}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteOcrTask(item.id, item.suggested_name || item.filename);
                                }}
                                className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                title="Permanently Delete Capture"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Footer with display count and page navigation */}
                  <div className="pt-3 border-t border-[#dde7f4] dark:border-[#222b3b] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-[11px] font-mono tabular-nums text-[#586c85] dark:text-[#8b9bb4]">
                      Showing {filteredOcrTasks.length === 0 ? 0 : (safeOcrQueuePage - 1) * ocrQueueLimit + 1}–
                      {Math.min(safeOcrQueuePage * ocrQueueLimit, filteredOcrTasks.length)} of {filteredOcrTasks.length} captures
                    </div>

                    {totalOcrQueuePages > 1 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safeOcrQueuePage <= 1}
                          onClick={() => setOcrQueuePage(p => Math.max(1, p - 1))}
                          className="px-2.5 py-1 rounded-lg disabled:opacity-40 text-xs font-medium text-[#132030] dark:text-white hover:bg-[#eef4fb] dark:hover:bg-[#1a2230] transition-colors"
                        >
                          Prev
                        </button>
                        <span className="font-mono tabular-nums text-xs px-2 text-[#586c85] dark:text-[#8b9bb4]">
                          Page {safeOcrQueuePage} of {totalOcrQueuePages}
                        </span>
                        <button
                          type="button"
                          disabled={safeOcrQueuePage >= totalOcrQueuePages}
                          onClick={() => setOcrQueuePage(p => Math.min(totalOcrQueuePages, p + 1))}
                          className="px-2.5 py-1 rounded-lg disabled:opacity-40 text-xs font-medium text-[#132030] dark:text-white hover:bg-[#eef4fb] dark:hover:bg-[#1a2230] transition-colors"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                </>
              )}
            </div>
          )}

          {/* ==================== TAB 3: DECEASED MASTER DIRECTORY ==================== */}
          {activeTab === 'records' && (
            <div className="space-y-6 w-full">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#cbd8ea] dark:border-[#1e2636]">
                <div>
                  <h2 className="text-base font-semibold text-[#132030] dark:text-white">
                    Deceased Master Directory ({filteredRecords.length})
                  </h2>
                  <p className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                    Search, edit, batch import, or export official cemetery burial records
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => setImportModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#fafcff] dark:bg-[#151b26] text-xs font-medium flex items-center gap-1.5"
                  >
                    <FileUp className="w-3.5 h-3.5 text-[#2563eb]" />
                    <span>Import CSV</span>
                  </button>
                  <button
                    onClick={handleExportCsv}
                    className="px-3.5 py-2 rounded-xl bg-[#fafcff] dark:bg-[#151b26] text-xs font-medium flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {/* Search & Status Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[260px]">
                  <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-[#647892]" />
                  <input
                    type="text"
                    value={recordSearch}
                    onChange={e => setRecordSearch(e.target.value)}
                    placeholder="Filter by deceased name or cemetery..."
                    autoCapitalize="sentences"
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#252f42] bg-[#fafcff] dark:bg-[#151b26] text-xs text-[#132030] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                  />
                </div>

                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#dfe9f5] dark:bg-[#161c28]">
                  {(
                    [
                      { id: 'ALL', label: 'All Statuses' },
                      { id: 'VERIFIED', label: 'Verified & Published' },
                      { id: 'PENDING', label: 'Pending Review' }
                    ] as const
                  ).map(st => (
                    <button
                      key={st.id}
                      onClick={() => setStatusFilter(st.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${ statusFilter === st.id ?'bg-[#fafcff] dark:bg-[#2563eb] text-[#132030] dark:text-white shadow-xs'
                          : 'text-[#4a5e78] dark:text-[#94a3b8]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Master Data Table Container */}
              <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] overflow-hidden">
                {/* Mobile Responsive Cards (< 768px Viewports) */}
                <div className="md:hidden divide-y divide-[#e6eef8] dark:divide-[#1e2636]">
                  {filteredRecords.length === 0 ? (
                    <div className="py-8 px-4 text-center text-xs text-[#586c85] dark:text-[#8b9bb4]">
                      No deceased records in the database yet. Click <strong>Import CSV</strong> above to add data.
                    </div>
                  ) : (
                    filteredRecords.map(rec => (
                      <div
                        key={rec.id}
                        onClick={() => openDeceasedDetailModal(rec)}
                        className="p-4 space-y-2.5 hover:bg-[#eef4fb] dark:hover:bg-[#1a2230] transition-colors cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={resolveApiUrl(rec.tombstone_image_url)}
                              alt={rec.full_name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-12 rounded-lg object-cover border border-[#cbd8ea] dark:border-[#2a3447] shrink-0"
                            />
                            <div className="min-w-0">
                              <h4 className="font-semibold text-sm text-[#132030] dark:text-white truncate">
                                {rec.prefix && !rec.full_name?.toLowerCase().startsWith(rec.prefix.toLowerCase()) ? `${rec.prefix} ${rec.full_name}` : rec.full_name}
                              </h4>
                              <p className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] truncate">
                                {rec.epitaph || 'No inscription epitaph'}
                              </p>
                              <div className="font-mono text-[11px] text-[#2c3e55] dark:text-[#cbd5e1] mt-0.5">
                                {rec.birth_date} — {rec.death_date}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 whitespace-nowrap ${
                              rec.status === 'Verified & Published'
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {rec.status}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#e6eef8]/60 dark:border-[#1e2636]/60 text-xs">
                          <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">
                            <span>{rec.cemetery_name}</span> · <span className="font-mono">{rec.latitude.toFixed(4)}°, {rec.longitude.toFixed(4)}°</span>
                          </div>

                          <div className="flex items-center gap-1.5 ml-auto">
                            <button
                              onClick={e => {
                                e.stopPropagation();
                                openEditRecordModal(rec);
                              }}
                              className="p-2 rounded-lg text-[#586c85] dark:text-[#8b9bb4] hover:bg-[#2563eb]/10 active:scale-95 transition-all"
                              title="Edit"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={e => {
                                e.stopPropagation();
                                handleDeleteRecord(rec.id, rec.full_name);
                              }}
                              className="p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 active:scale-95 transition-all"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop / Tablet Master Data Table (>= 768px Viewports) */}
                <div className="hidden md:block overflow-x-auto table-scroll-container">
                  <table className="w-full text-left border-collapse min-w-[920px]">
                    <thead>
                      <tr className="text-[11px] font-medium text-[#586c85] dark:text-[#8b9bb4] border-b border-[#dde7f4] dark:border-[#222b3b] bg-[#f2f7fd] dark:bg-[#111621] whitespace-nowrap">
                        <th className="py-3.5 px-4">Deceased Person</th>
                        <th className="py-3.5 px-4">Lifespan</th>
                        <th className="py-3.5 px-4">Cemetery</th>
                        <th className="py-3.5 px-4">GPS Coordinates</th>
                        <th className="py-3.5 px-4">Verified By</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e6eef8] dark:divide-[#1e2636] text-xs">
                      {filteredRecords.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 px-4 text-center text-xs text-[#586c85] dark:text-[#8b9bb4]">
                            No deceased records in the database yet. Click <strong>Import CSV</strong> above to add data.
                          </td>
                        </tr>
                      ) : (
                        filteredRecords.map(rec => (
                          <tr
                            key={rec.id}
                            onClick={() => openDeceasedDetailModal(rec)}
                            className="hover:bg-[#eef4fb] dark:hover:bg-[#1a2230] transition-colors cursor-pointer"
                          >
                            <td className="py-3.5 px-4 align-middle">
                              <div className="flex items-center gap-3">
                                <img
                                  src={resolveApiUrl(rec.tombstone_image_url)}
                                  alt={rec.full_name}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-11 rounded-lg object-cover border border-[#cbd8ea] dark:border-[#2a3447] shrink-0"
                                />
                                <div>
                                  <div className="font-semibold text-[#132030] dark:text-white">
                                    {rec.prefix && !rec.full_name?.toLowerCase().startsWith(rec.prefix.toLowerCase()) ? `${rec.prefix} ${rec.full_name}` : rec.full_name}
                                  </div>
                                  <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] truncate max-w-[220px]">
                                    {rec.epitaph}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-[#2c3e55] dark:text-[#cbd5e1] whitespace-nowrap align-middle">
                              {rec.birth_date} · {rec.death_date}
                            </td>
                            <td className="py-3.5 px-4 align-middle">
                              <div className="font-medium text-[#132030] dark:text-white">
                                {rec.cemetery_name}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-[11px] text-[#586c85] dark:text-[#8b9bb4] whitespace-nowrap align-middle">
                              {rec.latitude.toFixed(5)}° N, {rec.longitude.toFixed(5)}° E
                            </td>
                            <td className="py-3.5 px-4 text-[#42556d] dark:text-[#94a3b8] whitespace-nowrap align-middle">
                              {rec.verified_by}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                              <span
                                className={`font-medium ${
                                  rec.status === 'Verified & Published'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {rec.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap align-middle">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  onClick={e => {
                                    e.stopPropagation();
                                    openEditRecordModal(rec);
                                  }}
                                  className="p-1.5 rounded-lg text-[#586c85] hover:text-[#2563eb] dark:text-[#8b9bb4] dark:hover:text-[#60a5fa] hover:bg-[#2563eb]/10 transition-colors"
                                  title={`Edit Record: ${rec.full_name}`}
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={e => {
                                    e.stopPropagation();
                                    handleDeleteRecord(rec.id, rec.full_name);
                                  }}
                                  className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                  title="Delete Record"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: CEMETERY MAP ==================== */}
          {activeTab === 'map' && (
            <div className="space-y-6 w-full">
              {/* 1. TOP GOOGLE MAP OF CABADBARAN CITY */}
              <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] overflow-hidden shadow-xs relative">
                <div className="relative h-[340px] sm:h-[420px] lg:h-[500px] w-full bg-[#e5e3df] dark:bg-[#141c28]">
                  <OfflineMap
                    title="Cabadbaran Memorial Garden Map"
                    center={mapFocusCenter}
                    zoom={16}
                    markers={plotMapMarkers}
                    selectedId={selectedCemeteryId ? `cem:${selectedCemeteryId}` : selectedMarkerId}
                    satellite={mapSatellite}
                    onMarkerClick={handleMapMarkerClick}
                    className="w-full h-full"
                    navigationRoute={
                      activeNavigation
                        ? {
                            origin: activeNavigation.origin,
                            destination: activeNavigation.destination,
                            originLabel: activeNavigation.isSimulatedOrigin ? 'Cabadbaran Memorial Garden Entrance' : 'My Exact Location',
                            destLabel: `${activeNavigation.deceasedName}`
                          }
                        : null
                    }
                  />

                  {/* Re-Center / Default View Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCemeteryId('');
                      setSelectedMarkerId('');
                      setMapFocusQuery('9.090970481146158,125.54153058220292+(Cabadbaran+City)');
                    }}
                    className="absolute top-4 right-4 z-[400] px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#151b26]/95 backdrop-blur-md text-xs font-medium text-[#132030] dark:text-white shadow-md hover:bg-[#f0f6ff] dark:hover:bg-[#1e2636] flex items-center gap-1.5 transition-colors"
                    title="Default View: 9.090970, 125.541531"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#2563eb]" />
                    <span>Default View</span>
                  </button>

                  {/* Active Navigation Turn-by-Turn Guidance Overlay */}
                  {activeNavigation && (
                    <div className="absolute top-4 left-4 right-4 sm:left-4 sm:right-auto sm:max-w-sm z-[500] p-3.5 rounded-2xl bg-white/95 dark:bg-[#151b26]/95 backdrop-blur-md border border-[#2563eb]/40 shadow-2xl space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-[#2563eb] text-white flex items-center justify-center shrink-0 shadow-xs">
                            <Navigation className="w-4 h-4 animate-pulse" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold text-[#2563eb] dark:text-[#60a5fa] uppercase tracking-wider">
                              Navigation Active
                            </div>
                            <div className="text-sm font-bold text-[#132030] dark:text-white truncate">
                              {activeNavigation.deceasedName}
                            </div>
                            <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] truncate">
                              {activeNavigation.cemeteryName || 'Cemetery'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveNavigation(null)}
                          className="p-1 rounded-lg text-[#787774] hover:bg-[#efefed] dark:hover:bg-[#202020] text-xs transition-colors shrink-0"
                          title="Stop Navigation"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Distance & Walking Time Stats */}
                      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#dde7f4] dark:border-[#232c3d]">
                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#f0f6ff] dark:bg-[#1a2536]">
                          <Footprints className="w-4 h-4 text-[#2563eb] shrink-0" />
                          <div>
                            <div className="text-[10px] text-[#586c85] dark:text-[#8b9bb4]">Distance</div>
                            <div className="text-xs font-bold font-mono text-[#132030] dark:text-white">
                              {formatDistance(activeNavigation.distanceMeters)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#f0f6ff] dark:bg-[#1a2536]">
                          <Clock className="w-4 h-4 text-[#2563eb] shrink-0" />
                          <div>
                            <div className="text-[10px] text-[#586c85] dark:text-[#8b9bb4]">Est. Walk</div>
                            <div className="text-xs font-bold font-mono text-[#132030] dark:text-white">
                              {formatWalkTime(activeNavigation.distanceMeters)}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* External Turn-by-Turn GPS Directions link */}
                      <div className="pt-0.5">
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&origin=${activeNavigation.origin[0]},${activeNavigation.origin[1]}&destination=${activeNavigation.destination[0]},${activeNavigation.destination[1]}&travelmode=walking`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full px-3 py-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>Google Maps Turn-by-Turn</span>
                          <ArrowUpRight className="w-3.5 h-3.5 opacity-70" />
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 2. BENEATH THE GOOGLE MAP: "CREATE CEMETERY" BAR */}
              <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setNewCemeteryName('');
                      setNewCemeteryProvince('');
                      setNewCemeteryCity('');
                      setNewCemeteryAddress('');
                      setNewCemeteryLat('');
                      setNewCemeteryLng('');
                      setShowCreateCemeteryForm(true);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium text-xs flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus
                      className="w-4 h-4 text-white stroke-white shrink-0"
                      data-icon="white"
                      data-preserve-color="true"
                      style={{ color: '#ffffff', stroke: '#ffffff', opacity: 1 }}
                    />
                    <span>Create cemetery</span>
                  </button>

                  <span className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                    Click a cemetery name below to inspect its details and view markers.
                  </span>
                </div>
              </div>

              {/* 3. BENEATH CREATING A CEMETERY: REGISTERED CEMETERIES OF THE SYSTEM */}
              <div className="rounded-2xl bg-white dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] divide-y divide-[#dde7f4] dark:divide-[#222b3b] overflow-hidden">
                {cemeteries.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#586c85] dark:text-[#8b9bb4]">
                    No cemeteries created yet. Click <strong>Create cemetery</strong> above to add your first cemetery.
                  </div>
                ) : (
                  cemeteries.map(cem => {
                    const isExpanded = cem.id === selectedCemeteryId;
                    return (
                      <div
                        key={cem.id}
                        className={`w-full px-6 py-4.5 flex items-center justify-between gap-4 transition-colors border-l-4 ${
                          isExpanded
                            ? 'border-l-[#2563eb] dark:border-l-[#60a5fa] bg-transparent'
                            : 'border-l-transparent hover:bg-[#eef4fb]/70 dark:hover:bg-[#1a2230]/50'
                        }`}
                      >
                        {/* Clickable Cemetery Name Header + Delete Cemetery Action */}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCemeteryId(cem.id);
                            setMapFocusQuery(
                              `${cem.latitude},${cem.longitude}+(${encodeURIComponent(cem.name)}+Cabadbaran+City)`
                            );
                          }}
                          className="flex-1 flex items-center justify-between text-left"
                        >
                          <div className="flex items-center gap-3">
                            <MapPin className={`w-4 h-4 ${isExpanded ? 'text-[#2563eb]' : 'text-[#586c85]'}`} />
                            <div>
                              <div className={`text-sm font-semibold truncate ${
                                isExpanded ? 'text-[#2563eb] dark:text-[#60a5fa]' : 'text-[#132030] dark:text-white'
                              }`}>
                                {cem.name}
                              </div>
                              <div className="text-xs text-[#586c85] dark:text-[#8b9bb4] font-mono tabular-nums mt-0.5">
                                {Number(cem.latitude).toFixed(6)}° N, {Number(cem.longitude).toFixed(6)}° E · {cem.address} · {records.filter(r => r.cemetery_name === cem.name).length} records mapped
                              </div>
                            </div>
                          </div>
                          <span className="text-xs font-medium text-[#2563eb] dark:text-[#60a5fa]">
                            {isExpanded ? 'Selected Cemetery' : 'Click to Inspect Cemetery'}
                          </span>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditCemeteryModal(cem);
                            }}
                            className="px-3 py-1.5 rounded-xl hover:bg-[#2563eb]/10 text-[#2563eb] dark:text-[#60a5fa] text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                            title={`Edit ${cem.name}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit Cemetery</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCemetery(cem);
                            }}
                            className="px-3 py-1.5 rounded-xl hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                            title={`Delete ${cem.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-current stroke-current" />
                            <span>Delete Cemetery</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 5: TEAM & ACCESS CONTROL (FULL CRUD + AVATAR) ==================== */}
          {activeTab === 'team' && (
            <div className="space-y-6 w-full">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#cbd8ea] dark:border-[#1e2636]">
                <div>
                  <h2 className="text-base font-semibold text-[#132030] dark:text-white">
                    Team &amp; Administrator Access Control
                  </h2>
                  <p className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                    Change your admin profile picture, edit account details, create new staff accounts, or manage permissions
                  </p>
                </div>

                {currentAdmin.role === 'Super Admin' ? (
                  <button
                    onClick={openCreateUserModal}
                    className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium text-xs flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Plus
                      className="w-4 h-4 text-white stroke-white shrink-0"
                      data-icon="white"
                      data-preserve-color="true"
                      style={{ color: '#ffffff', stroke: '#ffffff', opacity: 1 }}
                    />
                    <span>Create New Account</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs font-medium border border-amber-500/20">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>Only Super Admins can create new user accounts</span>
                  </div>
                )}
              </div>

              {/* Full Team Accounts Table */}
              <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-[11px] font-medium text-[#586c85] dark:text-[#8b9bb4] border-b border-[#dde7f4] dark:border-[#222b3b] bg-[#f2f7fd] dark:bg-[#111621]">
                      <th className="py-3.5 px-4">Administrator / Staff Member</th>
                      <th className="py-3.5 px-3">Role</th>
                      <th className="py-3.5 px-3">Status</th>
                      <th className="py-3.5 px-4 text-center">Access Permissions</th>
                      <th className="py-3.5 px-4 text-right">Account Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e6eef8] dark:divide-[#1e2636] text-xs">
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 px-4 text-center text-xs text-[#586c85] dark:text-[#8b9bb4]">
                          No accounts in the database yet. Click <strong>Create New Account</strong> above to add your first account.
                        </td>
                      </tr>
                    ) : (
                      users.map(u => {
                        const canWeb = parseBooleanAccess(u.can_access_web);
                        const canMobile = parseBooleanAccess(u.can_access_mobile);
                        const isFull = canWeb && canMobile;

                        return (
                          <tr
                            key={u.id}
                            className="hover:bg-[#eef4fb] dark:hover:bg-[#1a2230] transition-colors"
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={u.avatar_url || avatarPresets.default || ''}
                                  alt={u.name}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-full object-cover border border-[#cbd8ea] dark:border-[#2a3447]"
                                />
                                <div>
                                  <div className="font-semibold text-[#132030] dark:text-white flex items-center gap-2">
                                    <span>{u.name}</span>
                                    {u.is_current_admin && (
                                      <span className="text-[11px] font-normal text-[#2563eb] dark:text-[#60a5fa]">
                                        (Active Admin)
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-mono text-[11px] text-[#586c85] dark:text-[#8b9bb4]">
                                    {u.email}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="font-medium text-[#132030] dark:text-white">{u.role}</div>
                            </td>
                            <td className="py-3.5 px-3">
                              <span
                                className={`font-medium ${
                                  u.status === 'Active'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {u.status} · {u.last_active}
                              </span>
                            </td>

                            {/* Access Status Badge (Toggles are located inside Edit Account modal) */}
                            <td className="py-3.5 px-4 text-center">
                              {isFull ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  Full Control (Web &amp; Mobile)
                                </span>
                              ) : canWeb ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                  <Globe className="w-3.5 h-3.5" />
                                  Web System Only
                                </span>
                              ) : canMobile ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                  <Smartphone className="w-3.5 h-3.5" />
                                  Mobile App Only
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                  No Platform Access
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {(currentAdmin.role === 'Super Admin' || u.id === currentAdmin.id) && (
                                  <button
                                    onClick={() => openEditUserModal(u)}
                                    className="p-1.5 rounded-lg text-[#42556d] dark:text-[#cbd5e1] cursor-pointer"
                                    title="Edit Account"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {currentAdmin.role === 'Super Admin' && u.role !== 'Super Admin' && (
                                  <button
                                    onClick={() => handleDeleteUser(u)}
                                    className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 cursor-pointer"
                                    title="Delete Staff Account"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 6: REPORTS & AUDIT GENERATOR ==================== */}
          {activeTab === 'reports' && (
            <div className="space-y-6 w-full">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#cbd8ea] dark:border-[#1e2636]">
                <div>
                  <h2 className="text-base font-semibold text-[#132030] dark:text-white">
                    Cemetery Reports &amp; PaddleOCR Audit Generator
                  </h2>
                  <p className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                    Review live system security and operations audit trails, inspect activity history, and download official report logs
                  </p>
                </div>
                <button
                  onClick={handleExportReportLogs}
                  className="px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Download all system activity logs as CSV"
                >
                  <Download
                    className="w-3.5 h-3.5 text-white stroke-white shrink-0"
                    data-icon="white"
                    data-preserve-color="true"
                    style={{ color: '#ffffff', stroke: '#ffffff', opacity: 1 }}
                  />
                  <span>Download Report Logs</span>
                </button>
              </div>

              {/* Live Generated Report Preview */}
              {generatedReport && (
                <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#dde7f4] dark:border-[#222b3b]">
                    <div>
                      <span className="text-xs font-medium text-[#2563eb] dark:text-[#60a5fa]">
                        Compiled Official Report Preview
                      </span>
                      <h3 className="text-base font-semibold text-[#132030] dark:text-white mt-0.5">
                        {generatedReport.title}
                      </h3>
                      <p className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                        Prepared by {generatedReport.generated_by} · {generatedReport.generated_at} · {generatedReport.cemetery}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleExportCsv}
                        className="px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Download CSV</span>
                      </button>
                      <button
                        onClick={handleDownloadReportHtml}
                        className="px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium flex items-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Download Printable Report (.html)</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl bg-[#f1f6fc] dark:bg-[#101520] border border-[#cbd8ea] dark:border-[#222b3b]">
                      <div className="text-xs text-[#586c85] dark:text-[#8b9bb4]">Total Verified Records</div>
                      <div className="text-xl font-bold font-mono tabular-nums mt-1">
                        {generatedReport.metrics.total_records}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-[#f1f6fc] dark:bg-[#101520] border border-[#cbd8ea] dark:border-[#222b3b]">
                      <div className="text-xs text-[#586c85] dark:text-[#8b9bb4]">PaddleOCR Tasks</div>
                      <div className="text-xl font-bold font-mono tabular-nums mt-1">
                        {generatedReport.metrics.ocr_tasks_processed}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-[#f1f6fc] dark:bg-[#101520] border border-[#cbd8ea] dark:border-[#222b3b]">
                      <div className="text-xs text-[#586c85] dark:text-[#8b9bb4]">Mean OCR Accuracy</div>
                      <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                        {generatedReport.metrics.avg_confidence}%
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-[#f1f6fc] dark:bg-[#101520] border border-[#cbd8ea] dark:border-[#222b3b]">
                      <div className="text-xs text-[#586c85] dark:text-[#8b9bb4]">Occupied / Available Records</div>
                      <div className="text-xl font-bold font-mono tabular-nums mt-1">
                        {generatedReport.metrics.occupied_plots} / {generatedReport.metrics.available_plots}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* System Audit Log Table */}
              <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-4">
                <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                  System Security &amp; Operations Audit Trail
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="text-[11px] font-medium text-[#586c85] dark:text-[#8b9bb4] border-b border-[#dde7f4] dark:border-[#222b3b]">
                        <th className="py-2.5 pr-3">Timestamp</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Action</th>
                        <th className="py-2.5 px-3">Actor</th>
                        <th className="py-2.5 pl-3">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e6eef8] dark:divide-[#1e2636]">
                      {auditLogs.map(log => (
                        <tr key={log.id}>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-[11px] text-[#586c85] dark:text-[#8b9bb4] whitespace-nowrap">
                            {log.timestamp}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-[#2563eb] dark:text-[#60a5fa]">
                            {log.category}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-[#132030] dark:text-white">
                            {log.action}
                          </td>
                          <td className="py-2.5 px-3 text-[#42556d] dark:text-[#cbd5e1]">{log.actor}</td>
                          <td className="py-2.5 pl-3 text-[#586c85] dark:text-[#8b9bb4]">{log.details}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 7: SYSTEM SETTINGS ==================== */}
          {activeTab === 'settings' && (
            <div className="space-y-6 w-full">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#cbd8ea] dark:border-[#1e2636]">
                <div>
                  <h2 className="text-base font-semibold text-[#132030] dark:text-white">
                    System &amp; Registry Settings
                  </h2>
                  <p className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                    Configure Cabadbaran Memorial Garden parameters, PaddleOCR thresholds, geospatial defaults, and console preferences
                  </p>
                </div>

                <button
                  onClick={() => showNotice('Saved system configuration and registry preferences.')}
                  className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium text-xs flex items-center gap-2 shadow-xs transition-colors"
                >
                  <Check
                    color="#ffffff"
                    stroke="#ffffff"
                    className="w-4 h-4 text-white stroke-white shrink-0 !text-white !stroke-white"
                    data-icon="white"
                    data-preserve-color="true"
                    style={{ color: '#ffffff', stroke: '#ffffff', opacity: 1 }}
                  />
                  <span>Save Settings</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left 6 Columns: Municipal Organization & OCR SLA Settings */}
                <div className="lg:col-span-6 space-y-6">
                  <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                        Cemetery Jurisdiction &amp; Authority
                      </h3>
                      <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-0.5">
                        Primary memorial garden authority and default WGS84 reference coordinates
                      </p>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                          Organization / Registry Office
                        </label>
                        <input
                          type="text"
                          defaultValue="Cabadbaran Memorial Garden Administration & Cemetery Office"
                          className="w-full px-3.5 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                            Default Latitude (WGS84)
                          </label>
                          <input
                            type="text"
                            defaultValue="9.124501"
                            className="w-full px-3.5 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] font-mono tabular-nums text-[#132030] dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                            Default Longitude (WGS84)
                          </label>
                          <input
                            type="text"
                            defaultValue="125.534120"
                            className="w-full px-3.5 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] font-mono tabular-nums text-[#132030] dark:text-white"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-semibold text-[#132030] dark:text-white flex items-center gap-2">
                          <span>OCR Recognition Engine</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                            Online (Default)
                          </span>
                        </h3>
                        <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-0.5">
                          Online OCR is the primary default engine. If no internet is detected, the system switches automatically to offline Local PaddleOCR PP-OCRv4.
                        </p>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#f0f4fa] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#222b3b] flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span className="font-medium text-[#132030] dark:text-white">Active Mode:</span>
                        <span className="text-[#586c85] dark:text-[#8b9bb4]">
                          Online Engine (Default) · Automatic Offline PaddleOCR Failover
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                          Minimum Confidence SLA (%)
                        </label>
                        <input
                          type="number"
                          defaultValue={92}
                          min={50}
                          max={99}
                          className="w-full px-3.5 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] font-mono tabular-nums text-[#132030] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                          Cemetery Capacity Alert (%)
                        </label>
                        <input
                          type="number"
                          defaultValue={85}
                          min={50}
                          max={100}
                          className="w-full px-3.5 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] font-mono tabular-nums text-[#132030] dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right 6 Columns: Theme (Light / Dark / System Settings), Profile & Data Governance */}
                <div className="lg:col-span-6 space-y-6">
                  <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                          Theme
                        </h3>
                        <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-0.5">
                          Choose how you want TombFinder to look on this device (Light mode is default)
                        </p>
                      </div>

                      {/* Notion-Style Theme Dropdown (Light / Dark / Use system setting) */}
                      <CustomDropdown<ThemePreference>
                        value={themePreference}
                        onChange={val => setThemePreference(val)}
                        options={[
                          { value: 'light', label: 'Light' },
                          { value: 'dark', label: 'Dark' },
                          { value: 'system', label: 'Use system setting' }
                        ]}
                        size="md"
                        className="min-w-[130px]"
                        menuClassName="right-0 left-auto min-w-[185px]"
                        ariaLabel="Theme Mode Selector"
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                        My Account · Manage Account
                      </h3>
                      <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-0.5">
                        Change profile picture, manage active administrator credentials, or export master CSV backups
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => openAvatarChanger(currentAdmin)}
                        className="px-3.5 py-2 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] text-xs font-medium text-[#132030] dark:text-white flex items-center gap-2"
                        title="Change Picture"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#2563eb]" />
                        <span>Change Picture</span>
                      </button>

                      <button
                        onClick={() => openEditUserModal(currentAdmin)}
                        className="px-3.5 py-2 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] text-xs font-medium text-[#132030] dark:text-white flex items-center gap-2"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#2563eb]" />
                        <span>Edit Admin Profile ({currentAdmin.name})</span>
                      </button>

                      <button
                        onClick={handleExportCsv}
                        className="px-3.5 py-2 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] text-xs font-medium text-[#132030] dark:text-white flex items-center gap-2"
                      >
                        <Download className="w-3.5 h-3.5 text-[#2563eb]" />
                        <span>Export Master Registry CSV</span>
                      </button>
                    </div>
                  </div>

                  {/* Notification Settings Card in System Settings Tab */}
                  <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-4">
                    <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#dde7f4] dark:border-[#232c3d]">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-[#132030] dark:text-white flex items-center gap-2">
                          <Bell className="w-4 h-4 text-[#2383e2]" />
                          <span>Notification Settings</span>
                        </h3>
                        <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-0.5">
                          Configure system notification rules for upload/extraction failures, pending deceased name publishing, user logins, and incoming database data
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notificationsEnabled}
                        onClick={() => setNotificationsEnabled(prev => !prev)}
                        className="tf-switch-md"
                        title="Toggle System Notifications"
                      >
                        <span />
                      </button>
                    </div>

                    <div className={`space-y-3 ${!notificationsEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
                      <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#232c3d]">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs font-semibold text-[#132030] dark:text-white">
                            Photo Upload &amp; Data Extraction Failure Only
                          </div>
                          <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">
                            Only notify the system if there is a failure in uploading photos or extracting data
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={notifyUploadOrExtractFailure}
                          onClick={() => setNotifyUploadOrExtractFailure(prev => !prev)}
                          className="tf-switch-md"
                          title="Toggle Failure Notifications"
                        >
                          <span />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#232c3d]">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs font-semibold text-[#132030] dark:text-white flex items-center gap-2">
                            <span>Pending on Publishing Deceased Name</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              {ocrTasks.filter(t => t.status === 'Pending Review').length +
                                records.filter(r => r.status === 'Pending Verification').length}{' '}
                              Pending
                            </span>
                          </div>
                          <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">
                            Notify and track pending status before publishing the name of the deceased to the master registry
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={notifyPendingDeceasedPublish}
                          onClick={() => setNotifyPendingDeceasedPublish(prev => !prev)}
                          className="tf-switch-md"
                          title="Toggle Pending Publishing Notifications"
                        >
                          <span />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#232c3d]">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs font-semibold text-[#132030] dark:text-white">
                            User Login Activity
                          </div>
                          <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">
                            Notify the system whenever users log in or switch active sessions
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={notifyUserLogin}
                          onClick={() => setNotifyUserLogin(prev => !prev)}
                          className="tf-switch-md"
                          title="Toggle Login Activity Notifications"
                        >
                          <span />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#232c3d]">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs font-semibold text-[#132030] dark:text-white">
                            New Incoming Database Data
                          </div>
                          <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">
                            Notify when there is new incoming data that will be uploaded to the database
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={notifyIncomingDatabaseData}
                          onClick={() => setNotifyIncomingDatabaseData(prev => !prev)}
                          className="tf-switch-md"
                          title="Toggle Database Data Notifications"
                        >
                          <span />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Workspace Navigation Modules Card */}
                  <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-semibold text-[#132030] dark:text-white flex items-center gap-2">
                          <Layers className="w-4 h-4 text-[#2563eb]" />
                          <span>Workspace Navigation</span>
                        </h3>
                        <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-0.5">
                          Toggle visibility of core operational modules in your SideMenu Bar
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#232c3d]">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="p-2 rounded-lg bg-[#e8eef8] dark:bg-[#1a2333] text-[#2563eb] dark:text-[#60a5fa] shrink-0">
                            <BookOpen className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-xs font-semibold text-[#132030] dark:text-white flex items-center gap-2">
                              <span>Deceased Directory</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium ${
                                showDeceasedDirectory
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                              }`}>
                                {showDeceasedDirectory ? 'Active' : 'Hidden'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">
                              Show Deceased Directory tab in the SideMenu Bar
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={showDeceasedDirectory}
                          onClick={() => {
                            const next = !showDeceasedDirectory;
                            setShowDeceasedDirectory(next);
                            pushSystemNotification(
                              'system_change',
                              'Workspace Updated',
                              `Deceased Directory ${next ? 'enabled in' : 'hidden from'} SideMenu Bar.`,
                              'info'
                            );
                          }}
                          className="tf-switch-md"
                          title="Toggle Deceased Directory in Sidebar"
                        >
                          <span />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#dde7f4] dark:border-[#232c3d]">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="p-2 rounded-lg bg-[#e8eef8] dark:bg-[#1a2333] text-[#2563eb] dark:text-[#60a5fa] shrink-0">
                            <MapIcon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-xs font-semibold text-[#132030] dark:text-white flex items-center gap-2">
                              <span>Cemetery Map</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium ${
                                showCemeteryMap
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                              }`}>
                                {showCemeteryMap ? 'Active' : 'Hidden'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">
                              Show Cemetery Map tab in the SideMenu Bar
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={showCemeteryMap}
                          onClick={() => {
                            const next = !showCemeteryMap;
                            setShowCemeteryMap(next);
                            pushSystemNotification(
                              'system_change',
                              'Workspace Updated',
                              `Cemetery Map ${next ? 'enabled in' : 'hidden from'} SideMenu Bar.`,
                              'info'
                            );
                          }}
                          className="tf-switch-md"
                          title="Toggle Cemetery Map in Sidebar"
                        >
                          <span />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Legal & Policies Card */}
                  <div className="rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] p-6 space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[#132030] dark:text-white flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#2563eb]" />
                        <span>Legal &amp; Policies</span>
                      </h3>
                      <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-0.5">
                        Review system usage terms, OCR verification responsibilities, and data privacy governance
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsModalTab('terms');
                          setSettingsModalOpen(true);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] text-xs font-medium text-[#132030] dark:text-white flex items-center gap-2 cursor-pointer hover:bg-[#e8eef8] dark:hover:bg-[#1a2333] transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#2563eb]" />
                        <span>Terms &amp; Conditions</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSettingsModalTab('privacy');
                          setSettingsModalOpen(true);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] text-xs font-medium text-[#132030] dark:text-white flex items-center gap-2 cursor-pointer hover:bg-[#e8eef8] dark:hover:bg-[#1a2333] transition-colors"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-[#2563eb]" />
                        <span>Privacy Policy</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
          </div>
        </div>
      </main>

      {/* ==================== MOBILE BOTTOM NAVIGATION BAR (< 768px Viewports) ==================== */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#202020]/95 backdrop-blur-md border-t border-[#e8e7e4] dark:border-[#2f2f2f] px-2 py-1 flex items-center justify-around safe-bottom shadow-lg">
        <button
          type="button"
          onClick={() => {
            handleTabSelect('dashboard');
            setDashboardKey(k => k + 1);
          }}
          className={`flex flex-col items-center justify-center min-w-[52px] py-1 px-1 rounded-lg text-[10px] transition-colors cursor-pointer ${ activeTab ==='dashboard'
              ? 'text-[#2563eb] dark:text-[#60a5fa] font-bold'
              : 'text-[#787774] dark:text-[#9b9a97]'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 mb-0.5" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabSelect('ocr')}
          className={`flex flex-col items-center justify-center min-w-[52px] py-1 px-1 rounded-lg text-[10px] transition-colors cursor-pointer ${ activeTab ==='ocr'
              ? 'text-[#2563eb] dark:text-[#60a5fa] font-bold'
              : 'text-[#787774] dark:text-[#9b9a97]'
          }`}
        >
          <ScanText className="w-4 h-4 mb-0.5" />
          <span>Process</span>
        </button>

        {showDeceasedDirectory && (
          <button
            type="button"
            onClick={() => handleTabSelect('records')}
            className={`flex flex-col items-center justify-center min-w-[52px] py-1 px-1 rounded-lg text-[10px] transition-colors cursor-pointer ${ activeTab ==='records'
                ? 'text-[#2563eb] dark:text-[#60a5fa] font-bold'
                : 'text-[#787774] dark:text-[#9b9a97]'
            }`}
          >
            <BookOpen className="w-4 h-4 mb-0.5" />
            <span>Directory</span>
          </button>
        )}

        {showCemeteryMap && (
          <button
            type="button"
            onClick={() => handleTabSelect('map')}
            className={`flex flex-col items-center justify-center min-w-[52px] py-1 px-1 rounded-lg text-[10px] transition-colors cursor-pointer ${ activeTab ==='map'
                ? 'text-[#2563eb] dark:text-[#60a5fa] font-bold'
                : 'text-[#787774] dark:text-[#9b9a97]'
            }`}
          >
            <MapIcon className="w-4 h-4 mb-0.5" />
            <span>Map</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setSidebarCollapsed(false)}
          className="flex flex-col items-center justify-center min-w-[52px] py-1 px-1 rounded-lg text-[10px] text-[#787774] dark:text-[#9b9a97] transition-colors cursor-pointer"
        >
          <Menu className="w-4 h-4 mb-0.5" />
          <span>Menu</span>
        </button>
      </nav>

      {/* ==================== NOTION-INSPIRED SETTINGS MODAL (Matches 00:20–00:35 in reference video) ==================== */}
      {settingsModalOpen && (
        <div
          onClick={() => setSettingsModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[90vh] md:h-[560px] rounded-2xl bg-white dark:bg-[#202020] border border-[#e6e5e3] dark:border-[#333333] shadow-2xl flex flex-col md:flex-row overflow-hidden text-xs"
          >
            {/* Left/Top Settings Sidebar */}
            <div className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-[#e8e7e4] dark:border-[#2e2e2e] bg-[#f7f7f5] dark:bg-[#1b1b1b] p-2.5 md:p-3 flex md:flex-col justify-between overflow-x-auto md:overflow-visible">
              <div className="space-y-4">
                <div>
                  <div className="text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] px-2.5 mb-1">
                    Account
                  </div>
                  <div className="px-2.5 py-1.5 flex items-center gap-2 mb-1">
                    <img
                      src={currentAdmin.avatar_url || avatarPresets.default || ''}
                      alt={currentAdmin.name}
                      className="w-5 h-5 rounded-full object-cover"
                    />
                    <span className="font-semibold text-[#37352f] dark:text-white truncate">
                      {currentAdmin.name}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => setSettingsModalTab('preferences')}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left ${ settingsModalTab ==='preferences'
                          ? 'bg-[#e8e7e4] dark:bg-[#2c2c2c] font-semibold text-[#37352f] dark:text-white'
                          : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626]'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Preferences</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettingsModalTab('account')}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left ${ settingsModalTab ==='account'
                          ? 'bg-[#e8e7e4] dark:bg-[#2c2c2c] font-semibold text-[#37352f] dark:text-white'
                          : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626]'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>My Account</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettingsModalTab('notifications')}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left ${ settingsModalTab ==='notifications'
                          ? 'bg-[#e8e7e4] dark:bg-[#2c2c2c] font-semibold text-[#37352f] dark:text-white'
                          : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626]'
                      }`}
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>Notifications</span>
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] px-2.5 mb-1 mt-3">
                    Workspace
                  </div>
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => setSettingsModalTab('workspace')}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left ${ settingsModalTab ==='workspace'
                          ? 'bg-[#e8e7e4] dark:bg-[#2c2c2c] font-semibold text-[#37352f] dark:text-white'
                          : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626]'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Workspace</span>
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] px-2.5 mb-1 mt-3">
                    Legal
                  </div>
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => setSettingsModalTab('terms')}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left ${ settingsModalTab === 'terms'
                          ? 'bg-[#e8e7e4] dark:bg-[#2c2c2c] font-semibold text-[#37352f] dark:text-white'
                          : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626]'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Terms &amp; Conditions</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettingsModalTab('privacy')}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left ${ settingsModalTab === 'privacy'
                          ? 'bg-[#e8e7e4] dark:bg-[#2c2c2c] font-semibold text-[#37352f] dark:text-white'
                          : 'text-[#5f5e5b] dark:text-[#9b9a97] hover:bg-[#efefed] dark:hover:bg-[#262626]'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Privacy Policy</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Settings Content Pane */}
            <div className="flex-1 p-8 overflow-y-auto custom-scroll relative">
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                className="absolute top-5 right-5 p-1.5 rounded-lg text-[#787774] hover:bg-[#efefed] dark:hover:bg-[#2c2c2c] hover:text-[#37352f] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>

              {settingsModalTab === 'preferences' && (
                <div className="space-y-6 max-w-xl">
                  <div className="pb-4 border-b border-[#e8e7e4] dark:border-[#2e2e2e]">
                    <h3 className="text-base font-semibold text-[#37352f] dark:text-white">Preferences</h3>
                    <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                      Choose how you want TombFinder to look and behave
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="text-xs font-semibold text-[#37352f] dark:text-white">Appearance</div>

                    {/* Theme Row (Matches 00:21 in reference video) */}
                    <div className="flex items-center justify-between gap-4 py-2">
                      <div>
                        <div className="font-medium text-[#37352f] dark:text-white">Theme</div>
                        <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                          Choose a theme for TombFinder on this device
                        </div>
                      </div>
                      <CustomDropdown<ThemePreference>
                        value={themePreference}
                        onChange={newTheme => {
                          setThemePreference(newTheme);
                          pushSystemNotification(
                            'system_change',
                            'Changes in System',
                            `Interface theme set to ${newTheme}.`,
                            'info'
                          );
                        }}
                        options={[
                          { value: 'light', label: 'Light' },
                          { value: 'dark', label: 'Dark' },
                          { value: 'system', label: 'Use system setting' }
                        ]}
                        size="sm"
                        className="bg-white dark:bg-[#262626] border-[#e6e5e3] dark:border-[#333333] text-[#37352f] dark:text-white hover:border-[#2383e2] min-w-[130px]"
                        menuClassName="right-0 left-auto min-w-[185px]"
                        ariaLabel="Appearance Theme"
                      />
                    </div>
                  </div>
                </div>
              )}

              {settingsModalTab === 'notifications' && (
                <div className="space-y-5 max-w-xl">
                  <div className="pb-4 border-b border-[#e8e7e4] dark:border-[#2e2e2e] flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-semibold text-[#37352f] dark:text-white">
                        Notification Settings
                      </h3>
                      <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                        Control when TombFinder notifies the system
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-xs font-semibold text-[#37352f] dark:text-white">
                        Notification {notificationsEnabled ? 'On' : 'Off'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notificationsEnabled}
                        onClick={() => setNotificationsEnabled(prev => !prev)}
                        className="tf-switch-md"
                        title="Toggle Team Notifications"
                      >
                        <span />
                      </button>
                    </div>
                  </div>

                  {/* 4 Notification Rule Toggles */}
                  <div className={`space-y-3 ${!notificationsEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
                    {/* 1. Photo Upload or Data Extraction Failure Only */}
                    <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl border border-[#e6e5e3] dark:border-[#333333] bg-[#f7f7f5] dark:bg-[#262626]">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="font-semibold text-[#37352f] dark:text-white flex items-center gap-2">
                          <span>Photo Upload &amp; Data Extraction Failure Only</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-rose-500/15 text-rose-600 dark:text-rose-400">
                            Failure Only
                          </span>
                        </div>
                        <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                          Only notify the system if there is a failure in uploading photos or extracting OCR data.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notifyUploadOrExtractFailure}
                        onClick={() => setNotifyUploadOrExtractFailure(prev => !prev)}
                        className="tf-switch-md"
                        title="Toggle Failure Notifications"
                      >
                        <span />
                      </button>
                    </div>

                    {/* 2. Pending on Publishing the Name of the Deceased */}
                    <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl border border-[#e6e5e3] dark:border-[#333333] bg-[#f7f7f5] dark:bg-[#262626]">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="font-semibold text-[#37352f] dark:text-white flex items-center gap-2">
                          <span>Pending on Publishing Deceased Name</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                            Pending ({ocrTasks.filter(t => t.status === 'Pending Review').length + records.filter(r => r.status === 'Pending Verification').length})
                          </span>
                        </div>
                        <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                          Notify in the notification bell icon when deceased names are awaiting review and publication.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notifyPendingDeceasedPublish}
                        onClick={() => setNotifyPendingDeceasedPublish(prev => !prev)}
                        className="tf-switch-md"
                        title="Toggle Pending Publishing Notifications"
                      >
                        <span />
                      </button>
                    </div>

                    {/* 3. Notify if Users Log In */}
                    <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl border border-[#e6e5e3] dark:border-[#333333] bg-[#f7f7f5] dark:bg-[#262626]">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="font-semibold text-[#37352f] dark:text-white">
                          User Login Activity
                        </div>
                        <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                          Notify the system whenever users log in or switch active administrator accounts.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notifyUserLogin}
                        onClick={() => setNotifyUserLogin(prev => !prev)}
                        className="tf-switch-md"
                        title="Toggle User Login Notifications"
                      >
                        <span />
                      </button>
                    </div>

                    {/* 4. Notify if There is New Incoming Data Uploaded to Database */}
                    <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl border border-[#e6e5e3] dark:border-[#333333] bg-[#f7f7f5] dark:bg-[#262626]">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="font-semibold text-[#37352f] dark:text-white">
                          New Incoming Database Data
                        </div>
                        <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                          Notify when there is new incoming data (captures, CSV batches, or records) that will be uploaded to the database.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notifyIncomingDatabaseData}
                        onClick={() => setNotifyIncomingDatabaseData(prev => !prev)}
                        className="tf-switch-md"
                        title="Toggle Incoming Data Notifications"
                      >
                        <span />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {settingsModalTab === 'account' && (
                <div className="space-y-6 max-w-xl">
                  <div className="pb-4 border-b border-[#e8e7e4] dark:border-[#2e2e2e]">
                    <h3 className="text-base font-semibold text-[#37352f] dark:text-white">My Account</h3>
                    <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                      Personal profile information and account management
                    </p>
                  </div>

                  {/* Profile Summary Card */}
                  <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#e6e5e3] dark:border-[#333333] bg-[#f7f7f5] dark:bg-[#262626]">
                    <div className="flex items-center gap-3.5">
                      <img
                        src={currentAdmin.avatar_url || avatarPresets.default || ''}
                        alt={currentAdmin.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-full object-cover border border-[#cbd8ea] dark:border-[#3a3a3a]"
                      />
                      <div>
                        <div className="font-semibold text-sm text-[#37352f] dark:text-white">
                          {currentAdmin.name}
                        </div>
                        <div className="text-xs text-[#787774] dark:text-[#9b9a97]">
                          {currentAdmin.role} · {currentAdmin.email}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Manage Account Section (Moved from Team table) */}
                  <div className="space-y-3 pt-1">
                    <div className="text-xs font-semibold text-[#37352f] dark:text-white">
                      Manage Account
                    </div>

                    <div className="p-4 rounded-xl border border-[#e6e5e3] dark:border-[#333333] bg-[#f7f7f5] dark:bg-[#262626] space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-semibold text-[#37352f] dark:text-white">
                            Profile Picture
                          </div>
                          <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                            Update your administrator avatar or upload a new photo
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            openAvatarChanger(currentAdmin, 'settings');
                            setSettingsModalOpen(false);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1f1f1f] text-[#37352f] dark:text-white font-medium flex items-center gap-2 transition-colors cursor-pointer"
                          title="Change Picture"
                        >
                          <Camera className="w-3.5 h-3.5 text-[#2383e2]" />
                          <span>Change Picture</span>
                        </button>
                      </div>

                      <div className="pt-3 border-t border-[#e6e5e3] dark:border-[#333333] flex items-center justify-between gap-4">
                        <div>
                          <div className="font-semibold text-[#37352f] dark:text-white">
                            Account Details &amp; Password
                          </div>
                          <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                            Edit your name, email address, role, or password
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            openEditUserModal(currentAdmin, 'settings');
                            setSettingsModalOpen(false);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1f1f1f] text-[#37352f] dark:text-white font-medium flex items-center gap-2 transition-colors cursor-pointer"
                          title="Edit Account"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#2383e2]" />
                          <span>Edit Account</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {settingsModalTab === 'workspace' && (
                <div className="space-y-6 max-w-xl">
                  <div className="pb-4 border-b border-[#e8e7e4] dark:border-[#2e2e2e]">
                    <h3 className="text-base font-semibold text-[#37352f] dark:text-white">Workspace</h3>
                    <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                      Configure your workspace navigation modules and manage sidebar visibility
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="text-xs font-semibold text-[#37352f] dark:text-white">SideMenu Bar Modules</div>

                    {/* Toggle: Deceased Directory */}
                    <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl border border-[#e6e5e3] dark:border-[#333333] bg-[#f7f7f5] dark:bg-[#262626]">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="p-2 rounded-lg bg-[#e8e7e4] dark:bg-[#333333] text-[#37352f] dark:text-white shrink-0">
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs text-[#37352f] dark:text-white">Deceased Directory</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium ${
                              showDeceasedDirectory
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                : 'bg-[#e8e7e4] dark:bg-[#333333] text-[#787774] dark:text-[#9b9a97]'
                            }`}>
                              {showDeceasedDirectory ? 'Active in Sidebar' : 'Hidden'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                            Display the deceased registry records and search directory in the SideMenu Bar.
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={showDeceasedDirectory}
                        onClick={() => {
                          const next = !showDeceasedDirectory;
                          setShowDeceasedDirectory(next);
                          pushSystemNotification(
                            'system_change',
                            'Workspace Settings',
                            `Deceased Directory ${next ? 'shown in' : 'hidden from'} SideMenu Bar.`,
                            'info'
                          );
                        }}
                        className="tf-switch-md"
                        title="Toggle Deceased Directory in Sidebar"
                      >
                        <span />
                      </button>
                    </div>

                    {/* Toggle: Cemetery Map */}
                    <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl border border-[#e6e5e3] dark:border-[#333333] bg-[#f7f7f5] dark:bg-[#262626]">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="p-2 rounded-lg bg-[#e8e7e4] dark:bg-[#333333] text-[#37352f] dark:text-white shrink-0">
                          <MapIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs text-[#37352f] dark:text-white">Cemetery Map</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium ${
                              showCemeteryMap
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                : 'bg-[#e8e7e4] dark:bg-[#333333] text-[#787774] dark:text-[#9b9a97]'
                            }`}>
                              {showCemeteryMap ? 'Active in Sidebar' : 'Hidden'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                            Display the 2D interactive cemetery map and geospatial viewer in the SideMenu Bar.
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={showCemeteryMap}
                        onClick={() => {
                          const next = !showCemeteryMap;
                          setShowCemeteryMap(next);
                          pushSystemNotification(
                            'system_change',
                            'Workspace Settings',
                            `Cemetery Map ${next ? 'shown in' : 'hidden from'} SideMenu Bar.`,
                            'info'
                          );
                        }}
                        className="tf-switch-md"
                        title="Toggle Cemetery Map in Sidebar"
                      >
                        <span />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {(settingsModalTab === 'terms' || settingsModalTab === 'privacy') && (
                <div className="space-y-5 max-w-xl">
                  <LegalDocumentContent docType={settingsModalTab} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 1: COMMAND PALETTE (`/` or `Cmd+K`) ==================== */}
      {cmdOpen && (
        <div
          onClick={() => setCmdOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-24 p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl bg-[#fafcff] dark:bg-[#161c28] border border-[#cbd8ea] dark:border-[#2a3447] shadow-2xl overflow-hidden"
          >
            <div className="p-3.5 border-b border-[#dde7f4] dark:border-[#252f42] flex items-center gap-3">
              <Search className="w-4 h-4 text-[#586c85] ml-1" />
              <input
                ref={cmdInputRef}
                type="text"
                value={cmdQuery}
                onChange={e => setCmdQuery(e.target.value)}
                placeholder="Search deceased records, PaddleOCR actions, or team..."
                autoCapitalize="sentences"
                className="w-full bg-transparent border-none outline-none text-xs text-[#132030] dark:text-white"
              />
              <SlidersHorizontal className="w-4 h-4 text-[#586c85] mr-1" />
            </div>

            <div className="p-3 space-y-4 max-h-96 overflow-y-auto custom-scroll text-xs">
              <div>
                <div className="text-[11px] font-medium text-[#647892] px-3 mb-1">Quick System Actions</div>
                <button
                  onClick={() => {
                    setActiveTab('ocr');
                    setCmdOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#e5eef9] dark:hover:bg-[#1f293a] text-[#132030] dark:text-white font-medium"
                >
                  <span>Open Image Process to transcribe tombstone</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-[#dfe9f5] dark:bg-[#252f42] font-mono text-[10px]">OCR</kbd>
                </button>
                <button
                  onClick={() => {
                    openAvatarChanger(currentAdmin);
                    setCmdOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#e5eef9] dark:hover:bg-[#1f293a] text-[#132030] dark:text-white font-medium"
                >
                  <span>Change Admin Profile Picture ({currentAdmin.name})</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-[#dfe9f5] dark:bg-[#252f42] font-mono text-[10px]">Avatar</kbd>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('settings');
                    setCmdOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#e5eef9] dark:hover:bg-[#1f293a] text-[#132030] dark:text-white font-medium"
                >
                  <span>Open System &amp; Registry Settings</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-[#dfe9f5] dark:bg-[#252f42] font-mono text-[10px]">Settings</kbd>
                </button>
              </div>

              <div>
                <div className="text-[11px] font-medium text-[#647892] px-3 mb-1">Matching Deceased Records</div>
                {records
                  .filter(
                    r =>
                      !cmdQuery ||
                      r.full_name.toLowerCase().includes(cmdQuery.toLowerCase()) ||
                      r.cemetery_name.toLowerCase().includes(cmdQuery.toLowerCase())
                  )
                  .slice(0, 4)
                  .map(r => (
                    <button
                      key={r.id}
                      onClick={() => {
                        setSelectedMarkerId(String(r.id));
                        setActiveTab('map');
                        setCmdOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#e5eef9] dark:hover:bg-[#1f293a] text-[#2c3e55] dark:text-[#cbd5e1]"
                    >
                      <span>
                        {r.full_name} · <span className="font-mono text-[#2563eb]">{r.cemetery_name || 'Memorial'}</span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums">
                        {r.birth_date} – {r.death_date}
                      </span>
                    </button>
                  ))}
              </div>
            </div>

            <div className="px-4 py-2.5 bg-[#eef4fb] dark:bg-[#111621] border-t border-[#dde7f4] dark:border-[#252f42] flex items-center gap-5 text-[11px] text-[#586c85] font-mono">
              <span>↑ ↓ to navigate</span>
              <span>↵ to select</span>
              <span>esc to close</span>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: CREATE / EDIT ADMIN OR TEAM ACCOUNT ==================== */}
      {userModalOpen && (
        <div
          onClick={closeUserModal}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#2a3447] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#dde7f4] dark:border-[#222b3b]">
              <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                {editingUser ? `Edit Account: ${editingUser.name}` : 'Create Administrator / Team Account'}
              </h3>
              <button onClick={closeUserModal} className="text-[#586c85] hover:text-[#132030] dark:hover:text-white cursor-pointer" title="Go back">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} autoComplete="off" spellCheck={false} className="space-y-3.5 text-xs">
              {/* Invisible decoy inputs to trap aggressive browser password manager autofill */}
              <input type="text" name="prevent_autofill_user" style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />
              <input type="password" name="prevent_autofill_pwd" style={{ display: 'none' }} tabIndex={-1} autoComplete="new-password" />

              <div>
                <label className="block font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  name="create_user_fullname"
                  required
                  value={userForm.name}
                  onChange={e => setUserForm({ ...userForm, name: e.target.value })}
                  autoCapitalize="words"
                  autoComplete="off"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  placeholder="Enter full name..."
                  className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Email Address</label>
                <input
                  type="email"
                  name="create_user_email_address"
                  required
                  value={userForm.email}
                  onChange={e => setUserForm({ ...userForm, email: e.target.value })}
                  autoComplete="off"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  placeholder="user@tombfinder.com"
                  className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Password</label>
                <input
                  type="password"
                  name="create_user_password_field"
                  required={!editingUser}
                  value={userForm.password}
                  onChange={e => setUserForm({ ...userForm, password: e.target.value })}
                  autoComplete="new-password"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  placeholder={editingUser ? 'Leave blank to keep existing password' : 'Enter password...'}
                  className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">System Role</label>
                  <CustomDropdown<UserAccount['role']>
                    value={userForm.role}
                    onChange={newRole => {
                      setUserForm({
                        ...userForm,
                        role: newRole,
                        can_access_web: newRole === 'Super Admin' ? true : userForm.can_access_web,
                        can_access_mobile: newRole === 'Super Admin' ? true : userForm.can_access_mobile
                      });
                    }}
                    options={[
                      { value: 'Super Admin', label: 'Super Admin' },
                      { value: 'Staff', label: 'Staff' }
                    ]}
                    fullWidth
                    size="lg"
                    className="bg-[#f5f8fc] dark:bg-[#101520]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Account Status</label>
                  <CustomDropdown<UserAccount['status']>
                    value={userForm.status}
                    onChange={newStatus => setUserForm({ ...userForm, status: newStatus })}
                    options={[
                      { value: 'Active', label: 'Active' },
                      { value: 'Away', label: 'Away' },
                      { value: 'Suspended', label: 'Suspended' }
                    ]}
                    fullWidth
                    size="lg"
                    className="bg-[#f5f8fc] dark:bg-[#101520]"
                  />
                </div>
              </div>

              {/* Access Control & Platform Permissions (Web, Mobile, Full Control) */}
              <div className="pt-2 border-t border-[#dde7f4] dark:border-[#222b3b]">
                <div className="mb-2">
                  <label className="block font-semibold text-xs text-[#132030] dark:text-white">
                    Platform Access Control
                  </label>
                  <p className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">
                    Configure permissions for Web System, Mobile App, or Full Control.
                  </p>
                </div>

                <div className="space-y-1.5 bg-[#f2f7fd] dark:bg-[#111621] p-2 rounded-xl border border-[#dde7f4] dark:border-[#222b3b]">
                  {(() => {
                    const canWeb = parseBooleanAccess(userForm.can_access_web);
                    const canMobile = parseBooleanAccess(userForm.can_access_mobile);
                    const isFull = canWeb && canMobile;

                    return (
                      <>
                        {/* 1. Full Control Toggle */}
                        <div className="flex items-center justify-between gap-4 px-3 py-2.5 rounded-lg">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="font-semibold text-xs text-[#132030] dark:text-white flex items-center gap-1.5">
                                <span>Full Control (Web &amp; Mobile)</span>
                              </div>
                              <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] leading-relaxed">
                                Grant unrestricted access across both Web Admin System and Mobile Field App
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isFull}
                            onClick={() => {
                              const next = !isFull;
                              setUserForm(prev => ({
                                ...prev,
                                can_access_web: next,
                                can_access_mobile: next
                              }));
                            }}
                            className="tf-switch-md"
                            title="Toggle Full Control"
                          >
                            <span />
                          </button>
                        </div>

                        <div className="h-px mx-3 bg-[#dde7f4] dark:bg-[#222b3b]" />

                        {/* 2. Web System Control Toggle */}
                        <div className="flex items-center justify-between gap-4 px-3 py-2.5 rounded-lg">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-[#2563eb] dark:text-[#60a5fa] flex items-center justify-center shrink-0">
                              <Globe className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="font-semibold text-xs text-[#132030] dark:text-white flex items-center gap-1.5">
                                <span>Web System Control</span>
                              </div>
                              <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] leading-relaxed">
                                Authorize login to Web Admin Portal, registry management, audits &amp; settings
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={canWeb}
                            onClick={() => {
                              setUserForm(prev => ({
                                ...prev,
                                can_access_web: !parseBooleanAccess(prev.can_access_web)
                              }));
                            }}
                            className="tf-switch-md"
                            title="Toggle Web System Control"
                          >
                            <span />
                          </button>
                        </div>

                        <div className="h-px mx-3 bg-[#dde7f4] dark:bg-[#222b3b]" />

                        {/* 3. Mobile App Control Toggle */}
                        <div className="flex items-center justify-between gap-4 px-3 py-2.5 rounded-lg">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-[#2563eb] dark:text-[#60a5fa] flex items-center justify-center shrink-0">
                              <Smartphone className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="font-semibold text-xs text-[#132030] dark:text-white flex items-center gap-1.5">
                                <span>Mobile App Control</span>
                              </div>
                              <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4] leading-relaxed">
                                Authorize login to Android APK for field scanning, OCR &amp; GPS mapping
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={canMobile}
                            onClick={() => {
                              setUserForm(prev => ({
                                ...prev,
                                can_access_mobile: !parseBooleanAccess(prev.can_access_mobile)
                              }));
                            }}
                            className="tf-switch-md"
                            title="Toggle Mobile App Control"
                          >
                            <span />
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeUserModal}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-[#787774] dark:text-[#9b9a97] hover:text-[#132030] dark:hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium"
                >
                  {editingUser ? 'Save Account Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: CHANGE ADMIN / USER PROFILE PICTURE ==================== */}
      {avatarModalUser && (
        <div
          onClick={closeAvatarChanger}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#2a3447] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#dde7f4] dark:border-[#222b3b]">
              <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                Change Profile Picture — {avatarModalUser.name}
              </h3>
              <button
                type="button"
                onClick={closeAvatarChanger}
                className="text-[#586c85] hover:text-[#132030] dark:hover:text-white cursor-pointer transition-colors"
                title="Go back"
                aria-label="Go back"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3 py-2">
              <img
                src={avatarDraftUrl || avatarPresets.default || ''}
                alt={avatarModalUser.name}
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-full object-cover border-2 border-[#2563eb] shadow-md"
              />
              <label className="px-3.5 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#1a2230] hover:border-[#2563eb] text-xs font-medium cursor-pointer flex items-center gap-2">
                <Upload className="w-3.5 h-3.5 text-[#2563eb]" />
                <span>Upload Custom Photo from Laptop</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarFileUpload} />
              </label>
            </div>

            <div>
              <div className="text-xs font-medium text-[#586c85] dark:text-[#8b9bb4] mb-2">
                Or choose a Studio Portrait Preset:
              </div>
              <div className="grid grid-cols-4 gap-3">
                {Object.entries(avatarPresets)
                  .filter(([key]) => key !== 'default')
                  .map(([key, uri], idx) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAvatarDraftUrl(uri)}
                    className={`p-1.5 rounded-xl flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      avatarDraftUrl === uri ? 'bg-[#2563eb]/15 shadow-xs scale-105' : 'opacity-80 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <img src={uri} alt={`Profile ${idx + 1}`} className="w-12 h-12 rounded-full object-cover" />
                    <span className="text-[10px]">Avatar {idx + 1}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={closeAvatarChanger}
                className="px-4 py-2 rounded-xl text-xs font-medium text-[#787774] dark:text-[#9b9a97] hover:text-[#132030] dark:hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAvatar}
                className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium"
              >
                Save New Picture
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: DECEASED DETAIL & ROUTE MAP ==================== */}
      {detailRecord && (() => {
        const displayName =
          detailRecord.prefix && !detailRecord.full_name?.toLowerCase().startsWith(detailRecord.prefix.toLowerCase())
            ? `${detailRecord.prefix} ${detailRecord.full_name}`
            : detailRecord.full_name;
        const origin: [number, number] | null = detailUserCoords;
        const dest: [number, number] = [detailRecord.latitude, detailRecord.longitude];
        const distMeters = origin ? haversineMeters(origin[0], origin[1], dest[0], dest[1]) : null;

        return (
          <div
            onClick={() => setDetailRecord(null)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div
              onClick={e => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#2a3447] shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-[#dde7f4] dark:border-[#222b3b] bg-[#f5f8fc] dark:bg-[#101520] flex items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={resolveApiUrl(detailRecord.tombstone_image_url)}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="w-10 h-12 rounded-lg object-cover border border-[#cbd8ea] dark:border-[#2a3447] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-[#132030] dark:text-white truncate">
                        {displayName}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          detailRecord.status === 'Verified & Published'
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {detailRecord.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-0.5 truncate">
                      {detailRecord.cemetery_name} · Verified by {detailRecord.verified_by}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailRecord;
                      setDetailRecord(null);
                      openEditRecordModal(target);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#1a2230] border border-[#cbd8ea] dark:border-[#2a3447] text-xs font-medium text-[#132030] dark:text-white hover:bg-[#eef4fb] dark:hover:bg-[#222b3b] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#2563eb]" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailRecord(null)}
                    className="p-1.5 rounded-lg text-[#586c85] hover:text-[#132030] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body: Details + Interactive Route Map */}
              <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left: Deceased Information */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-xl overflow-hidden border border-[#dde7f4] dark:border-[#232c3d] bg-[#f5f8fc] dark:bg-[#101520] aspect-[4/3] flex items-center justify-center">
                    <img
                      src={resolveApiUrl(detailRecord.tombstone_image_url)}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="rounded-xl border border-[#dde7f4] dark:border-[#232c3d] bg-[#f5f8fc] dark:bg-[#101520] p-4 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">Birth Date</div>
                        <div className="font-mono font-semibold text-[#132030] dark:text-white mt-0.5">
                          {detailRecord.birth_date || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">Death Date</div>
                        <div className="font-mono font-semibold text-[#132030] dark:text-white mt-0.5">
                          {detailRecord.death_date || '—'}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">Cemetery Facility</div>
                      <div className="font-medium text-[#132030] dark:text-white mt-0.5">
                        {detailRecord.cemetery_name}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">Exact Grave GPS Coordinates</div>
                      <div className="font-mono text-[#132030] dark:text-white mt-0.5">
                        {detailRecord.latitude.toFixed(6)}° N, {detailRecord.longitude.toFixed(6)}° E
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-[#586c85] dark:text-[#8b9bb4]">Inscribed Epitaph</div>
                      <div className="text-[#2c3e55] dark:text-[#cbd5e1] italic mt-0.5 leading-relaxed">
                        {detailRecord.epitaph || 'No inscription epitaph recorded.'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Map from Current Location to Exact Deceased Location */}
                <div className="lg:col-span-7 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#132030] dark:text-white min-w-0">
                      <Navigation className="w-4 h-4 text-[#2563eb] shrink-0" />
                      <span className="truncate">Route: Current Location → Deceased Plot</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => resolveCurrentLocationForRecord(detailRecord)}
                        disabled={detailLocating}
                        className="px-2.5 py-1 rounded-lg bg-[#f5f8fc] dark:bg-[#101520] border border-[#cbd8ea] dark:border-[#2a3447] text-[11px] font-medium text-[#132030] dark:text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3 h-3 text-[#2563eb] shrink-0 ${detailLocating ? 'animate-spin' : ''}`} />
                        <span>{detailLocating ? 'Locating...' : 'Refresh My GPS'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailSatellite(s => !s)}
                        className="min-w-[92px] px-2.5 py-1 rounded-lg bg-[#f5f8fc] dark:bg-[#101520] border border-[#cbd8ea] dark:border-[#2a3447] text-[11px] font-medium text-[#132030] dark:text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Layers className="w-3 h-3 text-[#2563eb] shrink-0" />
                        <span>{detailSatellite ? '2D Street' : 'Satellite'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Distance & Walk Time Summary Bar */}
                  <div className="px-3.5 py-2.5 rounded-xl border border-[#dde7f4] dark:border-[#232c3d] bg-[#f5f8fc] dark:bg-[#101520] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-[#586c85] dark:text-[#8b9bb4]">
                      <MapPin className="w-3.5 h-3.5 text-[#2563eb] shrink-0" />
                      <span>
                        {detailOriginSimulated
                          ? 'Origin: Cemetery Entrance (GPS permission unavailable)'
                          : 'Origin: Your Current GPS Location'}
                      </span>
                    </div>
                    {distMeters !== null && (
                      <div className="flex items-center gap-2 font-mono font-semibold text-[#2563eb] dark:text-[#60a5fa]">
                        <span>{formatDistance(distMeters)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Footprints className="w-3.5 h-3.5" />
                          {formatWalkTime(distMeters)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="relative flex-1 min-h-[320px] rounded-xl overflow-hidden border border-[#cbd8ea] dark:border-[#2a3447] bg-[#e5e3df] dark:bg-[#141c28]">
                    <OfflineMap
                      title={`Route to ${displayName}`}
                      center={dest}
                      zoom={17}
                      satellite={detailSatellite}
                      markers={[
                        {
                          id: `rec-${detailRecord.id}`,
                          lat: dest[0],
                          lng: dest[1],
                          label: displayName,
                          detail: `${detailRecord.birth_date} – ${detailRecord.death_date}`,
                          color: '#2563eb'
                        }
                      ]}
                      selectedId={`rec-${detailRecord.id}`}
                      navigationRoute={
                        origin
                          ? {
                              origin,
                              destination: dest,
                              originLabel: detailOriginSimulated ? 'Cemetery Entrance' : 'My Current Location',
                              destLabel: displayName
                            }
                          : null
                      }
                      className="w-full h-full min-h-[320px]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== MODAL 4: ADD / EDIT DECEASED RECORD ==================== */}
      {recordModalOpen && (
        <div
          onClick={() => {
            setRecordModalOpen(false);
            setEditingRecord(null);
          }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#2a3447] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#dde7f4] dark:border-[#222b3b]">
              <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                {editingRecord ? `Edit Record: ${editingRecord.full_name}` : 'Add Deceased Registry Record'}
              </h3>
              <button onClick={() => setRecordModalOpen(false)} className="text-[#586c85]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRecord} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Honorific Prefix</label>
                <CustomDropdown<string>
                  value={recordForm.prefix}
                  onChange={val => setRecordForm(prev => ({ ...prev, prefix: val }))}
                  options={[
                    { value: '', label: 'None (No Prefix)' },
                    ...HONORIFIC_PREFIXES.map(p => ({ value: p, label: p }))
                  ]}
                  placeholder="Select honorific prefix..."
                  fullWidth
                  searchable
                  size="md"
                  ariaLabel="Record Honorific Prefix"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={recordForm.full_name}
                  onChange={e => setRecordForm({ ...recordForm, full_name: e.target.value })}
                  autoCapitalize="words"
                  className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Birth Date</label>
                  <input
                    type="date"
                    value={recordForm.birth_date}
                    onChange={e => setRecordForm({ ...recordForm, birth_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Death Date</label>
                  <input
                    type="date"
                    value={recordForm.death_date}
                    onChange={e => setRecordForm({ ...recordForm, death_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Status</label>
                <CustomDropdown<DeceasedRecord['status']>
                  value={recordForm.status}
                  onChange={newStatus => setRecordForm({ ...recordForm, status: newStatus })}
                  options={[
                    { value: 'Verified & Published', label: 'Verified & Published' },
                    { value: 'Pending Verification', label: 'Pending Verification' }
                  ]}
                  fullWidth
                  size="lg"
                  className="bg-[#f5f8fc] dark:bg-[#101520]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block font-medium whitespace-nowrap mb-1">GPS Latitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={recordForm.latitude}
                    onChange={e => setRecordForm({ ...recordForm, latitude: Number(e.target.value) })}
                    placeholder="e.g. 9.124501"
                    className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium whitespace-nowrap mb-1">GPS Longitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={recordForm.longitude}
                    onChange={e => setRecordForm({ ...recordForm, longitude: Number(e.target.value) })}
                    placeholder="e.g. 125.534120"
                    className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] font-mono tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Inscribed Epitaph</label>
                <textarea
                  rows={2}
                  value={recordForm.epitaph}
                  onChange={e => setRecordForm({ ...recordForm, epitaph: e.target.value })}
                  autoCapitalize="sentences"
                  className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520]"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRecordModalOpen(false)}
                  className="px-4 py-2 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 5: MEMORIAL MARKER CALIBRATION ==================== */}
      {plotEditModalOpen && selectedPlotObj && (
        <div
          onClick={() => setPlotEditModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#2a3447] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#dde7f4] dark:border-[#222b3b]">
              <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                Calibrate Coordinates
              </h3>
              <button onClick={() => setPlotEditModalOpen(false)} className="text-[#586c85]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePlotCalibration} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Occupancy Status</label>
                <CustomDropdown<CemeteryPlot['status']>
                  value={plotForm.status}
                  onChange={newStatus => setPlotForm({ ...plotForm, status: newStatus })}
                  options={[
                    { value: 'Occupied', label: 'Occupied' },
                    { value: 'Recently Buried', label: 'Recently Buried' },
                    { value: 'Reserved', label: 'Reserved' },
                    { value: 'Available', label: 'Available' }
                  ]}
                  fullWidth
                  size="lg"
                  className="bg-[#f5f8fc] dark:bg-[#101520]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Occupant / Reservation Holder</label>
                <input
                  type="text"
                  value={plotForm.occupant_name}
                  onChange={e => setPlotForm({ ...plotForm, occupant_name: e.target.value })}
                  autoCapitalize="words"
                  className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={plotForm.latitude}
                    onChange={e => setPlotForm({ ...plotForm, latitude: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={plotForm.longitude}
                    onChange={e => setPlotForm({ ...plotForm, longitude: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] font-mono"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPlotEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563eb] text-white font-medium"
                >
                  Save Calibration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 6: BATCH CSV / EXCEL IMPORTER ==================== */}
      {importModalOpen && (
        <div
          onClick={() => setImportModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#2a3447] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#dde7f4] dark:border-[#222b3b]">
              <div>
                <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                  Batch Import Cemetery Registry (CSV / Excel)
                </h3>
                <p className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                  Automatically validates records and imports registry details
                </p>
              </div>
              <button onClick={() => setImportModalOpen(false)} className="text-[#586c85]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="border-2 border-dashed border-[#c3d3e8] dark:border-[#2a3447] rounded-2xl p-6 text-center space-y-3 bg-[#f5f8fc] dark:bg-[#101520]">
              <FileSpreadsheet className="w-8 h-8 text-[#2563eb] mx-auto" />
              <div className="text-xs font-medium text-[#132030] dark:text-white">
                Select a CSV file with columns: full_name, birth_date, death_date
              </div>
              <div className="flex items-center justify-center gap-2.5">
                <label className="px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium cursor-pointer">
                  <span>Choose CSV File</span>
                  <input type="file" accept=".csv" className="hidden" onChange={handleCsvFileSelect} />
                </label>
                <button
                  type="button"
                  onClick={loadSampleCsvBatch}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium"
                >
                  Load Sample Municipal Batch (3 rows)
                </button>
              </div>
            </div>

            {csvPreviewRows.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold">
                  Staged Records for Validation ({csvPreviewRows.length}):
                </div>
                <div className="max-h-36 overflow-y-auto rounded-xl border border-[#cbd8ea] dark:border-[#252f42] p-2.5 text-xs space-y-1 font-mono">
                  {csvPreviewRows.map((row, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>{row.full_name || row.FullName}</span>
                      <span className="text-[#2563eb]">{row.cemetery_name || 'Cabadbaran Memorial'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-4 py-2 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCommitCsvImport}
                className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium"
              >
                Validate &amp; Import Records
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 6b: EDIT CEMETERY FACILITY ==================== */}
      {editingCemetery && (
        <div
          onClick={() => setEditingCemetery(null)}
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#2a3447] shadow-2xl p-6 space-y-4 text-[#132030] dark:text-white"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#dde7f4] dark:border-[#222b3b]">
              <div>
                <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                  Edit Cemetery Facility
                </h3>
                <p className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                  Update cemetery facility name, address, and GPS coordinates
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCemetery(null)}
                className="text-[#586c85] hover:text-[#132030] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCemeteryEdit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                  Cemetery Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={cemeteryForm.name}
                  onChange={e => setCemeteryForm({ ...cemeteryForm, name: e.target.value })}
                  placeholder="e.g. Cabadbaran Memorial Garden"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                />
              </div>

              {/* Province and City Dropdown Menus */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                    Province <span className="text-rose-500">*</span>
                  </label>
                  <CustomDropdown<string>
                    fullWidth
                    size="md"
                    placeholder="Select Province..."
                    value={cemeteryForm.province}
                    onChange={p => {
                      setCemeteryForm(prev => ({
                        ...prev,
                        province: p,
                        city: '',
                        address: p
                      }));
                    }}
                    options={PHILIPPINE_PROVINCES.map(prov => ({
                      value: prov,
                      label: prov
                    }))}
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                    City / Municipality <span className="text-rose-500">*</span>
                  </label>
                  <CustomDropdown<string>
                    fullWidth
                    size="md"
                    disabled={!cemeteryForm.province}
                    placeholder={cemeteryForm.province ? 'Select City / Municipality...' : 'Select a province first'}
                    value={cemeteryForm.city}
                    onChange={c => {
                      setCemeteryForm(prev => ({
                        ...prev,
                        city: c,
                        address: c && prev.province ? `${c}, ${prev.province}` : c || prev.province
                      }));
                    }}
                    options={getCitiesAndMunicipalities(cemeteryForm.province).map(city => ({
                      value: city,
                      label: city
                    }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                    GPS Latitude <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={cemeteryForm.latitude}
                    onChange={e => setCemeteryForm({ ...cemeteryForm, latitude: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                    GPS Longitude <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={cemeteryForm.longitude}
                    onChange={e => setCemeteryForm({ ...cemeteryForm, longitude: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 text-xs border-t border-[#dde7f4] dark:border-[#222b3b]">
                <button
                  type="button"
                  onClick={() => setEditingCemetery(null)}
                  className="px-4 py-2 rounded-xl text-[#586c85] dark:text-[#8b9bb4] hover:bg-[#efefed] dark:hover:bg-[#202020] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium shadow-xs transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 6c: CREATE CEMETERY FACILITY ==================== */}
      {showCreateCemeteryForm && (
        <div
          onClick={() => setShowCreateCemeteryForm(false)}
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#2a3447] shadow-2xl p-6 space-y-4 text-[#132030] dark:text-white animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#dde7f4] dark:border-[#222b3b]">
              <div>
                <h3 className="text-sm font-semibold text-[#132030] dark:text-white">
                  Create Cemetery Facility
                </h3>
                <p className="text-xs text-[#586c85] dark:text-[#8b9bb4]">
                  Register a new cemetery facility with name, address, and GPS coordinates
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateCemeteryForm(false)}
                className="text-[#586c85] hover:text-[#132030] dark:hover:text-white cursor-pointer"
                title="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCemetery} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                  Cemetery Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newCemeteryName}
                  onChange={e => setNewCemeteryName(e.target.value)}
                  placeholder="e.g. Cabadbaran North Memorial Park"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                />
              </div>

              {/* Province and City Dropdown Menus */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                    Province <span className="text-rose-500">*</span>
                  </label>
                  <CustomDropdown<string>
                    fullWidth
                    size="md"
                    placeholder="Select Province..."
                    value={newCemeteryProvince}
                    onChange={p => {
                      setNewCemeteryProvince(p);
                      setNewCemeteryCity('');
                      setNewCemeteryAddress(p);
                    }}
                    options={PHILIPPINE_PROVINCES.map(prov => ({
                      value: prov,
                      label: prov
                    }))}
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                    City / Municipality <span className="text-rose-500">*</span>
                  </label>
                  <CustomDropdown<string>
                    fullWidth
                    size="md"
                    disabled={!newCemeteryProvince}
                    placeholder={newCemeteryProvince ? 'Select City / Municipality...' : 'Select a province first'}
                    value={newCemeteryCity}
                    onChange={c => {
                      setNewCemeteryCity(c);
                      setNewCemeteryAddress(c && newCemeteryProvince ? `${c}, ${newCemeteryProvince}` : c || newCemeteryProvince);
                    }}
                    options={getCitiesAndMunicipalities(newCemeteryProvince).map(city => ({
                      value: city,
                      label: city
                    }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                    GPS Latitude <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={newCemeteryLat}
                    onChange={e => setNewCemeteryLat(e.target.value)}
                    placeholder="e.g. 9.090970"
                    className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#2c3e55] dark:text-[#cbd5e1] mb-1">
                    GPS Longitude <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={newCemeteryLng}
                    onChange={e => setNewCemeteryLng(e.target.value)}
                    placeholder="e.g. 125.541531"
                    className="w-full px-3 py-2 rounded-xl border border-[#c3d3e8] dark:border-[#2a3447] bg-[#f5f8fc] dark:bg-[#101520] text-[#132030] dark:text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 text-xs border-t border-[#dde7f4] dark:border-[#222b3b]">
                <button
                  type="button"
                  onClick={() => setShowCreateCemeteryForm(false)}
                  className="px-4 py-2 rounded-xl text-[#586c85] dark:text-[#8b9bb4] hover:bg-[#efefed] dark:hover:bg-[#202020] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium shadow-xs transition-colors cursor-pointer"
                >
                  Create Cemetery
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 7: GLOBAL DELETE CONFIRMATION POPUP ==================== */}
      {deleteConfirmModal.isOpen && (
        <div
          onClick={closeDeleteConfirmation}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 dark:bg-black/70 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div
            onClick={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-[#fafcff] dark:bg-[#151b26] border border-[#cbd8ea] dark:border-[#232c3d] shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150 text-[#132030] dark:text-white"
          >
            {/* Header: Alert/Trash Badge + Title & Description */}
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-[#132030] dark:text-white">
                  {deleteConfirmModal.title}
                </h3>
                <p className="text-xs text-[#586c85] dark:text-[#8b9bb4] mt-1 leading-relaxed">
                  {deleteConfirmModal.message}
                </p>
              </div>
            </div>

            {/* Target Item Pill */}
            {deleteConfirmModal.itemName && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#f5f8fc] dark:bg-[#101520] border border-[#c3d3e8]/70 dark:border-[#2a3447] text-xs font-mono font-medium text-rose-600 dark:text-rose-400 break-all flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                <span className="truncate">{deleteConfirmModal.itemName}</span>
              </div>
            )}

            {/* Action Buttons: Wash gray color text-only Cancel + Red fill box Delete */}
            <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#e8eef6] dark:border-[#1e2636]">
              <button
                type="button"
                onClick={closeDeleteConfirmation}
                disabled={isDeletingItem}
                className="px-4 py-2 text-xs font-medium text-[#787774] dark:text-[#9b9a97] hover:text-[#132030] dark:hover:text-white transition-colors cursor-pointer bg-transparent shadow-none outline-none"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingItem}
                onClick={async () => {
                  const targetName = deleteConfirmModal.itemName;
                  setIsDeletingItem(true);
                  try {
                    await deleteConfirmModal.onConfirm();
                    closeDeleteConfirmation();
                    // Trigger Delete Success Animation Pop-up
                    setDeleteSuccessPopup({
                      show: true,
                      itemName: targetName
                    });
                    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
                    deleteTimerRef.current = setTimeout(() => {
                      setDeleteSuccessPopup(null);
                    }, 1200);
                  } catch {
                    closeDeleteConfirmation();
                  } finally {
                    setIsDeletingItem(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-semibold shadow-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                {isDeletingItem ? (
                  <>
                    <RefreshCw data-preserve-color="true" data-icon="white" color="#ffffff" className="w-3.5 h-3.5 animate-spin text-white stroke-white" style={{ color: '#ffffff', stroke: '#ffffff' }} />
                    <span className="text-white">Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 data-preserve-color="true" data-icon="white" color="#ffffff" className="w-3.5 h-3.5 text-white stroke-white" style={{ color: '#ffffff', stroke: '#ffffff' }} />
                    <span className="text-white">Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Successfully Deleted Modal Pop-up with Blue Check Animation */}
      {deleteSuccessPopup?.show && (
        <div
          className="fixed inset-0 z-[110] bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 transition-opacity animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-success-title"
          onClick={() => setDeleteSuccessPopup(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-[340px] rounded-2xl bg-white dark:bg-[#202020] border border-[#e6e5e3] dark:border-[#333333] shadow-2xl p-7 flex flex-col items-center text-center animate-login-popup"
          >
            {/* Checkmark Animation Container */}
            <div className="relative mb-4 flex items-center justify-center w-20 h-20">
              {/* Radiant Pulsing Ring */}
              <div className="absolute inset-1 rounded-full bg-[#2383e2]/20 dark:bg-blue-400/20 animate-ping opacity-60" />

              {/* Circular Badge with Spring Bounce */}
              <div className="relative w-16 h-16 rounded-full bg-blue-50/80 dark:bg-blue-950/40 border-2 border-[#2383e2] dark:border-blue-400 flex items-center justify-center shadow-md animate-checkmark-bounce">
                <svg
                  className="w-8 h-8 text-[#2383e2] dark:text-blue-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline
                    points="4 12 9 17 20 6"
                    className="animate-checkmark-draw"
                  />
                </svg>
              </div>
            </div>

            {/* Title & Subtitle */}
            <h2
              id="delete-success-title"
              className="text-lg font-bold text-[#111111] dark:text-white tracking-tight mb-1"
            >
              Successfully deleted
            </h2>
            <p className="text-xs text-[#787774] dark:text-[#9b9a97] leading-relaxed">
              {deleteSuccessPopup.itemName
                ? `${deleteSuccessPopup.itemName} has been permanently deleted.`
                : 'The item has been permanently removed.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}