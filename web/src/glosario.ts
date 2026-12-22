/** Términos que se explican al tocarlos y en el glosario al final de la página. */
export const GLOSARIO: Record<string, [titulo: string, definicion: string, categoria: string]> = {
  f2p: ["Free-to-play (F2P)", "Juego que se descarga gratis. Gana dinero con compras dentro del juego y con anuncios.", "Conceptos"],
  version: ["Original y tu cambio (test A/B)", "Dos configuraciones del mismo juego: la original y otra con lo que quieres probar. Comparar las dos es lo que en la industria se llama un test A/B.", "Conceptos"],
  palanca: ["Palanca", "Una decisión de diseño que puedes ajustar, como un precio o el número de anuncios.", "Conceptos"],
  segmentos: ["Tipos de jugador", "En el juego de ejemplo: no pagadores (96,5 %): nunca pagan. Minnows (2,5 %): gastan poco. Dolphins (0,8 %): gasto medio. Whales (0,2 %): gastan mucho. En las demos cambia cuántos pagan según el género del juego.", "Conceptos"],
  arpu: ["ARPU", "Ingresos medios por jugador. Se divide todo lo que gana el juego entre todas las personas que lo instalaron, paguen o no.", "Métricas"],
  conversion: ["Conversión", "Porcentaje de jugadores que pagan al menos una vez.", "Métricas"],
  arppu: ["ARPPU", "Gasto medio de quienes pagan. Es como el ARPU, pero solo cuenta a los jugadores que han pagado algo.", "Métricas"],
  retencion: ["Retención D1, D7, D30", "Porcentaje de jugadores que siguen jugando 1, 7 o 30 días después de instalar. D30 = siguen al cabo de un mes.", "Métricas"],
  ltv: ["LTV", "Lo que gana el juego, de media, con cada jugador durante todo el tiempo que juega. Aquí se mide a 90 días.", "Métricas"],
  gacha: ["Gacha", "Sistema de premios al azar: pagas por una tirada y te puede tocar un objeto. Como una máquina de bolas con sorpresa.", "Monetización"],
  pity: ["Pity", "Premio garantizado: si no te ha tocado tras cierto número de tiradas, te toca seguro. Pone un límite a lo que puedes gastar.", "Monetización"],
  banner: ["Banner", "Un evento de gacha con un premio destacado durante un tiempo limitado.", "Monetización"],
  pase: ["Pase de batalla", "Compra de temporada: pagas una vez y desbloqueas recompensas a medida que juegas durante esa temporada.", "Monetización"],
  ads: ["Anuncios", "Hay dos tipos: los que el jugador elige ver a cambio de un premio y los que salen solos, por ejemplo entre partida y partida.", "Monetización"],
  agresividad: ["Agresividad de la monetización", "Indicador de 0 a 100 que sube cuando el diseño presiona para pagar o ver anuncios: premios caros, muchos anuncios, eventos muy seguidos. Es provisional: se calibrará con reseñas reales de jugadores.", "Monetización"],
  ecpm: ["eCPM", "Lo que pagan los anunciantes por cada 1.000 anuncios vistos.", "Monetización"],
  rango: ["Rango probable (P10–P90)", "Como cada simulación tiene algo de azar, se repite 50 veces. En 8 de cada 10 repeticiones el resultado cae dentro de este rango.", "Cómo leer los datos"],
  montecarlo: ["Monte Carlo", "Repetir una simulación muchas veces con distinta suerte para ver qué resultados son probables.", "Cómo leer los datos"],
  benchmark: ["Benchmark", "Dato de referencia del sector. Aquí: retención del 25 % de juegos móviles que mejor retienen (GameAnalytics, 2026).", "Cómo leer los datos"],
  log: ["Escala logarítmica", "Eje en el que cada línea vale el triple que la anterior (1 %, 3 %, 10 %, 30 %). Sirve para ver a la vez números muy grandes y muy pequeños.", "Cómo leer los datos"],
};

/** Botón de término con su definición emergente. */
export const termino = (clave: string, texto: string) =>
  `<button type="button" class="term" data-g="${clave}">${texto}</button>`;

/** Pinta la lista del glosario y activa las definiciones emergentes. */
export function iniciarGlosario(lista: HTMLElement, pop: HTMLElement) {
  const categorias = [...new Set(Object.values(GLOSARIO).map((g) => g[2]))];
  lista.innerHTML = categorias
    .map(
      (c) =>
        `<div class="cat eyebrow">${c}</div>` +
        Object.entries(GLOSARIO)
          .filter(([, g]) => g[2] === c)
          .map(([k, [t, d]]) => `<div id="g-${k}"><dt>${t}</dt><dd>${d}</dd></div>`)
          .join(""),
    )
    .join("");

  let abiertoDesde: HTMLElement | null = null;
  const mostrar = (btn: HTMLElement) => {
    const entrada = GLOSARIO[btn.dataset.g ?? ""];
    if (!entrada) return;
    pop.innerHTML = `<b>${entrada[0]}</b>${entrada[1]}`;
    pop.hidden = false;
    const r = btn.getBoundingClientRect();
    const ancho = pop.offsetWidth;
    const maxIzq = window.scrollX + document.documentElement.clientWidth - ancho - 16;
    pop.style.left = Math.min(Math.max(16, r.left + window.scrollX), maxIzq) + "px";
    pop.style.top = r.bottom + window.scrollY + 6 + "px";
    abiertoDesde = btn;
  };
  const ocultar = () => {
    pop.hidden = true;
    abiertoDesde = null;
  };
  document.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>(".term");
    if (btn) {
      e.preventDefault();
      if (abiertoDesde === btn) ocultar();
      else mostrar(btn);
    } else if (!pop.contains(e.target as Node)) ocultar();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") ocultar();
  });
  window.addEventListener("scroll", () => abiertoDesde && mostrar(abiertoDesde), { passive: true });
}
