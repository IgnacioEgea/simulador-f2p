/**
 * Experimentos guiados: preguntas "¿Y si…?" que cambian una sola palanca, el veredicto en lenguaje
 * llano y el "¿por qué?" de cada resultado. Sin DOM; con pruebas en test/experimentos.test.ts.
 */
import { PALANCAS_DEFECTO, SEGMENTOS_DEFECTO, type Fuente, type Palancas } from "@motor";
import { eur } from "./formato";
import type { Comparacion } from "./logica";
import type { ResumenVersion } from "./simulador.worker";

export type Grafico = "retencion" | "fuentes";

export interface Experimento {
  id: string;
  icono: string;
  pregunta: string;
  /** Qué cambia, en una línea. */
  detalle: string;
  k: keyof Palancas;
  valor: number;
  /** Gráfico que mejor explica el resultado. */
  grafico: Grafico;
  /** Nombre corto del control para "Prueba tú". */
  control: string;
}

const dias = (n: number) => `${n} días`;

/** Experimentos con sentido para un juego: parten de sus valores y se saltan lo que no tiene. */
export function experimentosDe(base: Palancas = PALANCAS_DEFECTO, sin: readonly Fuente[] = []): Experimento[] {
  const ads = base.adsTope, cada = Math.max(7, Math.floor(base.gachaCada / 2)), pase = Math.max(14, Math.floor(base.paseDias / 2));
  const anuncios =
    ads === 0
      ? { pregunta: "¿Y si añado anuncios?", detalle: "De ninguno a 3 vídeos al día", valor: 3 }
      : ads > 4
        ? { pregunta: "¿Y si quito la mitad de los anuncios?", detalle: `De ${ads} a ${Math.floor(ads / 2)} vídeos al día`, valor: Math.floor(ads / 2) }
        : { pregunta: "¿Y si pongo el doble de anuncios?", detalle: `De ${ads} a ${ads * 2} vídeos al día`, valor: ads * 2 };
  const todos: (Experimento & { de: Fuente })[] = [
    { id: "anuncios", de: "anuncios", icono: "📺", ...anuncios, k: "adsTope", grafico: "retencion", control: "Anuncios que se ofrecen al día" },
    { id: "eventos", de: "gacha", icono: "🎰", pregunta: "¿Y si saco eventos de premios más a menudo?", detalle: `Uno cada ${dias(cada)} en vez de cada ${base.gachaCada}`, k: "gachaCada", valor: cada, grafico: "fuentes", control: "Días entre eventos de premios" },
    { id: "precios", de: "tienda", icono: "🛒", pregunta: "¿Y si subo los precios de la tienda?", detalle: "Todo un 50 % más caro", k: "precio", valor: 1.5, grafico: "fuentes", control: "Nivel de precios de la tienda" },
    { id: "pase", de: "pase", icono: "🎟️", pregunta: "¿Y si la temporada del pase dura la mitad?", detalle: `${dias(pase)} en vez de ${base.paseDias}`, k: "paseDias", valor: pase, grafico: "fuentes", control: "Días que dura cada temporada del pase" },
  ];
  // Añadir anuncios a un juego que no los tiene sí es un experimento válido
  return todos.filter((e) => e.de === "anuncios" || !sin.includes(e.de));
}

/** Experimentos del juego de ejemplo. */
export const EXPERIMENTOS: Experimento[] = experimentosDe();

/** Palancas del experimento: el original con un solo cambio. */
export const palancasDe = (e: Experimento, base: Palancas = PALANCAS_DEFECTO): Palancas => ({ ...base, [e.k]: e.valor });

// ---------- Veredicto tipo semáforo ----------
export type Tono = "verde" | "ambar" | "rojo" | "gris";
export interface Veredicto {
  tono: Tono;
  titulo: string;
  sub: string;
}

/** Diferencia en el indicador de agresividad (0–100) a partir de la cual se avisa. */
export const UMBRAL_AGRESIVIDAD = 10;

export function veredicto(dinero: Comparacion, ret: Comparacion, agA: number, agB: number): Veredicto {
  const sube = (c: Comparacion) => !c.ruido && c.d > 0;
  const baja = (c: Comparacion) => !c.ruido && c.d < 0;
  const presiona = agB - agA >= UMBRAL_AGRESIVIDAD;
  const suaviza = agA - agB >= UMBRAL_AGRESIVIDAD;

  if (baja(dinero) && baja(ret))
    return { tono: "rojo", titulo: "Mala idea: ganas menos y pierdes jugadores", sub: "Sale peor en todo lo importante." };
  if (sube(dinero) && baja(ret))
    return { tono: "ambar", titulo: "Ganas más, pero pierdes jugadores", sub: "Es el dilema típico de los juegos gratuitos: más dinero hoy a cambio de menos jugadores mañana." };
  if (baja(ret))
    return { tono: "rojo", titulo: "Mala idea: pierdes jugadores sin ganar más", sub: "Se va gente y el dinero no compensa." };
  if (baja(dinero) && sube(ret))
    return { tono: "ambar", titulo: "Se quedan más jugadores, pero ganas menos", sub: "Más amable con los jugadores, a costa de ingresos." };
  if (baja(dinero))
    return suaviza
      ? { tono: "ambar", titulo: "Ganas menos, pero el juego presiona menos", sub: "Más justo con los jugadores, a costa de ingresos." }
      : { tono: "rojo", titulo: "Mala idea: ganas menos", sub: "Y no se queda más gente a cambio." };
  if (presiona)
    return sube(dinero)
      ? { tono: "ambar", titulo: "Ganas más, pero el juego presiona más para pagar", sub: "No se va nadie en la simulación, pero sube la agresividad: es el tipo de diseño que se critica en las reseñas." }
      : { tono: "ambar", titulo: "No ganas más y el juego presiona más", sub: "Más presión para pagar sin beneficio claro." };
  if (sube(dinero) && sube(ret)) return { tono: "verde", titulo: "Buena idea: ganas más y se quedan más jugadores", sub: "Mejora en todo lo importante." };
  if (sube(dinero)) return { tono: "verde", titulo: "Buena idea: ganas más sin perder jugadores", sub: "Y sin presionar mucho más a los jugadores." };
  if (sube(ret)) return { tono: "verde", titulo: "Buena idea: se quedan más jugadores", sub: "Sin perder dinero por el camino." };
  if (suaviza) return { tono: "verde", titulo: "Buena idea: el juego presiona menos y ganas lo mismo", sub: "Más justo con los jugadores sin perder dinero." };
  return { tono: "gris", titulo: "Casi no cambia nada", sub: "La diferencia es tan pequeña que podría ser casualidad. Prueba a mover más el control." };
}

// ---------- "¿Por qué?" ----------
export interface Contexto {
  pA: Palancas;
  pB: Palancas;
  A: ResumenVersion;
  B: ResumenVersion;
  agA: number;
  agB: number;
}

const enteroPct = (d: number) => Math.abs(Math.round(d * 100)) + " %";
const cambioFuente = (c: Contexto, f: "tienda" | "gacha" | "pase" | "anuncios") => {
  const a = c.A.ingresosFuente[f].p50, b = c.B.ingresosFuente[f].p50;
  return a ? (b - a) / a : 0;
};
const verbo = (d: number) => (Math.abs(d) < 0.01 ? "casi no cambia" : d > 0 ? `sube un ${enteroPct(d)}` : `baja un ${enteroPct(d)}`);
const agresividadTexto = (c: Contexto) =>
  Math.abs(c.agB - c.agA) < 3
    ? ""
    : ` El indicador de agresividad pasa de <b>${c.agA}</b> a <b>${c.agB}</b> sobre 100.`;

/** Explicación en lenguaje llano del resultado, según la palanca que se ha movido. */
export function porQue(k: keyof Palancas, c: Contexto): string {
  const a = c.pA[k], b = c.pB[k];
  if (a === b) return "Has dejado este control igual que en el original, así que los resultados coinciden.";
  const tolera = SEGMENTOS_DEFECTO.adsTolera[0];
  switch (k) {
    case "adsTope": {
      if (a === 0)
        return `El juego no tenía anuncios. Con ${b} al día empieza a ganar algo con quien nunca paga, que es casi todo el mundo: <b>${eur(c.B.ingresosFuente.anuncios.p50, 3)}</b> más por jugador. A cambio, molestan a quienes más gastan, que no quieren ver ninguno.${agresividadTexto(c)}`;
      if (b > a && a >= tolera)
        return `Los jugadores que no pagan aceptan como mucho <b>${tolera} anuncios al día</b>; los que ofreces de más no se ven, solo molestan. Por eso se va gente antes y, con menos jugadores, también se ven menos anuncios en total: el dinero de los anuncios ${verbo(cambioFuente(c, "anuncios"))}.${agresividadTexto(c)}`;
      if (b > a)
        return `Hasta <b>${tolera} anuncios al día</b>, los jugadores que no pagan los ven sin enfadarse, así que cada anuncio de más es dinero: el dinero de los anuncios ${verbo(cambioFuente(c, "anuncios"))}. Por encima de ${tolera} empezarían a molestar.${agresividadTexto(c)}`;
      return b < tolera
        ? `Con menos de ${tolera} anuncios al día nadie se molesta, pero se deja de ganar dinero con quien sí los vería: el dinero de los anuncios ${verbo(cambioFuente(c, "anuncios"))}.${agresividadTexto(c)}`
        : `Quitar anuncios que sobraban hace que se vaya menos gente, y los que se ven son los mismos: el dinero de los anuncios ${verbo(cambioFuente(c, "anuncios"))}.${agresividadTexto(c)}`;
    }
    case "gachaCada":
      return b < a
        ? `Quien gasta en premios al azar (el <i>gacha</i>) tiene un presupuesto al mes. Con un evento cada ${b} días en vez de cada ${a}, tiene más ocasiones de gastarlo y le sobra menos: el dinero del gacha ${verbo(cambioFuente(c, "gacha"))}. En la simulación no se va nadie por eso, pero el juego presiona más.${agresividadTexto(c)}`
        : `Con eventos más espaciados (cada ${b} días), parte del presupuesto mensual de los jugadores se queda sin gastar: el dinero del gacha ${verbo(cambioFuente(c, "gacha"))}.${agresividadTexto(c)}`;
    case "precio":
      return b > a
        ? `Algunos jugadores que gastan poco dejan de comprar, pero los que compran pagan más por cada compra, y los que más gastan apenas notan la subida: el dinero de la tienda ${verbo(cambioFuente(c, "tienda"))}. Ojo: en este modelo los precios no hacen que nadie deje de jugar, y en un juego real algunos se irían.`
        : `Con precios más bajos compra más gente, pero cada compra deja menos dinero: el dinero de la tienda ${verbo(cambioFuente(c, "tienda"))}.`;
    case "paseDias":
      return b < a
        ? `Con temporadas de ${b} días hay más temporadas en los 3 meses, y quien compra el pase lo vuelve a comprar en cada una: el dinero del pase ${verbo(cambioFuente(c, "pase"))}. Quien lo tiene activo juega más, así que no se pierde gente, pero el juego exige más.${agresividadTexto(c)}`
        : `Con temporadas de ${b} días se venden menos pases en los 3 meses: el dinero del pase ${verbo(cambioFuente(c, "pase"))}.${agresividadTexto(c)}`;
    default:
      return "";
  }
}

/** Valor formateado del control de cada experimento, para las etiquetas "antes" y "con tu cambio". */
export function etiquetaValor(k: keyof Palancas, v: number): string {
  switch (k) {
    case "adsTope": return `${v} anuncio${v === 1 ? "" : "s"} al día`;
    case "gachaCada": return `un evento cada ${v} días`;
    case "precio": return v === 1 ? "precios normales" : `precios ${v > 1 ? "+" : "−"}${Math.round(Math.abs(v - 1) * 100)} %`;
    case "paseDias": return `temporadas de ${v} días`;
    default: return String(v);
  }
}

/** Número en formato "1,8 de cada 100". */
export const deCada100 = (v: number) => (v * 100).toLocaleString("es-ES", { maximumFractionDigits: 1, minimumFractionDigits: v * 100 < 10 ? 1 : 0 }) + " de cada 100";

