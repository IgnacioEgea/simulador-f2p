/** Parámetros del modelo. Valores por defecto y fuentes: ver la especificación del Paso 1 y el notebook. */

export const SEGMENTOS = ["no_pagador", "minnow", "dolphin", "whale"] as const;
export type Segmento = (typeof SEGMENTOS)[number];

/** Un valor por segmento, en el orden de SEGMENTOS. */
export type PorSegmento = readonly [number, number, number, number];

export interface ParametrosSegmentos {
  /** Cuota de jugadores al instalar. Debe sumar 1. */
  cuota: PorSegmento;
  /** Multiplicador de la probabilidad diaria de abandono (pagadores < 1). */
  mAbandono: PorSegmento;
  /** Probabilidad de comprar en la tienda cada día activo, con precio de referencia. */
  pCompra: PorSegmento;
  /** Ticket medio de la tienda (€) con precio de referencia. */
  ticket: PorSegmento;
  /** Elasticidad de la probabilidad de compra al índice de precio. */
  elasticidad: PorSegmento;
  /** Presupuesto medio mensual de gacha (€). */
  presupGacha: PorSegmento;
  /** Probabilidad de comprar el pase al empezar temporada, con valores de referencia. */
  pPase: PorSegmento;
  /** Anuncios con recompensa que tolera al día. */
  adsTolera: PorSegmento;
}

export interface Palancas {
  /** Índice de precio de la tienda (1 = referencia). */
  precio: number;
  /** Probabilidad del premio destacado por tirada. */
  gachaP: number;
  /** Tirada en la que el premio está garantizado. */
  gachaPity: number;
  /** Coste por tirada (€). */
  gachaCoste: number;
  /** Días entre banners. */
  gachaCada: number;
  /** Precio del pase de batalla (€). */
  pasePrecio: number;
  /** Duración de cada temporada del pase (días). */
  paseDias: number;
  /** Valor de las recompensas del pase (1 = referencia). */
  paseValor: number;
  /** Tope de anuncios con recompensa ofrecidos al día. */
  adsTope: number;
  /** Ingreso por cada 1.000 anuncios vistos (€). */
  adsEcpm: number;
  /** Anuncios al día que salen sin elegirlos. Solo los ve quien aún no ha comprado nada. */
  adsForzados: number;
}

export interface Efectos {
  /** Multiplicador de abandono tras conseguir el premio del gacha. */
  gachaExito: number;
  /** Multiplicador de abandono tras perseguir el premio y no conseguirlo. */
  gachaFracaso: number;
  /** Días que dura el efecto del gacha. */
  gachaDias: number;
  /** Persigue el premio si su presupuesto cubre al menos esta fracción del coste esperado. */
  gachaUmbralPersigue: number;
  /** Días de cada periodo de presupuesto de gacha. */
  presupuestoDias: number;
  /** Multiplicador de abandono mientras tiene el pase activo. */
  paseActivo: number;
  /** Aumento del abandono por cada anuncio ofrecido por encima de lo que tolera. */
  adsPresion: number;
  /** Lo que paga un anuncio forzado en relación con uno con recompensa. */
  adsForzadoValor: number;
}

export const SIGMA_LOGNORMAL = 0.8;
export const DIAS = 90;

export const SEGMENTOS_DEFECTO: ParametrosSegmentos = {
  cuota: [0.965, 0.025, 0.008, 0.002],
  mAbandono: [1.0, 0.8, 0.6, 0.5],
  pCompra: [0.0, 0.02, 0.05, 0.1],
  ticket: [0.0, 2.0, 8.0, 25.0],
  elasticidad: [0.0, 1.5, 1.0, 0.5],
  presupGacha: [0.0, 5.0, 30.0, 200.0],
  pPase: [0.0, 0.25, 0.6, 0.9],
  adsTolera: [3, 2, 1, 0],
};

export const PALANCAS_DEFECTO: Palancas = {
  precio: 1.0,
  gachaP: 0.006,
  gachaPity: 90,
  gachaCoste: 2.0,
  gachaCada: 21,
  pasePrecio: 10.0,
  paseDias: 30,
  paseValor: 1.0,
  adsTope: 3,
  adsEcpm: 6.7, // TopOn H1 2025, vídeo con recompensa, Android midcore (6,70 $; 1 $ ≈ 1 €)
  adsForzados: 0,
};

export const EFECTOS_DEFECTO: Efectos = {
  gachaExito: 0.9,
  gachaFracaso: 1.1,
  gachaDias: 7,
  gachaUmbralPersigue: 0.5,
  presupuestoDias: 30,
  paseActivo: 0.8,
  adsPresion: 0.03,
  adsForzadoValor: 0.775, // TopOn H1 2025, juegos casual: 2,34/3,02 $ en Android y 7,52/9,72 $ en iOS
};

/** Retención objetivo por día. GameAnalytics 2026, cuartil superior móvil (datos de 2025). */
export const OBJETIVO_DEFECTO: Readonly<Record<number, number>> = { 1: 0.3, 7: 0.065, 30: 0.017 };
