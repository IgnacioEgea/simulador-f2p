import { FLUJO, normal, uniforme } from "./aleatorio.js";
import {
  DIAS,
  EFECTOS_DEFECTO,
  PALANCAS_DEFECTO,
  SEGMENTOS_DEFECTO,
  SIGMA_LOGNORMAL,
  type Efectos,
  type Palancas,
  type ParametrosSegmentos,
} from "./parametros.js";
import { riesgoBase } from "./retencion.js";

export const FUENTES = ["tienda", "gacha", "pase", "anuncios"] as const;
export type Fuente = (typeof FUENTES)[number];

export interface ConfigSimulacion {
  /** Parámetros de la curva base (salen de `calibrar`). */
  r1: number;
  b: number;
  palancas?: Partial<Palancas>;
  segmentos?: ParametrosSegmentos;
  efectos?: Partial<Efectos>;
  /** Jugadores instalados el día 0. */
  n?: number;
  dias?: number;
  semilla?: number;
}

export interface ResultadoSimulacion {
  /** Fracción de instalados activos al final de cada día (índice d-1 = día d). */
  retencion: Float64Array;
  /** Jugadores con al menos un pago / instalados. */
  conversion: number;
  /** Ingresos totales / instalados (€). */
  arpu: number;
  /** Ingresos por compras / jugadores que han pagado (€). */
  arppu: number;
  /** ARPU acumulado al último día simulado, sin descontar (€). */
  ltv90: number;
  /** Ingresos por fuente / instalados (€). */
  ingresosFuente: Record<Fuente, number>;
  /** Ingresos / instalados, por [fuente][segmento] (€). */
  ingresosSeg: number[][];
  /** Cuota de cada segmento en la cohorte simulada. */
  cuotaReal: number[];
}

const clip01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Simula una cohorte día a día. Réplica de `simular(..., aleatorio="hash")` de `modelo.py`. */
export function simular(config: ConfigSimulacion): ResultadoSimulacion {
  const pl: Palancas = { ...PALANCAS_DEFECTO, ...config.palancas };
  const ef: Efectos = { ...EFECTOS_DEFECTO, ...config.efectos };
  const SEG = config.segmentos ?? SEGMENTOS_DEFECTO;
  const n = config.n ?? 10_000;
  const dias = config.dias ?? DIAS;
  const semilla = config.semilla ?? 0;
  const s2 = (SIGMA_LOGNORMAL * SIGMA_LOGNORMAL) / 2;

  // --- asignación de segmento y presupuesto (fijos para cada jugador) ---
  const acumulada: number[] = [];
  SEG.cuota.reduce((s, c, i) => (acumulada[i] = s + c), 0);
  const seg = new Uint8Array(n);
  const m = new Float64Array(n);
  const presupuestoMes = new Float64Array(n);
  const restante = new Float64Array(n);
  const vistas = new Float64Array(n);
  const adsDeMas = new Float64Array(n);
  const pTienda = new Float64Array(n);
  const ticketMedio = new Float64Array(n);
  const pPase = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const u = uniforme(semilla, FLUJO.segmento, i, 0);
    let s = 0;
    while (s < 3 && acumulada[s] <= u) s++; // equivale a searchsorted(side="right").clip(0, 3)
    seg[i] = s;
    m[i] = SEG.mAbandono[s];
    const media = SEG.presupGacha[s];
    presupuestoMes[i] =
      media > 0 ? media * Math.exp(SIGMA_LOGNORMAL * normal(semilla, FLUJO.presupA, FLUJO.presupB, i, 0) - s2) : 0;
    vistas[i] = Math.min(pl.adsTope, SEG.adsTolera[s]);
    adsDeMas[i] = Math.max(0, pl.adsTope - SEG.adsTolera[s]);
    pTienda[i] = SEG.pCompra[s] * Math.pow(pl.precio, -SEG.elasticidad[s]);
    ticketMedio[i] = SEG.ticket[s] * pl.precio;
    pPase[i] = clip01(SEG.pPase[s] * Math.pow(pl.pasePrecio / 10, -1) * Math.pow(pl.paseValor, 0.5));
  }
  const costeEsperado = (pl.gachaCoste * (1 - Math.pow(1 - pl.gachaP, pl.gachaPity))) / pl.gachaP;
  const logNoPremio = Math.log1p(-pl.gachaP);
  const qBase = riesgoBase(config.r1, config.b, dias);

  // --- estado ---
  let activos = new Int32Array(n);
  for (let i = 0; i < n; i++) activos[i] = i;
  let nActivos = n;
  const haPagado = new Uint8Array(n);
  const gachaHasta = new Int32Array(n);
  const gachaMult = new Float64Array(n).fill(1);
  const paseTemporada = new Int32Array(n).fill(-1);
  const paseDecidido = new Int32Array(n).fill(-1);
  const ingresos: Record<Fuente, number> = { tienda: 0, gacha: 0, pase: 0, anuncios: 0 };
  const ingresosSeg = FUENTES.map(() => [0, 0, 0, 0]);
  const retencion = new Float64Array(dias);

  for (let t = 1; t <= dias; t++) {
    const temporada = Math.floor((t - 1) / pl.paseDias);
    // 1-2. multiplicador de abandono y abandono
    let k = 0;
    for (let j = 0; j < nActivos; j++) {
      const i = activos[j];
      // la presión de anuncios cuenta desde el día 2; los forzados cuentan como no tolerados y
      // desaparecen con la primera compra
      let M = t >= 2 ? 1 + ef.adsPresion * (adsDeMas[i] + (haPagado[i] ? 0 : pl.adsForzados)) : 1;
      if (gachaHasta[i] >= t) M *= gachaMult[i];
      if (paseTemporada[i] === temporada) M *= ef.paseActivo;
      const q = clip01(qBase[t - 1] * m[i] * M);
      if (uniforme(semilla, FLUJO.abandono, i, t) >= q) activos[k++] = i;
    }
    nActivos = k;
    retencion[t - 1] = nActivos / n;

    const reinicio = (t - 1) % ef.presupuestoDias === 0;
    if (reinicio) restante.set(presupuestoMes);
    const banner = (t - 1) % pl.gachaCada === 0;

    for (let j = 0; j < nActivos; j++) {
      const i = activos[j];
      const s = seg[i];
      // 3a. anuncios
      const rAds = ((vistas[i] + (haPagado[i] ? 0 : pl.adsForzados) * ef.adsForzadoValor) * pl.adsEcpm) / 1000;
      ingresos.anuncios += rAds;
      ingresosSeg[3][s] += rAds;
      // 3b. tienda
      if (uniforme(semilla, FLUJO.tienda, i, t) < pTienda[i]) {
        const z = normal(semilla, FLUJO.ticketA, FLUJO.ticketB, i, t);
        const gasto = ticketMedio[i] * Math.exp(SIGMA_LOGNORMAL * z - s2);
        ingresos.tienda += gasto;
        ingresosSeg[0][s] += gasto;
        haPagado[i] = 1;
      }
      // 3c. pase de batalla (primer día activo de cada temporada)
      if (paseDecidido[i] < temporada) {
        paseDecidido[i] = temporada;
        if (uniforme(semilla, FLUJO.pase, i, t) < pPase[i]) {
          paseTemporada[i] = temporada;
          ingresos.pase += pl.pasePrecio;
          ingresosSeg[2][s] += pl.pasePrecio;
          haPagado[i] = 1;
        }
      }
      // 3d. gacha (día de inicio de banner)
      if (banner && restante[i] >= pl.gachaCoste) {
        const u = uniforme(semilla, FLUJO.gacha, i, t);
        let K = Math.ceil(Math.log1p(-u) / logNoPremio); // geométrica por inversión
        K = Math.min(Math.max(K, 1), pl.gachaPity);
        const costeObj = K * pl.gachaCoste;
        const persigue = restante[i] >= ef.gachaUmbralPersigue * costeEsperado;
        const exito = costeObj <= restante[i];
        const gasto = exito ? costeObj : Math.floor(restante[i] / pl.gachaCoste) * pl.gachaCoste;
        restante[i] -= gasto;
        ingresos.gacha += gasto;
        ingresosSeg[1][s] += gasto;
        if (gasto > 0) haPagado[i] = 1;
        // éxito: efecto positivo para todos; fracaso: frustración solo para quien perseguía el premio
        if (exito || persigue) {
          gachaHasta[i] = t + ef.gachaDias;
          gachaMult[i] = exito ? ef.gachaExito : ef.gachaFracaso;
        }
      }
    }
  }

  const total = ingresos.tienda + ingresos.gacha + ingresos.pase + ingresos.anuncios;
  const compras = total - ingresos.anuncios;
  let pagadores = 0;
  const cuenta = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    pagadores += haPagado[i];
    cuenta[seg[i]]++;
  }
  return {
    retencion,
    conversion: pagadores / n,
    arpu: total / n,
    arppu: compras / Math.max(pagadores, 1),
    ltv90: total / n,
    ingresosFuente: {
      tienda: ingresos.tienda / n,
      gacha: ingresos.gacha / n,
      pase: ingresos.pase / n,
      anuncios: ingresos.anuncios / n,
    },
    ingresosSeg: ingresosSeg.map((fila) => fila.map((v) => v / n)),
    cuotaReal: cuenta.map((c) => c / n),
  };
}

/** Varias ejecuciones con semillas 0..runs-1 (las mismas que `monte_carlo` en Python). */
export function monteCarlo(config: ConfigSimulacion, runs = 50): ResultadoSimulacion[] {
  return Array.from({ length: runs }, (_, s) => simular({ ...config, semilla: s }));
}

/** Percentil con interpolación lineal (igual que `numpy.percentile` por defecto). */
export function percentil(valores: ArrayLike<number>, p: number): number {
  const v = Array.from(valores).sort((a, b) => a - b);
  if (v.length === 0) return NaN;
  const pos = ((v.length - 1) * p) / 100;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return v[lo] + (v[hi] - v[lo]) * (pos - lo);
}

export interface Rango {
  p10: number;
  p50: number;
  p90: number;
}

export interface Resumen {
  retencion: Rango[];
  conversion: Rango;
  arpu: Rango;
  arppu: Rango;
  ltv90: Rango;
  ingresosFuente: Record<Fuente, Rango>;
}

const rango = (v: ArrayLike<number>): Rango => ({ p10: percentil(v, 10), p50: percentil(v, 50), p90: percentil(v, 90) });

/** Mediana y rango P10–P90 de cada KPI a partir de varias ejecuciones. */
export function resumir(res: ResultadoSimulacion[]): Resumen {
  const dias = res[0]?.retencion.length ?? 0;
  return {
    retencion: Array.from({ length: dias }, (_, d) => rango(res.map((r) => r.retencion[d]))),
    conversion: rango(res.map((r) => r.conversion)),
    arpu: rango(res.map((r) => r.arpu)),
    arppu: rango(res.map((r) => r.arppu)),
    ltv90: rango(res.map((r) => r.ltv90)),
    ingresosFuente: Object.fromEntries(FUENTES.map((f) => [f, rango(res.map((r) => r.ingresosFuente[f]))])) as Record<
      Fuente,
      Rango
    >,
  };
}
