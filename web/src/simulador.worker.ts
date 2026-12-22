/// <reference lib="webworker" />
/** Ejecuta las simulaciones fuera del hilo principal para que la página no se congele. */
import { calibrar, monteCarlo, percentil, resumir, type Palancas, type ParametrosSegmentos, type Rango, type Resumen, type ResultadoSimulacion } from "@motor";

export interface Peticion {
  id: number;
  A: Palancas;
  B: Palancas | null;
  /** Público del juego: quién paga y en qué. */
  segmentos: ParametrosSegmentos;
  runs: number;
}
export interface ResumenVersion extends Resumen {
  /** Parte de los ingresos que aporta cada segmento (suma 1). */
  repartoIngresos: number[];
}
/** Métricas que se comparan entre versiones. */
export type Metrica = "arpu" | "conversion" | "arppu" | "d1" | "d7" | "d30";
export interface Respuesta {
  id: number;
  A: ResumenVersion;
  B: ResumenVersion | null;
  /**
   * Cambio relativo de B frente a A medido repetición a repetición (las dos versiones usan las mismas
   * semillas, así que la suerte es la misma y la diferencia se mide con mucha más precisión).
   */
  dif: Record<Metrica, Rango> | null;
  runs: number;
  ms: number;
}

/**
 * La curva se calibra para cada público, de modo que la retención de partida sea la misma en todos:
 * no hay una fuente de retención a 30 días por género.
 */
let curva: { clave: string; r1: number; b: number } | null = null;
function curvaDe(segmentos: ParametrosSegmentos) {
  const clave = segmentos.cuota.join();
  if (curva?.clave !== clave) curva = { clave, ...calibrar(undefined, segmentos) };
  return { r1: curva.r1, b: curva.b };
}

const METRICAS: Record<Metrica, (r: ResultadoSimulacion) => number> = {
  arpu: (r) => r.arpu,
  conversion: (r) => r.conversion,
  arppu: (r) => r.arppu,
  d1: (r) => r.retencion[0],
  d7: (r) => r.retencion[6],
  d30: (r) => r.retencion[29],
};

function correr(palancas: Palancas, segmentos: ParametrosSegmentos, runs: number) {
  const res = monteCarlo({ ...curvaDe(segmentos), palancas, segmentos, n: 10_000 }, runs);
  const porSeg = [0, 1, 2, 3].map((s) => percentil(res.map((x) => x.ingresosSeg.reduce((t, f) => t + f[s], 0)), 50));
  const total = porSeg.reduce((a, c) => a + c, 0) || 1;
  const resumen: ResumenVersion = { ...resumir(res), repartoIngresos: porSeg.map((v) => v / total) };
  return { res, resumen };
}

function diferencias(a: ResultadoSimulacion[], bb: ResultadoSimulacion[]): Record<Metrica, Rango> {
  const out = {} as Record<Metrica, Rango>;
  for (const [k, f] of Object.entries(METRICAS) as [Metrica, (r: ResultadoSimulacion) => number][]) {
    const d = a.map((ra, i) => (f(ra) ? (f(bb[i]) - f(ra)) / f(ra) : 0));
    out[k] = { p10: percentil(d, 10), p50: percentil(d, 50), p90: percentil(d, 90) };
  }
  return out;
}

self.onmessage = (e: MessageEvent<Peticion>) => {
  const { id, A, B, segmentos, runs } = e.data;
  const t0 = performance.now();
  const ra = correr(A, segmentos, runs);
  const rb = B ? correr(B, segmentos, runs) : null;
  const respuesta: Respuesta = {
    id, A: ra.resumen, B: rb ? rb.resumen : null, dif: rb ? diferencias(ra.res, rb.res) : null, runs, ms: 0,
  };
  respuesta.ms = performance.now() - t0;
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(respuesta);
};
