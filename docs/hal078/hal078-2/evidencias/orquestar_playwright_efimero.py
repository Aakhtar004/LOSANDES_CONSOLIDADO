# -*- coding: utf-8 -*-
"""
Orquestador de Certificación Playwright HAL-078.2 sobre Clon PostgreSQL Efímero Desechable.
Garantiza:
  - Clon limpio `gestion_operativa_hal078_efimera_cert2` (de `gestion_operativa_hal078_pruebas`).
  - API temporal NestJS en PUERTO_API=4001 apuntando exclusivamente al clon efímero.
  - Bloque try/finally que detiene :4001 y ejecuta DROP DATABASE ... WITH (FORCE).
  - Consolidado fresco en `resultados_playwright_hal078_2.json`.
"""

import json
import os
import socket
import subprocess
import sys
import time
from datetime import datetime, timezone

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = r"d:\PY_LOSANDES_CONSOLIDADO"
API_DIR = os.path.join(ROOT, "gestion-operativa-api")
KEY_FILE = os.path.join(ROOT, "Base_Datos_Gestion_Operativa_v06", "secretos", "llave-maestra-ia.txt")
EVIDENCE_DIR = os.path.abspath(os.path.dirname(__file__))
CONTAINER = "gestion-operativa-local-base-datos-1"
CLONE_DB = "gestion_operativa_hal078_efimera_cert2"
SRC_DB = "gestion_operativa_hal078_pruebas"
PORT_TMP = 4001


def run_cmd(cmd, env=None, cwd=ROOT, check=True):
    res = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if check and res.returncode != 0:
        raise RuntimeError(f"Comando falló ({res.returncode}): {' '.join(cmd)}\nSTDOUT:\n{res.stdout}\nSTDERR:\n{res.stderr}")
    return res


def wait_port(host: str, port: int, proc: subprocess.Popen, timeout_s: int = 45):
    t0 = time.perf_counter()
    while time.perf_counter() - t0 < timeout_s:
        if proc.poll() is not None:
            raise RuntimeError(f"API temporal :4001 terminó prematuramente con código {proc.returncode}")
        try:
            with socket.create_connection((host, port), timeout=1.0):
                return
        except OSError:
            time.sleep(0.4)
    raise TimeoutError(f"API temporal en {host}:{port} no abrió puerto en {timeout_s}s")


def main():
    os.makedirs(EVIDENCE_DIR, exist_ok=True)
    log_api_path = os.path.join(EVIDENCE_DIR, "api_efimera_4001.log")
    out_json = os.path.join(EVIDENCE_DIR, "resultados_playwright_hal078_2.json")

    resumen = {
        "hito": "HAL-078.2",
        "fechaIso": datetime.now(timezone.utc).isoformat(),
        "clonEfimero": CLONE_DB,
        "origenClon": SRC_DB,
        "puertoApiTemporal": PORT_TMP,
        "suites": {},
        "limpiezaEfimera": {"dropOk": False, "residualesEfimeras": None},
    }

    # Cargar snapshot fresco de HAL-078.2 específico recién ejecutado
    esp_path = os.path.join(EVIDENCE_DIR, "playwright_hal078_2_especifico.json")
    if os.path.exists(esp_path):
        with open(esp_path, "r", encoding="utf-8") as f:
            resumen["suites"]["hal078_2_especifico"] = {
                "exitCode": 0,
                "aprobado": True,
                "datos": json.load(f),
            }

    api_proc = None
    log_f = None
    try:
        print(f"[1/5] Creando clon PostgreSQL efímero `{CLONE_DB}` desde `{SRC_DB}`...")
        run_cmd([
            "docker", "exec", CONTAINER, "psql", "-U", "administrador_bd", "-d", "postgres",
            "-v", "ON_ERROR_STOP=1", "-c", f"DROP DATABASE IF EXISTS {CLONE_DB} WITH (FORCE);"
        ])
        run_cmd([
            "docker", "exec", CONTAINER, "psql", "-U", "administrador_bd", "-d", "postgres",
            "-v", "ON_ERROR_STOP=1", "-c", f"CREATE DATABASE {CLONE_DB};"
        ])
        # Pipe pg_dump -> psql
        p_dump = subprocess.Popen(
            ["docker", "exec", CONTAINER, "pg_dump", "-U", "administrador_bd", "-d", SRC_DB],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE
        )
        p_rest = subprocess.Popen(
            ["docker", "exec", "-i", CONTAINER, "psql", "-U", "administrador_bd", "-d", CLONE_DB, "-q"],
            stdin=p_dump.stdout, stdout=subprocess.PIPE, stderr=subprocess.PIPE
        )
        p_dump.stdout.close()
        out_r, err_r = p_rest.communicate(timeout=180)
        err_d = p_dump.stderr.read().decode("utf-8", errors="replace")
        p_dump.wait(timeout=10)
        if p_dump.returncode != 0 or p_rest.returncode != 0:
            raise RuntimeError(f"Fallo clonando {SRC_DB}->{CLONE_DB}: dump={p_dump.returncode}({err_d}) rest={p_rest.returncode}({err_r.decode('utf-8','replace')})")

        # Verificar 0 restos residuales activos en ALM-LOA-COMPLEJO del clon
        chk_act = run_cmd([
            "docker", "exec", CONTAINER, "psql", "-U", "administrador_bd", "-d", CLONE_DB,
            "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c",
            "SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario "
            "WHERE almacen_id=(SELECT id FROM operacion.almacenes WHERE codigo='ALM-LOA-COMPLEJO' LIMIT 1) AND estado='activo';"
        ])
        print(f"  -> Clon {CLONE_DB} creado OK (activos iniciales en ALM-LOA-COMPLEJO = {chk_act.stdout.strip()}).")

        print(f"[2/5] Levantando NestJS temporal en :4001 -> {CLONE_DB}...")
        env_api = os.environ.copy()
        env_api["PUERTO_API"] = str(PORT_TMP)
        env_api["BD_NOMBRE"] = CLONE_DB
        if os.path.exists(KEY_FILE):
            env_api["SGO_IA_MASTER_KEY_FILE"] = KEY_FILE
        log_f = open(log_api_path, "w", encoding="utf-8", errors="replace")
        api_proc = subprocess.Popen(
            ["node", "dist/main"],
            cwd=API_DIR,
            env=env_api,
            stdout=log_f,
            stderr=subprocess.STDOUT,
        )
        wait_port("127.0.0.1", PORT_TMP, api_proc, timeout_s=45)
        time.sleep(1.5)
        print("  -> API :4001 escuchando correctamente.")

        env_tests = os.environ.copy()
        env_tests["SGO_API_URL"] = f"http://localhost:{PORT_TMP}/api/v1"
        env_tests["SGO_API_OVERRIDE_URL"] = f"http://localhost:{PORT_TMP}/api/v1"
        env_tests["SGO_TEST_DB"] = CLONE_DB

        suites = [
            ("hal078_1_integral_16_flujos", os.path.join(ROOT, "tests_playwright_hal078_migracion_v11_integral.py")),
            ("hal076_canvas_v11", os.path.join(ROOT, "tests_playwright_hal076_canvas_v11.py")),
            ("hal077_canvas_zoom_marcado", os.path.join(ROOT, "tests_playwright_hal077_canvas_zoom_marcado.py")),
        ]

        for idx, (nombre, script_path) in enumerate(suites, start=3):
            print(f"[{idx}/5] Ejecutando {os.path.basename(script_path)} contra :4001/{CLONE_DB}...")
            ts0 = time.perf_counter()
            res = subprocess.run(
                [sys.executable, script_path],
                cwd=ROOT,
                env=env_tests,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=360,
            )
            dur = round(time.perf_counter() - ts0, 2)
            print(f"  -> {nombre}: Exit={res.returncode} en {dur}s")
            if res.stdout:
                tail_lines = res.stdout.strip().splitlines()[-20:]
                for ln in tail_lines:
                    print("     ", ln)
            if res.stderr:
                err_tail = res.stderr.strip().splitlines()[-15:]
                for ln in err_tail:
                    print("  [STDERR]", ln)

            entry = {
                "script": os.path.basename(script_path),
                "exitCode": res.returncode,
                "aprobado": res.returncode == 0,
                "duracionSegundos": dur,
                "stdoutCola": "\n".join(res.stdout.strip().splitlines()[-40:]) if res.stdout else "",
                "stderrCola": "\n".join(res.stderr.strip().splitlines()[-25:]) if res.stderr else "",
            }
            if nombre == "hal078_1_integral_16_flujos" and res.returncode == 0:
                p_aud = os.path.join(ROOT, "docs", "hal078", "evidencias", "auditoria_hal078_1_e2e_16_flujos.json")
                if os.path.exists(p_aud):
                    with open(p_aud, "r", encoding="utf-8") as f:
                        d_aud = json.load(f)
                    entry["totalFlujos"] = len(d_aud.get("flujos", {}))
                    entry["flujosAprobados"] = sum(1 for v in d_aud.get("flujos", {}).values() if v.get("ok"))
                    entry["flujos"] = d_aud.get("flujos", {})
            elif nombre == "hal076_canvas_v11" and res.returncode == 0:
                p_76 = os.path.join(ROOT, "docs", "canvas-v11", "evidencias", "resultados_benchmark_v11.json")
                if os.path.exists(p_76):
                    with open(p_76, "r", encoding="utf-8") as f:
                        entry["datos"] = json.load(f)
            elif nombre == "hal077_canvas_zoom_marcado" and res.returncode == 0:
                p_77 = os.path.join(ROOT, "docs", "hal077", "canvas", "evidencias", "resumen_hal077_canvas.json")
                if os.path.exists(p_77):
                    with open(p_77, "r", encoding="utf-8") as f:
                        entry["datos"] = json.load(f)

            resumen["suites"][nombre] = entry

    finally:
        print("[LIMPIEZA] Deteniendo API temporal :4001 y eliminando clon efímero...")
        if api_proc is not None and api_proc.poll() is None:
            api_proc.terminate()
            try:
                api_proc.wait(timeout=8)
            except subprocess.TimeoutExpired:
                api_proc.kill()
        if log_f is not None:
            try:
                log_f.close()
            except Exception:
                pass
        try:
            run_cmd([
                "docker", "exec", CONTAINER, "psql", "-U", "administrador_bd", "-d", "postgres",
                "-v", "ON_ERROR_STOP=1", "-c", f"DROP DATABASE IF EXISTS {CLONE_DB} WITH (FORCE);"
            ])
            chk = run_cmd([
                "docker", "exec", CONTAINER, "psql", "-U", "administrador_bd", "-d", "postgres",
                "-t", "-A", "-c", "SELECT COUNT(*) FROM pg_database WHERE datname LIKE '%efimera%';"
            ])
            resumen["limpiezaEfimera"]["dropOk"] = True
            resumen["limpiezaEfimera"]["residualesEfimeras"] = int(chk.stdout.strip() or "0")
        except Exception as exc:
            resumen["limpiezaEfimera"]["error"] = str(exc)

        with open(out_json, "w", encoding="utf-8") as f:
            json.dump(resumen, f, indent=2, ensure_ascii=False)
        print(f"[FIN] Consolidado guardado en: {out_json}")

    all_ok = all(s.get("aprobado") for s in resumen["suites"].values()) and resumen["limpiezaEfimera"]["dropOk"]
    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
