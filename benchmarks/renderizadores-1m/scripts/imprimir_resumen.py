import json

with open('docs/benchmark/evidencias/resultados_benchmark.json', 'r', encoding='utf-8') as f:
    d = json.load(f)

engines = d['engines']
print('| Motor | Densidad | FPS p50 | FPS p95 | FPS p5 | Frame Time p50 (ms) | Frame Time p95 (ms) | Zoom Lat (ms) | Pan Lat (ms) | Floor Switch (ms) | Occ Update (ms) | Memoria JS (MB) |')
print('|---|---|---|---|---|---|---|---|---|---|---|---|')

for eng, data in engines.items():
    for dens, s in data['densities'].items():
        print(f"| {eng} | {dens} | {s['fps_p50_median']:.1f} | {s['fps_p95_median']:.1f} | {s['fps_p5_median']:.1f} | {s['frame_time_p50_ms']:.2f} | {s['frame_time_p95_ms']:.2f} | {s['latency_zoom_p95_ms']:.2f} | {s['latency_pan_p95_ms']:.2f} | {s['floor_switch_time_ms']:.1f} | {s['occupancy_update_time_ms']:.1f} | {s['memory_js_mb']:.1f} |")
