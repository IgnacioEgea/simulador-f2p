import { DIAS, SEGMENTOS_DEFECTO, type ParametrosSegmentos, OBJETIVO_DEFECTO } from "./parametros.js";

/** R(t) = R1 · t^(-b) */
export function curva(t: number, r1: number, b: number): number {
  return r1 * Math.pow(t, -b);
}

/** Probabilidad de abandono en el paso t (índice t-1, t = 1..dias) con m = 1 y M = 1. */
export function riesgoBase(r1: number, b: number, dias = DIAS): Float64Array {
  const q = new Float64Array(dias);
  q[0] = 1 - r1;
  let anterior = curva(1, r1, b);
  for (let t = 2; t <= dias; t++) {
    const actual = curva(t, r1, b);
    q[t - 1] = 1 - actual / anterior;
    anterior = actual;
  }
  return q;
}

const clip01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Retención agregada esperada de la cohorte sin palancas (cálculo exacto). Índice d-1 = día d. */
export function retencionEsperada(
  r1: number,
  b: number,
  dias = DIAS,
  seg: ParametrosSegmentos = SEGMENTOS_DEFECTO,
): Float64Array {
  const q = riesgoBase(r1, b, dias);
  const res = new Float64Array(dias);
  for (let s = 0; s < 4; s++) {
    let sup = 1;
    for (let t = 0; t < dias; t++) {
      sup *= 1 - clip01(seg.mAbandono[s] * q[t]);
      res[t] += seg.cuota[s] * sup;
    }
  }
  return res;
}

export interface Calibracion {
  r1: number;
  b: number;
  /** Suma de cuadrados de los residuos en escala logarítmica. */
  error: number;
}

/**
 * Busca R1 y b para que la mezcla de segmentos reproduzca la retención objetivo.
 * Minimiza el error cuadrático en escala logarítmica con Nelder-Mead dentro de los límites
 * R1 ∈ [0,01; 0,99], b ∈ [0,01; 3] (los mismos que el notebook).
 */
export function calibrar(
  objetivo: Readonly<Record<number, number>> = OBJETIVO_DEFECTO,
  seg: ParametrosSegmentos = SEGMENTOS_DEFECTO,
): Calibracion {
  const dias = Object.keys(objetivo).map(Number);
  const maxDia = Math.max(...dias);
  const lim = (x: number[]) => [Math.min(0.99, Math.max(0.01, x[0])), Math.min(3, Math.max(0.01, x[1]))];
  const f = (x: number[]) => {
    const [r1, b] = lim(x);
    const r = retencionEsperada(r1, b, maxDia, seg);
    let e = 0;
    for (const d of dias) {
      const res = Math.log(r[d - 1]) - Math.log(objetivo[d]);
      e += res * res;
    }
    return e;
  };
  const x = nelderMead(f, [0.3, 0.84]);
  const [r1, b] = lim(x);
  return { r1, b, error: f([r1, b]) };
}

function nelderMead(f: (x: number[]) => number, x0: number[], iter = 2000, tol = 1e-14): number[] {
  const n = x0.length;
  let simplex = [x0, ...x0.map((_, i) => x0.map((v, j) => (i === j ? v * 1.05 + 1e-4 : v)))];
  let valores = simplex.map(f);
  for (let k = 0; k < iter; k++) {
    const orden = valores.map((v, i) => i).sort((a, b) => valores[a] - valores[b]);
    simplex = orden.map((i) => simplex[i]);
    valores = orden.map((i) => valores[i]);
    if (Math.abs(valores[n] - valores[0]) < tol) break;
    const centro = Array.from({ length: n }, (_, j) => simplex.slice(0, n).reduce((s, p) => s + p[j], 0) / n);
    const mover = (t: number) => centro.map((c, j) => c + t * (simplex[n][j] - c));
    const xr = mover(-1);
    const fr = f(xr);
    if (fr < valores[0]) {
      const xe = mover(-2);
      const fe = f(xe);
      [simplex[n], valores[n]] = fe < fr ? [xe, fe] : [xr, fr];
    } else if (fr < valores[n - 1]) {
      [simplex[n], valores[n]] = [xr, fr];
    } else {
      const xc = mover(fr < valores[n] ? -0.5 : 0.5);
      const fc = f(xc);
      if (fc < Math.min(fr, valores[n])) {
        [simplex[n], valores[n]] = [xc, fc];
      } else {
        for (let i = 1; i <= n; i++) {
          simplex[i] = simplex[i].map((v, j) => simplex[0][j] + 0.5 * (v - simplex[0][j]));
          valores[i] = f(simplex[i]);
        }
      }
    }
  }
  const mejor = valores.indexOf(Math.min(...valores));
  return simplex[mejor];
}
