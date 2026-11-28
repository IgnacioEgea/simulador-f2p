/// <reference lib="webworker" />
/** Ejecuta las simulaciones fuera del hilo principal para que la página no se congele. */
import { calibrar, monteCarlo, percentil, resumir, type Palancas, type Resumen } from "@motor";

export interface Peticion {
  id: number;
  A: Palancas;
  B: Palancas | null;
  runs: number;
}
export interface ResumenVersion extends Resumen {
  /** Parte de los ingresos que aporta cada segmento (suma 1). */
  repartoIngresos: number[];
}
export interface Respuesta {
  id: number;
  A: ResumenVersion;
  B: ResumenVersion | null;
  runs: number;
  ms: number;
}

const { r1, b } = calibrar();

function correr(palancas: Palancas, runs: number): ResumenVersion {
  const res = monteCarlo({ r1, b, palancas, n: 10_000 }, runs);
  const porSeg = [0, 1, 2, 3].map((s) => percentil(res.map((x) => x.ingresosSeg.reduce((t, f) => t + f[s], 0)), 50));
  const total = porSeg.reduce((a, c) => a + c, 0) || 1;
  return { ...resumir(res), repartoIngresos: porSeg.map((v) => v / total) };
}

self.onmessage = (e: MessageEvent<Peticion>) => {
  const { id, A, B, runs } = e.data;
  const t0 = performance.now();
  const respuesta: Respuesta = { id, A: correr(A, runs), B: B ? correr(B, runs) : null, runs, ms: 0 };
  respuesta.ms = performance.now() - t0;
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(respuesta);
};
