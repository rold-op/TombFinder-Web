import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import mysql from 'mysql2/promise';

const SQLITE_FILE = path.join(process.cwd(), 'data', 'tombfinder.db');

const MYSQL_CONFIG = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || 'admin',
  database: process.env.MYSQL_DATABASE || 'tombfinder'
};

const TABLES = {
  users: {
    id: 'INT',
    name: 'VARCHAR(255)',
    email: 'VARCHAR(255)',
    password: 'VARCHAR(255)',
    role: 'VARCHAR(50)',
    status: 'VARCHAR(50)',
    avatar_url: 'TEXT',
    last_active: 'VARCHAR(50)',
    is_current_admin: 'TINYINT(1)',
    can_access_web: 'TINYINT(1)',
    can_access_mobile: 'TINYINT(1)'
  },
  deceased_records: {
    id: 'INT',
    full_name: 'VARCHAR(255)',
    first_name: 'VARCHAR(255)',
    surname: 'VARCHAR(255)',
    middle_initial: 'VARCHAR(50)',
    suffix: 'VARCHAR(50)',
    birth_date: 'VARCHAR(50)',
    death_date: 'VARCHAR(50)',
    cemetery_name: 'VARCHAR(255)',
    latitude: 'DOUBLE',
    longitude: 'DOUBLE',
    tombstone_image_url: 'MEDIUMTEXT',
    epitaph: 'TEXT',
    ocr_confidence: 'DOUBLE',
    verified_by: 'VARCHAR(255)',
    status: 'VARCHAR(50)',
    ocr_task_id: 'INT',
    created_at: 'VARCHAR(50)'
  },
  ocr_tasks: {
    id: 'INT',
    filename: 'VARCHAR(255)',
    image_url: 'MEDIUMTEXT',
    raw_extracted_text: 'MEDIUMTEXT',
    confidence_score: 'DOUBLE',
    angle_classification: 'VARCHAR(50)',
    ocr_engine: 'VARCHAR(100)',
    bounding_boxes: 'LONGTEXT',
    suggested_name: 'VARCHAR(255)',
    first_name: 'VARCHAR(255)',
    surname: 'VARCHAR(255)',
    middle_initial: 'VARCHAR(50)',
    suffix: 'VARCHAR(50)',
    suggested_birth_date: 'VARCHAR(50)',
    suggested_death_date: 'VARCHAR(50)',
    suggested_epitaph: 'TEXT',
    cemetery_name: 'VARCHAR(255)',
    latitude: 'DOUBLE',
    longitude: 'DOUBLE',
    captured_by: 'VARCHAR(255)',
    status: 'VARCHAR(50)',
    created_at: 'VARCHAR(50)'
  },
  cemetery_plots: {
    id: 'INT',
    status: 'VARCHAR(50)',
    occupant_name: 'VARCHAR(255)',
    lifespan: 'VARCHAR(100)',
    record_id: 'INT',
    latitude: 'DOUBLE',
    longitude: 'DOUBLE',
    elevation_m: 'DOUBLE',
    tombstone_image_url: 'MEDIUMTEXT'
  },
  audit_logs: {
    id: 'INT',
    action: 'VARCHAR(255)',
    actor: 'VARCHAR(255)',
    category: 'VARCHAR(100)',
    details: 'TEXT',
    timestamp: 'VARCHAR(50)'
  },
  cemeteries: {
    id: 'VARCHAR(100)',
    name: 'VARCHAR(255)',
    address: 'TEXT',
    latitude: 'DOUBLE',
    longitude: 'DOUBLE'
  }
};

async function migrate() {
  console.log(`[Migration] Reading SQLite database from: ${SQLITE_FILE}`);
  if (!fs.existsSync(SQLITE_FILE)) {
    throw new Error(`SQLite database not found at ${SQLITE_FILE}`);
  }
  const sqliteDb = new DatabaseSync(SQLITE_FILE);

  console.log(`[Migration] Connecting to MySQL at ${MYSQL_CONFIG.host}:${MYSQL_CONFIG.port} ...`);
  const rootConn = await mysql.createConnection({
    host: MYSQL_CONFIG.host,
    port: MYSQL_CONFIG.port,
    user: MYSQL_CONFIG.user,
    password: MYSQL_CONFIG.password
  });
  await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${MYSQL_CONFIG.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
  await rootConn.end();

  const conn = await mysql.createConnection(MYSQL_CONFIG);
  console.log(`[Migration] Connected to MySQL database "${MYSQL_CONFIG.database}".`);

  for (const [table, columns] of Object.entries(TABLES)) {
    console.log(`[Migration] Creating table \`${table}\`...`);
    const colDefs = Object.entries(columns)
      .map(([name, type]) => `\`${name}\` ${type}`)
      .join(', ');
    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`${table}\` (
        \`_ord\` INT PRIMARY KEY,
        ${colDefs}
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Fetch existing rows from SQLite
    let sqliteRows = [];
    try {
      sqliteRows = sqliteDb.prepare(`SELECT * FROM "${table}" ORDER BY _ord ASC`).all();
    } catch (e) {
      console.warn(`[Migration] Could not query SQLite table "${table}":`, e.message);
    }

    console.log(`[Migration] Table \`${table}\` has ${sqliteRows.length} rows in SQLite.`);

    // Clear existing MySQL table to guarantee 1:1 match
    await conn.query(`TRUNCATE TABLE \`${table}\`;`);

    if (sqliteRows.length > 0) {
      const colNames = Object.keys(columns);
      const placeholders = ['?', ...colNames.map(() => '?')].join(', ');
      const insertSql = `INSERT INTO \`${table}\` (\`_ord\`, ${colNames.map(c => `\`${c}\``).join(', ')}) VALUES (${placeholders})`;

      for (const row of sqliteRows) {
        const values = [
          row._ord ?? 0,
          ...colNames.map(col => {
            const val = row[col];
            if (val === undefined || val === null) return null;
            return val;
          })
        ];
        await conn.execute(insertSql, values);
      }
      console.log(`[Migration] Successfully transferred ${sqliteRows.length} rows into MySQL \`${table}\`.`);
    }
  }

  await conn.end();
  console.log('[Migration] Migration from SQLite to MySQL completed successfully!');
}

migrate().catch(err => {
  console.error('[Migration Error]:', err);
  process.exit(1);
});

