// Mide cuánto tarda una simulación completa (50 ejecuciones × 10.000 jugadores × 90 días).
// Uso: npm run build && npm run bench
import { calibrar, monteCarlo, resumir } from "../dist/index.js";
const { r1, b } = calibrar();
const t0 = performance.now();
const res = resumir(monteCarlo({ r1, b, n: 10_000 }, 50));
const ms = performance.now() - t0;
console.log(`50 × 10.000 × 90 días en ${ms.toFixed(0)} ms`);
console.log(`ARPU mediana ${res.arpu.p50.toFixed(3)} € (P10–P90 ${res.arpu.p10.toFixed(3)}–${res.arpu.p90.toFixed(3)})`);
console.log(`D30 mediana ${(res.retencion[29].p50 * 100).toFixed(2)} %`);
