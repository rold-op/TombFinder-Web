// Runs a Python script with the project's virtual environment (backend/venv) if it exists.
//   node scripts/run-python.mjs backend/setup_ocr_models.py
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const venv = process.platform === 'win32'
  ? path.join('backend', 'venv', 'Scripts', 'python.exe')
  : path.join('backend', 'venv', 'bin', 'python');
const python = process.env.TOMBFINDER_PYTHON || (fs.existsSync(venv) ? venv : process.platform === 'win32' ? 'python' : 'python3');

const result = spawnSync(python, process.argv.slice(2), { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
if (result.error) {
  console.error(`Could not run Python (${python}): ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 0);

