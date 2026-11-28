/**
 * Generador aleatorio basado en contador, idéntico al de `modelo.py` (modo "hash").
 *
 * Cada número depende solo de (semilla, flujo, jugador, día). Ventajas:
 * - Paridad exacta con el modelo de referencia en Python.
 * - Solo se calculan números para jugadores activos (la mayoría abandona en los primeros días).
 * - Números aleatorios comunes entre escenarios A/B: cambiar una palanca no altera los sorteos.
 */

export const FLUJO = {
  segmento: 0,
  presupA: 1,
  presupB: 2,
  abandono: 3,
  tienda: 4,
  pase: 5,
  gacha: 6,
  ticketA: 7,
  ticketB: 8,
} as const;

const DOS_32 = 4294967296;

function fmix32(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export function hashU32(semilla: number, flujo: number, jugador: number, dia: number): number {
  let h = fmix32((semilla ^ 0x9e3779b9) >>> 0);
  h = fmix32((h ^ Math.imul(flujo + 1, 0x85ebca77)) >>> 0);
  h = fmix32((h ^ Math.imul(jugador + 1, 0xc2b2ae3d)) >>> 0);
  h = fmix32((h ^ Math.imul(dia + 1, 0x27d4eb2f)) >>> 0);
  return h;
}

/** Uniforme en [0, 1). */
export function uniforme(semilla: number, flujo: number, jugador: number, dia: number): number {
  return hashU32(semilla, flujo, jugador, dia) / DOS_32;
}

/** Normal estándar por Box-Muller. */
export function normal(semilla: number, flujoA: number, flujoB: number, jugador: number, dia: number): number {
  const u1 = (hashU32(semilla, flujoA, jugador, dia) + 0.5) / DOS_32;
  const u2 = uniforme(semilla, flujoB, jugador, dia);
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}
