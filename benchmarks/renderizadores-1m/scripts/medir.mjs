/**
 * Script de inicio de benchmark desde Node/pnpm
 */
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const scriptPy = path.join(__dirname, 'ejecutar_benchmark_playwright.py');

console.log('Invocando runner de benchmark Playwright...');
const proc = spawn('python', [scriptPy], { stdio: 'inherit' });

proc.on('close', (code) => {
  console.log(`Proceso de medición finalizado con código: ${code}`);
  process.exit(code);
});
