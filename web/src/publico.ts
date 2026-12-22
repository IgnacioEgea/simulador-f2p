/**
 * Público por género: cuántos jugadores pagan, en relación con la media de los juegos.
 *
 * Fuente: AppsFlyer, benchmarks del tercer trimestre de 2026. Porcentaje de usuarios de Estados Unidos
 * llegados por publicidad de pago que compran algo en los 30 días siguientes a instalar.
 * Como es un solo país y solo usuarios de publicidad, no se usan los porcentajes tal cual: se usa la
 * proporción entre cada género y la media, aplicada a la cuota de pagadores del modelo.
 * Lo que gasta cada tipo de pagador no cambia, porque no hay fuente por género.
 */
import { SEGMENTOS_DEFECTO, type PorSegmento } from "@motor";

export const FUENTE_PUBLICO = {
  titulo: "AppsFlyer (tercer trimestre de 2026)",
  url: "https://www.appsflyer.com/blog/measurement-analytics/gaming-app-market-benchmarks-q3/",
};

/** Porcentaje que paga en 30 días: [iOS, Android]. */
const MEDIA = [2.85, 2.79] as const;
export const GENEROS = {
  rpg: { nombre: "rol", paga: [8.78, 7.69] },
  estrategia: { nombre: "estrategia", paga: [6.06, 6.88] },
  match: { nombre: "puzles de combinar piezas", paga: [4.93, 4.8] },
  disparos: { nombre: "disparos", paga: [3.82, 3.09] },
  accion: { nombre: "acción", paga: [1.24, 2.5] },
  mesa: { nombre: "mesa y cartas", paga: [2.11, 0.77] },
} as const satisfies Record<string, { nombre: string; paga: readonly [number, number] }>;
export type Genero = keyof typeof GENEROS;

/** Cuántas veces más (o menos) pagadores que la media. Promedia iOS y Android; 1 si no hay dato. */
export function factorPago(g: Genero | null): number {
  if (!g) return 1;
  const [ios, android] = GENEROS[g].paga;
  return (ios + android) / (MEDIA[0] + MEDIA[1]);
}

/** Reparto de tipos de jugador con la proporción de pagadores del género. */
export function cuotaDe(g: Genero | null): PorSegmento {
  const f = factorPago(g);
  const [, m, d, w] = SEGMENTOS_DEFECTO.cuota.map((c) => c * f);
  return [1 - m - d - w, m, d, w];
}
