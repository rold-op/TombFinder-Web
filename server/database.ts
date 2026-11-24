import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import mysql, { Pool } from 'mysql2/promise';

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

export interface CemeteryFacility {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface DatabaseSchema {
  users: UserAccount[];
  deceased_records: DeceasedRecord[];
  ocr_tasks: OCRTask[];
  cemetery_plots: CemeteryPlot[];
  audit_logs: AuditLog[];
  cemeteries: CemeteryFacility[];
}

// ==================== DATABASE CONFIGURATION ====================
const DATA_DIR = path.join(process.cwd(), 'data');
const SQLITE_FILE = path.join(DATA_DIR, 'tombfinder.db');
const LEGACY_JSON_FILE = path.join(DATA_DIR, 'tombfinder_db.json');

const MYSQL_CONFIG = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || 'admin',
  database: process.env.MYSQL_DATABASE || 'tombfinder'
};

type ColumnType = 'INTEGER' | 'REAL' | 'TEXT' | 'BOOL' | 'JSON';
type TableName = keyof DatabaseSchema;

const TABLES: Record<TableName, Record<string, ColumnType>> = {
  users: {
    id: 'INTEGER',
    name: 'TEXT',
    email: 'TEXT',
    password: 'TEXT',
    role: 'TEXT',
    status: 'TEXT',
    avatar_url: 'TEXT',
    last_active: 'TEXT',
    is_current_admin: 'BOOL',
    can_access_web: 'BOOL',
    can_access_mobile: 'BOOL'
  },
  deceased_records: {
    id: 'INTEGER',
    full_name: 'TEXT',
    prefix: 'TEXT',
    first_name: 'TEXT',
    surname: 'TEXT',
    middle_initial: 'TEXT',
    suffix: 'TEXT',
    birth_date: 'TEXT',
    death_date: 'TEXT',
    cemetery_name: 'TEXT',
    latitude: 'REAL',
    longitude: 'REAL',
    tombstone_image_url: 'TEXT',
    epitaph: 'TEXT',
    ocr_confidence: 'REAL',
    verified_by: 'TEXT',
    status: 'TEXT',
    ocr_task_id: 'INTEGER',
    created_at: 'TEXT'
  },
  ocr_tasks: {
    id: 'INTEGER',
    filename: 'TEXT',
    image_url: 'TEXT',
    raw_extracted_text: 'TEXT',
    confidence_score: 'REAL',
    angle_classification: 'TEXT',
    ocr_engine: 'TEXT',
    bounding_boxes: 'JSON',
    suggested_name: 'TEXT',
    prefix: 'TEXT',
    first_name: 'TEXT',
    surname: 'TEXT',
    middle_initial: 'TEXT',
    suffix: 'TEXT',
    suggested_birth_date: 'TEXT',
    suggested_death_date: 'TEXT',
    suggested_epitaph: 'TEXT',
    cemetery_name: 'TEXT',
    latitude: 'REAL',
    longitude: 'REAL',
    captured_by: 'TEXT',
    status: 'TEXT',
    created_at: 'TEXT'
  },
  cemetery_plots: {
    id: 'INTEGER',
    status: 'TEXT',
    occupant_name: 'TEXT',
    lifespan: 'TEXT',
    record_id: 'INTEGER',
    latitude: 'REAL',
    longitude: 'REAL',
    elevation_m: 'REAL',
    tombstone_image_url: 'TEXT'
  },
  audit_logs: {
    id: 'INTEGER',
    action: 'TEXT',
    actor: 'TEXT',
    category: 'TEXT',
    details: 'TEXT',
    timestamp: 'TEXT'
  },
  cemeteries: {
    id: 'TEXT',
    name: 'TEXT',
    address: 'TEXT',
    latitude: 'REAL',
    longitude: 'REAL'
  }
};

const TABLE_NAMES = Object.keys(TABLES) as TableName[];

function emptyDb(): DatabaseSchema {
  return {
    users: [],
    deceased_records: [],
    ocr_tasks: [],
    cemetery_plots: [],
    audit_logs: [],
    cemeteries: []
  };
}

function mySqlColDef(type: ColumnType): string {
  switch (type) {
    case 'BOOL':
      return 'TINYINT(1)';
    case 'JSON':
      return 'LONGTEXT';
    case 'INTEGER':
      return 'INT';
    case 'REAL':
      return 'DOUBLE';
    default:
      return 'MEDIUMTEXT';
  }
}

function sqliteColDef(t: ColumnType): string {
  if (t === 'BOOL') return 'INTEGER';
  if (t === 'JSON') return 'TEXT';
  return t;
}

function formatSqlTimestamp(value: unknown): string {
  if (!value) return new Date().toISOString().replace('T', ' ').slice(0, 19);
  try {
    const d = new Date(String(value));
    if (!isNaN(d.getTime())) {
      return d.toISOString().replace('T', ' ').slice(0, 19);
    }
  } catch {}
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function toSqlValue(value: unknown, type: ColumnType, colName?: string): string | number | null {
  if (value === undefined || value === null) return null;
  if (colName && (colName === 'created_at' || colName === 'updated_at' || colName === 'processed_at')) {
    return formatSqlTimestamp(value);
  }
  switch (type) {
    case 'BOOL':
      return value ? 1 : 0;
    case 'JSON':
      return typeof value === 'string' ? value : JSON.stringify(value);
    case 'INTEGER':
    case 'REAL': {
      const n = Number(value);
      return Number.isFinite(n) ? n : null;
    }
    default:
      return String(value);
  }
}

function fromSqlRow(row: Record<string, unknown>, columns: Record<string, ColumnType>): Record<string, unknown> {
  const obj: Record<string, unknown> = {};
  for (const [name, type] of Object.entries(columns)) {
    const v = row[name];
    if (v === null || v === undefined) continue;
    if (type === 'BOOL') obj[name] = Boolean(v);
    else if (type === 'JSON') {
      try {
        obj[name] = typeof v === 'object' ? v : JSON.parse(String(v));
      } catch {
        obj[name] = [];
      }
    } else if (type === 'INTEGER' || type === 'REAL') obj[name] = Number(v);
    else obj[name] = v;
  }
  return obj;
}

// Global active in-memory cache and connection handles
let cachedDb: DatabaseSchema | null = null;
let mysqlPool: Pool | null = null;
let sqliteConn: DatabaseSync | null = null;
let isUsingMySql = false;

// ==================== SQLITE ADAPTER (Offline fallback & backup) ====================
function getSqliteConnection(): DatabaseSync {
  if (sqliteConn) return sqliteConn;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const isNewFile = !fs.existsSync(SQLITE_FILE);
  const db = new DatabaseSync(SQLITE_FILE);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');
  db.exec('DROP TABLE IF EXISTS "disease_image_cases"; DROP TABLE IF EXISTS "diseases_master";');

  for (const table of TABLE_NAMES) {
    const cols = Object.entries(TABLES[table])
      .map(([name, type]) => `"${name}" ${sqliteColDef(type)}`)
      .join(', ');
    db.exec(`CREATE TABLE IF NOT EXISTS "${table}" (_ord INTEGER PRIMARY KEY, ${cols});`);

    const existing = new Set(
      (db.prepare(`PRAGMA table_info("${table}")`).all() as Array<{ name: string }>).map(c => c.name)
    );
    for (const [name, type] of Object.entries(TABLES[table])) {
      if (!existing.has(name)) {
        db.exec(`ALTER TABLE "${table}" ADD COLUMN "${name}" ${sqliteColDef(type)};`);
      }
    }
  }

  sqliteConn = db;

  if (isNewFile && fs.existsSync(LEGACY_JSON_FILE)) {
    try {
      const legacy = JSON.parse(fs.readFileSync(LEGACY_JSON_FILE, 'utf-8')) as Partial<DatabaseSchema>;
      const merged = { ...emptyDb(), ...legacy };
      const hasData = TABLE_NAMES.some(t => (merged[t] as unknown[]).length > 0);
      if (hasData) {
        writeAllSqlite(db, merged);
      }
    } catch (e) {
      console.warn('[TombFinder DB] Could not migrate legacy JSON database:', e);
    }
  }

  return db;
}

function writeAllSqlite(db: DatabaseSync, data: DatabaseSchema): void {
  db.exec('BEGIN');
  try {
    for (const table of TABLE_NAMES) {
      const columns = TABLES[table];
      const names = Object.keys(columns);
      db.exec(`DELETE FROM "${table}";`);
      const insert = db.prepare(
        `INSERT INTO "${table}" (_ord, ${names.map(n => `"${n}"`).join(', ')}) VALUES (?, ${names.map(() => '?').join(', ')})`
      );
      const rows = (data[table] || []) as unknown as Array<Record<string, unknown>>;
      rows.forEach((row, index) => {
        insert.run(index, ...names.map(n => toSqlValue(row[n], columns[n], n)));
      });
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function loadFromSqlite(): DatabaseSchema {
  const db = getSqliteConnection();
  const result = emptyDb() as unknown as Record<TableName, unknown[]>;
  for (const table of TABLE_NAMES) {
    const rows = db.prepare(`SELECT * FROM "${table}" ORDER BY _ord ASC`).all() as Array<Record<string, unknown>>;
    result[table] = rows.map(r => {
      const item = fromSqlRow(r, TABLES[table]);
      if (table === 'users') {
        const user = item as unknown as UserAccount;
        const isDenied = (val: unknown) => val === false || val === 0 || val === '0' || val === 'false';
        user.can_access_web = !isDenied(user.can_access_web);
        user.can_access_mobile = !isDenied(user.can_access_mobile);
      }
      return item;
    });
  }

  const typedResult = result as unknown as DatabaseSchema;
  return typedResult;
}

// ==================== MYSQL ADAPTER (Primary Storage) ====================
async function ensureMySqlSchema(pool: Pool): Promise<void> {
  // Clean up any deprecated tables
  try {
    await pool.query(`DROP TABLE IF EXISTS \`disease_image_cases\`;`);
    await pool.query(`DROP TABLE IF EXISTS \`diseases_master\`;`);
  } catch {}

  // Generate all canonical TombFinder tables
  for (const table of TABLE_NAMES) {
    const columns = TABLES[table];
    const colDefs = Object.entries(columns)
      .map(([name, type]) => `\`${name}\` ${mySqlColDef(type)}`)
      .join(', ');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`${table}\` (
        \`_ord\` INT PRIMARY KEY,
        ${colDefs}
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    const [existingCols] = await pool.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`,
      [MYSQL_CONFIG.database, table]
    ) as [Array<{ COLUMN_NAME: string }>, unknown];
    const colSet = new Set(existingCols.map(c => c.COLUMN_NAME));
    for (const [colName, colType] of Object.entries(columns)) {
      if (!colSet.has(colName)) {
        await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${colName}\` ${mySqlColDef(colType)};`);
      }
    }
  }
}

async function loadFromMySql(pool: Pool): Promise<DatabaseSchema> {
  const result = emptyDb() as unknown as Record<TableName, unknown[]>;
  for (const table of TABLE_NAMES) {
    const [rows] = await pool.query(`SELECT * FROM \`${table}\` ORDER BY \`_ord\` ASC`) as [Array<Record<string, unknown>>, unknown];
    result[table] = rows.map(r => {
      const item = fromSqlRow(r, TABLES[table]);
      if (table === 'users') {
        const user = item as unknown as UserAccount;
        const isDenied = (val: unknown) => val === false || val === 0 || val === '0' || val === 'false';
        user.can_access_web = !isDenied(user.can_access_web);
        user.can_access_mobile = !isDenied(user.can_access_mobile);
      }
      return item;
    });
  }

  return result as unknown as DatabaseSchema;
}

async function persistToMySql(pool: Pool, data: DatabaseSchema): Promise<void> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('SET FOREIGN_KEY_CHECKS = 0;');
    for (const table of TABLE_NAMES) {
      const columns = TABLES[table];
      const colNames = Object.keys(columns);
      const rows = (data[table] || []) as unknown as Array<Record<string, unknown>>;

      await conn.query(`DELETE FROM \`${table}\`;`);

      if (rows.length > 0) {
        const placeholders = ['?', ...colNames.map(() => '?')].join(', ');
        const insertSql = `INSERT INTO \`${table}\` (\`_ord\`, ${colNames.map(c => `\`${c}\``).join(', ')}) VALUES (${placeholders})`;

        for (let idx = 0; idx < rows.length; idx++) {
          const row = rows[idx];
          const values = [
            idx,
            ...colNames.map(col => toSqlValue(row[col], columns[col], col))
          ];
          await conn.execute(insertSql, values);
        }
      }
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1;');
    await conn.commit();
  } catch (err) {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1;').catch(() => {});
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// ==================== INITIALIZATION & PUBLIC API ====================
export async function initDb(): Promise<DatabaseSchema> {
  try {
    console.log(`[TombFinder DB] Connecting to MySQL at ${MYSQL_CONFIG.host}:${MYSQL_CONFIG.port} ...`);
    const rootConn = await mysql.createConnection({
      host: MYSQL_CONFIG.host,
      port: MYSQL_CONFIG.port,
      user: MYSQL_CONFIG.user,
      password: MYSQL_CONFIG.password
    });
    await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${MYSQL_CONFIG.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await rootConn.end();

    mysqlPool = mysql.createPool({
      ...MYSQL_CONFIG,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    await ensureMySqlSchema(mysqlPool);

    // Check if MySQL has existing records; if empty, migrate from SQLite
    const [userRows] = await mysqlPool.query('SELECT count(*) as count FROM users') as [Array<{ count: number }>, unknown];
    if (userRows[0]?.count === 0 && fs.existsSync(SQLITE_FILE)) {
      console.log('[TombFinder DB] MySQL is empty. Migrating existing SQLite data into MySQL...');
      const sqliteData = loadFromSqlite();
      await persistToMySql(mysqlPool, sqliteData);
      console.log('[TombFinder DB] Initial SQLite migration into MySQL finished.');
    }

    cachedDb = await loadFromMySql(mysqlPool);
    isUsingMySql = true;
    console.log(`[TombFinder DB] MySQL database ready (host: ${MYSQL_CONFIG.host}, database: ${MYSQL_CONFIG.database})`);
    return cachedDb;
  } catch (err: any) {
    console.warn(`[TombFinder DB] MySQL connection unavailable (${err.message}). Falling back to SQLite engine.`);
    cachedDb = loadFromSqlite();
    isUsingMySql = false;
    return cachedDb;
  }
}

export function loadDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  // If called before initDb completes, load from SQLite or initialize cache
  cachedDb = loadFromSqlite();
  return cachedDb;
}

export function saveDb(data: DatabaseSchema): void {
  cachedDb = { ...emptyDb(), ...data };

  // Asynchronously persist to MySQL if active
  if (isUsingMySql && mysqlPool) {
    persistToMySql(mysqlPool, cachedDb).catch(err => {
      console.error('[TombFinder DB] MySQL persist error:', err);
    });
  }

  // Also maintain SQLite offline backup
  try {
    writeAllSqlite(getSqliteConnection(), cachedDb);
  } catch (err) {
    console.error('[TombFinder DB] SQLite backup error:', err);
  }
}

export function appendAuditLog(
  db: DatabaseSchema,
  action: string,
  actor: string,
  category: AuditLog['category'],
  details: string
) {
  const nextId = db.audit_logs.length > 0 ? Math.max(...db.audit_logs.map(a => a.id)) + 1 : 1;
  db.audit_logs.unshift({
    id: nextId,
    action,
    actor,
    category,
    details,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19)
  });
}

export function isMySqlConnected(): boolean {
  return isUsingMySql;
}

export function getMySqlPool(): Pool | null {
  return mysqlPool;
}
