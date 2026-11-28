import { FUENTES, SEGMENTOS_DEFECTO, type Fuente } from "@motor";
import { eur, pct } from "./formato";
import { termino } from "./glosario";
import type { ResumenVersion } from "./simulador.worker";

/** Referencia de retención: GameAnalytics 2026, cuartil superior móvil (datos de 2025). */
const REFERENCIA: [number, number][] = [[1, 0.3], [7, 0.065], [30, 0.017]];

export function retencion(el: HTMLElement, leyenda: HTMLElement, A: ResumenVersion, B: ResumenVersion | null) {
  const W = Math.max(300, el.clientWidth), H = W < 500 ? 220 : 270;
  const m = { l: 44, r: 14, t: 10, b: 26 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const yMin = Math.log(0.003), yMax = Math.log(0.6);
  const x = (d: number) => m.l + ((d - 1) / 89) * iw;
  const y = (v: number) => m.t + ih - ((Math.log(Math.max(v, 0.003)) - yMin) / (yMax - yMin)) * ih;
  const ticks = [0.003, 0.01, 0.03, 0.1, 0.3];
  const xt = W < 500 ? [1, 30, 60, 90] : [1, 7, 14, 30, 60, 90];
  const serie = (r: ResumenVersion, color: string, suave: string) => {
    const arriba = r.retencion.map((q, i) => `${x(i + 1).toFixed(1)},${y(q.p90).toFixed(1)}`);
    const abajo = r.retencion.map((q, i) => `${x(i + 1).toFixed(1)},${y(q.p10).toFixed(1)}`).reverse();
    const mediana = r.retencion.map((q, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)},${y(q.p50).toFixed(1)}`).join("");
    return `<polygon points="${arriba.concat(abajo).join(" ")}" fill="${suave}"/><path d="${mediana}" fill="none" stroke="${color}" stroke-width="2"/>`;
  };
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Porcentaje de jugadores que siguen jugando cada día">
    ${ticks.map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line-2)"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${(v * 100).toLocaleString("es-ES")} %</text>`).join("")}
    ${xt.map((d) => `<text x="${x(d)}" y="${H - 6}" text-anchor="middle">día ${d}</text>`).join("")}
    ${B ? serie(B, "var(--b)", "var(--b-soft)") : ""}
    ${serie(A, "var(--a)", "var(--a-soft)")}
    ${REFERENCIA.map(([d, v]) => `<circle cx="${x(d)}" cy="${y(v)}" r="4" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.5"><title>Referencia día ${d}: ${pct(v, 1)}</title></circle>`).join("")}
  </svg>`;
  leyenda.innerHTML = `<span><i class="dot a"></i>Versión A</span>${B ? '<span><i class="dot b"></i>Versión B</span>' : ""}<span><i class="bench"></i>Referencia</span>`;
}

const COLOR_FUENTE: Record<Fuente, string> = { tienda: "var(--src-tienda)", gacha: "var(--src-gacha)", pase: "var(--src-pase)", anuncios: "var(--src-ads)" };
const NOMBRE_FUENTE: Record<Fuente, string> = { tienda: "Tienda", gacha: "Gacha", pase: "Pase de batalla", anuncios: "Anuncios" };

export function fuentes(el: HTMLElement, A: ResumenVersion, B: ResumenVersion | null) {
  const filas: [string, ResumenVersion][] = [["A", A]];
  if (B) filas.push(["B", B]);
  const escala = Math.ceil(Math.max(...filas.map(([, r]) => r.arpu.p50)) * 4) / 4 || 1;
  el.innerHTML = filas.map(([n, r]) => {
    const suma = FUENTES.reduce((s, f) => s + r.ingresosFuente[f].p50, 0) || 1;
    const total = r.arpu.p50;
    return `<div class="barra"><span class="lab"><i class="dot ${n.toLowerCase()}"></i>${n}</span>
      <div class="track">${FUENTES.map((f) => {
        const v = (r.ingresosFuente[f].p50 / suma) * total, w = (v / escala) * 100;
        return `<div style="width:${w}%;background:${COLOR_FUENTE[f]}" title="${NOMBRE_FUENTE[f]}: ${eur(v, 3)} por jugador (${Math.round((v / total) * 100)} %)">${w > 9 ? Math.round((v / total) * 100) + " %" : ""}</div>`;
      }).join("")}</div>
      <span class="tot">${eur(total)}</span></div>`;
  }).join("");
}

const NOMBRE_SEG = ["No pagan", "Gastan poco", "Gasto medio", "Gastan mucho"];
const pila = (valores: readonly number[], etiqueta: string) =>
  `<div class="pila">${valores.map((v, s) => `<div class="s${s}" style="flex:0 0 calc(${Math.max(v * 100, 0.6)}% - 2px)" title="${NOMBRE_SEG[s]}: ${pct(v, 1)} de ${etiqueta}">${v > 0.08 ? Math.round(v * 100) + " %" : ""}</div>`).join("")}</div>`;

export function quienPaga(el: HTMLElement, A: ResumenVersion, B: ResumenVersion | null) {
  const cuota = SEGMENTOS_DEFECTO.cuota;
  let html = `<p class="titular">Solo <em>${pct(cuota[3], 1)}</em> de los jugadores (los ${termino("segmentos", "whales")}) aporta el <em>${pct(A.repartoIngresos[3], 0)}</em> del dinero.</p>
    <div class="quien-fila"><span class="lab">Cómo se reparten los jugadores</span>${pila(cuota, "los jugadores")}</div>
    <div class="quien-fila"><span class="lab"><i class="dot a"></i> Cómo se reparte el dinero en A</span>${pila(A.repartoIngresos, "el dinero de A")}</div>`;
  if (B) html += `<div class="quien-fila"><span class="lab"><i class="dot b"></i> Cómo se reparte el dinero en B</span>${pila(B.repartoIngresos, "el dinero de B")}</div>`;
  html += `<div class="leyenda">${NOMBRE_SEG.map((n, s) => `<span><i class="dot s${s}"></i>${n}</span>`).join("")}</div>`;
  el.innerHTML = html;
}

export function medidor(v: number, color: string) {
  const r = 40, c = 2 * Math.PI * r;
  return `<div class="medidor"><svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="${r}" fill="none" stroke="var(--line-2)" stroke-width="8"/>
    <circle cx="48" cy="48" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(c * v) / 100} ${c}" transform="rotate(-90 48 48)"/></svg><div class="val">${v}</div></div>`;
}
