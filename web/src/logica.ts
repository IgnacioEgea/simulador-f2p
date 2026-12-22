/** Lógica pura de la interfaz (sin DOM), con pruebas en test/logica.test.ts. */
import { PALANCAS_DEFECTO, SEGMENTOS_DEFECTO, type Fuente, type Palancas, type ParametrosSegmentos, type PorSegmento, type Rango } from "@motor";

// ---------- Comparación entre versiones ----------
export interface Comparacion {
  /** Cambio relativo de B frente a A (0,1 = +10 %). */
  d: number;
  /** Diferencia tan pequeña que podría ser casualidad. */
  ruido: boolean;
}

/**
 * Cambio de B frente a A y si es tan pequeño que podría ser casualidad.
 * Con `dif` (cambio relativo medido repetición a repetición, con la misma suerte en A y en B) es ruido
 * si es menor del 1 % o si el rango P10–P90 de la diferencia incluye el cero. Sin `dif`, se usa
 * la mitad del semiancho del rango P10–P90 de A (o < 0,5 %).
 */
export function comparar(a: Rango, b: Rango, dif?: Rango): Comparacion {
  const d = a.p50 ? (b.p50 - a.p50) / a.p50 : 0;
  if (dif) return { d, ruido: Math.abs(d) < 0.01 || (dif.p10 <= 0 && dif.p90 >= 0) };
  const semiancho = a.p50 ? (a.p90 - a.p10) / a.p50 / 2 : 0;
  return { d, ruido: Math.abs(d) < Math.max(0.005, semiancho * 0.5) };
}

export interface Resumen {
  /** Partes de la frase: texto y tono ("verde", "rojo" o neutro). */
  partes: { texto: string; tono?: "verde" | "rojo" }[];
  consejo: string;
}

/** Frase en lenguaje llano que resume B frente a A en dinero y en jugadores que siguen al mes. */
export function resumirComparacion(dinero: Comparacion, ret: Comparacion): Resumen {
  const n = (c: Comparacion) => Math.abs(Math.round(c.d * 100)) + " %";
  const parteDinero = dinero.ruido
    ? { texto: "gana lo mismo por jugador" }
    : dinero.d > 0
      ? { texto: `gana un ${n(dinero)} más por jugador`, tono: "verde" as const }
      : { texto: `gana un ${n(dinero)} menos por jugador`, tono: "rojo" as const };
  const parteRet = ret.ruido
    ? { texto: "retiene a los mismos jugadores" }
    : ret.d > 0
      ? { texto: `retiene un ${n(ret)} más de jugadores al mes`, tono: "verde" as const }
      : { texto: `pierde un ${n(ret)} de los jugadores que siguen al mes`, tono: "rojo" as const };

  const sube = (c: Comparacion) => !c.ruido && c.d > 0;
  const baja = (c: Comparacion) => !c.ruido && c.d < 0;
  let consejo: string;
  if (dinero.ruido && ret.ruido) consejo = "Las diferencias son pequeñas: prueba a mover más alguna palanca.";
  else if (sube(dinero) && baja(ret)) consejo = "Es el dilema típico del F2P: más dinero a corto plazo a cambio de perder jugadores.";
  else if (baja(dinero) && sube(ret)) consejo = "Tu cambio es más amable con los jugadores, pero se gana menos.";
  else if (sube(dinero) || sube(ret)) consejo = "Mejora el original sin empeorar nada importante.";
  else consejo = "Sale peor que el original.";

  return { partes: [{ texto: "Con tu cambio, el juego " }, parteDinero, { texto: " y " }, parteRet, { texto: "." }], consejo };
}

// ---------- Gacha ----------
/** Coste esperado de conseguir el premio: c · (1 − (1 − p)^N) / p. */
export const costeEsperadoGacha = (pl: Palancas) =>
  (pl.gachaCoste * (1 - Math.pow(1 - pl.gachaP, pl.gachaPity))) / pl.gachaP;

// ---------- Formas de ganar dinero que un juego no tiene ----------
const NADA: PorSegmento = [0, 0, 0, 0];

/** Jugadores que nunca gastan en las formas de pago que el juego no tiene. Los anuncios se quitan con `adsTope = 0`. */
export function segmentosSin(sin: readonly Fuente[]): ParametrosSegmentos {
  return {
    ...SEGMENTOS_DEFECTO,
    ...(sin.includes("tienda") && { pCompra: NADA }),
    ...(sin.includes("gacha") && { presupGacha: NADA }),
    ...(sin.includes("pase") && { pPase: NADA }),
  };
}

// ---------- Agresividad (PROVISIONAL) ----------
export interface Factor {
  nombre: string;
  peso: number;
  /** 0 = nada agresivo, 1 = máximo. */
  valor: number;
}
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Indicador provisional de 0 a 100. Pesos y umbrales son supuestos propios, pendientes de calibrar
 * con el análisis de reseñas de Steam.
 */
export function agresividad(pl: Palancas, sin: readonly Fuente[] = []): { total: number; factores: Factor[] } {
  const todos: (Factor & { de: Fuente })[] = [
    { nombre: "Se puede gastar mucho en un solo banner", de: "gacha", peso: 35, valor: clamp((pl.gachaCoste * pl.gachaPity - 60) / 340) },
    { nombre: "El premio del gacha toca muy poco", de: "gacha", peso: 15, valor: clamp((0.01 - pl.gachaP) / 0.009) },
    { nombre: "Se ofrecen demasiados anuncios", de: "anuncios", peso: 20, valor: clamp((pl.adsTope - 3) / 5) },
    { nombre: "Eventos de gacha muy seguidos", de: "gacha", peso: 15, valor: clamp((28 - pl.gachaCada) / 21) },
    { nombre: "Temporadas de pase muy cortas", de: "pase", peso: 15, valor: clamp((30 - pl.paseDias) / 16) },
  ];
  // Un gacha que no existe no presiona a nadie
  const factores: Factor[] = todos.filter((f) => f.de === "anuncios" || !sin.includes(f.de));
  return { total: Math.round(factores.reduce((s, f) => s + f.peso * f.valor, 0)), factores };
}

export const nivelAgresividad = (v: number) =>
  v < 15
    ? { clase: "mod", texto: "Baja", color: "ok" }
    : v < 35
      ? { clase: "mod", texto: "Moderada", color: "ok" }
      : v < 60
        ? { clase: "alta", texto: "Alta", color: "warn" }
        : { clase: "muy", texto: "Muy alta", color: "bad" };

// ---------- Enlace para compartir ----------
const CLAVES = Object.keys(PALANCAS_DEFECTO) as (keyof Palancas)[];

/** Añade a `params` las palancas que difieren de `base`, con un prefijo (p. ej. "a.gachaCada=14"). */
export function codificar(pl: Palancas, prefijo: string, params: URLSearchParams, base: Palancas = PALANCAS_DEFECTO) {
  for (const k of CLAVES) if (pl[k] !== base[k]) params.set(`${prefijo}.${k}`, String(pl[k]));
}

/** Inverso de `codificar` con la misma `base`. Ignora claves desconocidas y valores no numéricos o fuera de rango. */
export function decodificar(params: URLSearchParams, prefijo: string, base: Palancas = PALANCAS_DEFECTO): Palancas {
  const pl: Palancas = { ...base };
  for (const k of CLAVES) {
    const crudo = params.get(`${prefijo}.${k}`);
    if (crudo === null) continue;
    const v = Number(crudo);
    if (Number.isFinite(v) && v > 0 || (k === "adsTope" && v === 0)) pl[k] = v;
  }
  return pl;
}
