import type { Fuente, Palancas } from "@motor";
import { eur, pct } from "./formato";
import { termino } from "./glosario";

export interface DefPalanca {
  k: keyof Palancas;
  nombre: string;
  term?: string;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
  extremos?: [string, string];
  ayuda?: string;
}
export interface Grupo {
  id: string;
  nombre: string;
  term?: string;
  color: string;
  nota: string;
  icono: string;
  derivado?: boolean;
  palancas: DefPalanca[];
}

const normalOPct = (v: number) => (v === 1 ? "normal" : (v < 1 ? "−" : "+") + Math.round(Math.abs(v - 1) * 100) + " %");

export const GRUPOS: Grupo[] = [
  {
    id: "tienda", icono: "🛒", nombre: "Tienda", color: "var(--src-tienda)", nota: "Objetos que se compran directamente.",
    palancas: [
      { k: "precio", nombre: "Nivel de precios", min: 0.5, max: 2, step: 0.05, fmt: normalOPct, extremos: ["más barato", "más caro"],
        ayuda: "Más caro: compran menos jugadores, pero los que más gastan apenas lo notan." },
    ],
  },
  {
    id: "gacha", icono: "🎰", nombre: "Gacha", term: "gacha", color: "var(--src-gacha)", nota: "Tiradas de premios al azar.", derivado: true,
    palancas: [
      { k: "gachaP", nombre: "Probabilidad de que toque el premio", min: 0.001, max: 0.02, step: 0.0005, fmt: (v) => pct(v, 2),
        extremos: ["casi imposible", "fácil"], ayuda: "En cada tirada. Cuanto más baja, más tiradas hacen falta." },
      { k: "gachaPity", nombre: "Premio seguro tras…", term: "pity", min: 20, max: 350, step: 5, fmt: (v) => v + " tiradas",
        ayuda: "Si no ha tocado antes, toca seguro en esta tirada. Limita lo que se puede llegar a gastar." },
      { k: "gachaCoste", nombre: "Precio de cada tirada", min: 0.5, max: 5, step: 0.25, fmt: (v) => eur(v) },
      { k: "gachaCada", nombre: "Un banner nuevo cada…", term: "banner", min: 7, max: 42, step: 1, fmt: (v) => v + " días",
        ayuda: "Más eventos no multiplican el gasto: cada jugador tiene un presupuesto al mes." },
    ],
  },
  {
    id: "pase", icono: "🎟️", nombre: "Pase de batalla", term: "pase", color: "var(--src-pase)", nota: "Se paga una vez por temporada.",
    palancas: [
      { k: "pasePrecio", nombre: "Precio del pase", min: 2, max: 25, step: 1, fmt: (v) => eur(v, 0) },
      { k: "paseDias", nombre: "Duración de cada temporada", min: 14, max: 110, step: 1, fmt: (v) => v + " días",
        ayuda: "Más corta: más pases vendidos, pero más presión para jugar a diario." },
      { k: "paseValor", nombre: "Lo atractivas que son las recompensas", min: 0.5, max: 2, step: 0.1,
        fmt: (v) => (v === 1 ? "normal" : "×" + v.toFixed(1).replace(".", ",")), extremos: ["pobres", "muy buenas"] },
    ],
  },
  {
    id: "ads", icono: "📺", nombre: "Anuncios", term: "ads", color: "var(--src-ads)", nota: "Vídeos opcionales a cambio de premios y anuncios que salen solos.",
    palancas: [
      { k: "adsTope", nombre: "Anuncios con premio que se ofrecen al día", min: 0, max: 8, step: 1, fmt: (v) => String(v),
        ayuda: "El simulador supone que quien no paga acepta unos 3 al día. Ofrecer más molesta y hace que algunos abandonen." },
      { k: "adsForzados", nombre: "Anuncios que salen solos al día", min: 0, max: 12, step: 0.5, fmt: (v) => v.toLocaleString("es-ES"),
        ayuda: "Los ve quien aún no ha comprado nada. El simulador supone que cada uno molesta igual que un anuncio con premio de más. Pagan un 22 % menos que los que dan premio (TopOn, juegos casuales, 2025)." },
      { k: "adsEcpm", nombre: "Lo que se cobra por 1.000 anuncios con premio", term: "ecpm", min: 1, max: 25, step: 0.1, fmt: (v) => eur(v, 1),
        ayuda: "Depende del país y del móvil. 6,7 € es lo habitual en Android para juegos de este tipo." },
    ],
  },
];

/** Fuente de ingresos del motor a la que corresponde cada grupo de controles. */
export const FUENTE_DE: Record<string, Fuente> = { tienda: "tienda", gacha: "gacha", pase: "pase", ads: "anuncios" };

export const TODAS: DefPalanca[] = GRUPOS.flatMap((g) => g.palancas);

/** Ajusta un valor al rango y al paso del control (para valores que llegan por enlace). */
export function ajustar(p: DefPalanca, v: number): number {
  const pasos = Math.round((Math.min(p.max, Math.max(p.min, v)) - p.min) / p.step);
  return Number((p.min + pasos * p.step).toFixed(6));
}

export function htmlPalancas(abrirTodo: boolean): string {
  return GRUPOS.map((g, i) => `
    <details class="grupo" data-fuente="${FUENTE_DE[g.id]}" ${abrirTodo || i === 0 ? "open" : ""}>
      <summary><span class="ico" style="--c:${g.color}" aria-hidden="true">${g.icono}</span><h3>${g.nombre}</h3><span class="chev" aria-hidden="true">▾</span><span class="nota">${g.nota}${g.term ? ` ${termino(g.term, "¿Qué es?")}` : ""}</span></summary>
      <div class="grupo-body">
      ${g.derivado ? '<p class="derivado" id="gacha-der"></p>' : ""}
      ${g.palancas.map((p) => `
        <div class="pal" id="row-${p.k}">
          <label for="in-${p.k}">${p.nombre}${p.term ? ` ${termino(p.term, "(?)")}` : ""}</label>
          <output id="out-${p.k}" for="in-${p.k}"></output>
          <input type="range" id="in-${p.k}" min="${p.min}" max="${p.max}" step="${p.step}">
          ${p.extremos ? `<span class="extremos"><span>${p.extremos[0]}</span><span>${p.extremos[1]}</span></span>` : ""}
          ${p.ayuda ? `<span class="ayuda">${p.ayuda}</span>` : ""}
        </div>`).join("")}
      </div>
    </details>`).join("");
}
