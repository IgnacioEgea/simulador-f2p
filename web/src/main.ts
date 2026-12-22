import "./estilos.css";
import { PALANCAS_DEFECTO, type Fuente, type Palancas, type Rango } from "@motor";
import {
  etiquetaValor, EXPERIMENTOS, experimentosDe, palancasDe, porQue, veredicto, type Experimento, type Tono, type Veredicto,
} from "./experimentos";
import { evento, eventoUnaVez, iniciarAnalitica, pantalla } from "./analitica";
import { eur, pct } from "./formato";
import { GLOSARIO, iniciarGlosario, termino } from "./glosario";
import * as graficos from "./graficos";
import { factorPago, FUENTE_PUBLICO, GENEROS } from "./publico";
import { ENCAJE, JUEGOS, juegoPorId, palancasJuego, segmentosJuego, type Juego } from "./juegos";
import {
  agresividad, codificar, comparar, costeEsperadoGacha, decodificar, nivelAgresividad, resumirComparacion, type Comparacion,
} from "./logica";
import { ajustar, htmlPalancas, TODAS } from "./palancas";
import type { Metrica, Peticion, Respuesta, ResumenVersion } from "./simulador.worker";
import SimuladorWorker from "./simulador.worker?worker";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
type Version = "A" | "B";
type Vista = "inicio" | "juego" | "resultado" | "detalles";
const VISTAS: Vista[] = ["inicio", "juego", "resultado", "detalles"];

// ---------- Estado ----------
const limpiar = (pl: Palancas) => {
  for (const p of TODAS) pl[p.k] = ajustar(p, pl[p.k]);
  return pl;
};
const iguales = (a: Palancas, b: Palancas) => TODAS.every((p) => a[p.k] === b[p.k]);

const estado = {
  vista: "inicio" as Vista,
  /** Demo de un juego conocido; null = el juego de ejemplo. */
  juego: null as Juego | null,
  exp: null as Experimento | null,
  editando: "B" as Version,
  A: { ...PALANCAS_DEFECTO },
  B: { ...PALANCAS_DEFECTO },
  res: null as Respuesta | null,
};

/** Formas de ganar dinero que el juego actual no tiene. */
const sin = (): Fuente[] => estado.juego?.sin ?? [];
/** El indicador de agresividad es una fórmula propia sin calibrar: no se aplica a juegos con nombre real. */
const ag = (pl: Palancas) => (estado.juego ? { total: 0, factores: [] } : agresividad(pl));
const avisoDemo = (j: Juego) => `Simulación de un juego que cobra como ${j.nombre}. No son datos ni ingresos de ${j.nombre}.`;
const buscarExp = (id: string | null) => experimentosDe(palancasJuego(estado.juego), sin()).find((e) => e.id === id) ?? null;

/** Cambia de juego y vuelve a sus valores de partida. */
function ponerJuego(j: Juego | null) {
  estado.juego = j;
  estado.exp = null;
  estado.A = palancasJuego(j);
  estado.B = palancasJuego(j);
  olvidar();
}

/** Lee la dirección: "?juego=fortnite" abre una demo; "?exp=anuncios", un resultado; "?ver=detalles" (o un enlace antiguo con a./b.) abre los detalles. */
function leerUrl() {
  const params = new URLSearchParams(location.search);
  estado.juego = juegoPorId(params.get("juego"));
  const exp = buscarExp(params.get("exp"));
  const conPalancas = [...params.keys()].some((k) => k.startsWith("a.") || k.startsWith("b."));
  estado.exp = exp;
  estado.A = limpiar(decodificar(params, "a", palancasJuego(estado.juego)));
  estado.B = limpiar(decodificar(params, "b", exp ? palancasDe(exp, estado.A) : estado.A));
  estado.editando = "B";
  estado.vista = params.get("ver") === "detalles" || (conPalancas && !exp) ? "detalles" : exp ? "resultado" : estado.juego ? "juego" : "inicio";
}

function urlDe(vista: Vista) {
  const p = new URLSearchParams();
  if (vista === "inicio") return location.pathname;
  if (estado.juego) p.set("juego", estado.juego.id);
  if (vista === "juego") return location.pathname + "?" + p.toString();
  if (vista === "detalles") p.set("ver", "detalles");
  if (estado.exp) p.set("exp", estado.exp.id);
  codificar(estado.A, "a", p, palancasJuego(estado.juego));
  // Solo lo que `leerUrl` no pueda deducir del original y del experimento
  codificar(estado.B, "b", p, estado.exp ? palancasDe(estado.exp, estado.A) : estado.A);
  return location.pathname + "?" + p.toString();
}

// ---------- Navegación entre pantallas ----------
function ir(vista: Vista, { push = true, arriba = true } = {}) {
  estado.vista = vista;
  for (const v of VISTAS) $("v-" + v).hidden = v !== vista;
  document.body.dataset.vista = vista;
  if (push) history.pushState(null, "", urlDe(vista));
  pantalla(vista);
  if (arriba) window.scrollTo({ top: 0 });
  if (vista === "juego") prepararJuego();
  if (vista === "resultado") prepararPrueba();
  if (vista === "detalles") {
    // Abre los grupos de controles donde tu cambio es distinto del original
    for (const d of document.querySelectorAll<HTMLDetailsElement>("details.grupo")) {
      // Los anuncios se quedan siempre: ponerlos a 0 es lo mismo que no tenerlos
      const de = d.dataset.fuente as Fuente;
      d.hidden = de !== "anuncios" && sin().includes(de);
      const cambiado = [...d.querySelectorAll<HTMLInputElement>("input[type=range]")].some((i) => {
        const k = i.id.slice(3) as keyof Palancas;
        return estado.A[k] !== estado.B[k];
      });
      if (cambiado) d.open = true;
    }
    pintarPalancas();
  }
  pintarTodo();
  pedir(50);
}

window.addEventListener("popstate", () => {
  leerUrl();
  olvidar();
  ir(estado.vista, { push: false });
});

// ---------- Simulación en segundo plano ----------
const worker = new SimuladorWorker();
let ultimoId = 0;
let enCurso = false;
let pendiente: number | null = null;

/** Descarta el resultado actual y el que esté en camino (son de otro juego u otra comparación). */
function olvidar() {
  estado.res = null;
  ultimoId++;
}

function pedir(runs: number) {
  if (pendiente !== null) clearTimeout(pendiente);
  pendiente = window.setTimeout(() => {
    pendiente = null;
    if (enCurso) return pedir(runs); // espera a que termine la anterior
    enCurso = true;
    document.body.classList.add("calculando");
    const conB = comparando();
    const peticion: Peticion = { id: ++ultimoId, A: { ...estado.A }, B: conB ? { ...estado.B } : null, segmentos: segmentosJuego(estado.juego), runs };
    worker.postMessage(peticion);
  }, runs < 50 ? 20 : 150);
}
worker.onmessage = (e: MessageEvent<Respuesta>) => {
  enCurso = false;
  const r = e.data;
  if (r.id !== ultimoId) return; // llegó una respuesta antigua
  estado.res = r;
  document.body.classList.remove("calculando");
  $("estado").textContent = `Última simulación: ${r.runs} repeticiones de 10.000 jugadores durante 90 días, en ${Math.round(r.ms)} ms.`;
  pintarTodo();
  if (r.runs < 50) pedir(50); // primero rápido mientras arrastras, luego la versión completa
};

/** En la llegada y en una demo solo hay un juego; en las demás pantallas se comparan dos versiones. */
const comparando = () => estado.vista === "resultado" || estado.vista === "detalles";

/** Resultado listo para la pantalla actual (en inicio basta A; en las demás hace falta B). */
function listo(): { A: ResumenVersion; B: ResumenVersion | null; dif: Respuesta["dif"] } | null {
  const r = estado.res;
  if (!r) return null;
  if (comparando() && !r.B) return null;
  return { A: r.A, B: comparando() ? r.B : null, dif: r.dif };
}

function pintarTodo() {
  const r = listo();
  if (estado.vista === "inicio") pintarInicio(r?.A ?? null);
  if (estado.vista === "juego") pintarJuego(r?.A ?? null);
  if (estado.vista === "resultado") pintarResultado();
  if (estado.vista === "detalles") {
    pintarPalancas();
    pintarEtica();
    pintarDetalles();
  }
}

// ---------- Comparaciones comunes ----------
const metrica = (m: Metrica): ((r: ResumenVersion) => Rango) =>
  ({
    arpu: (r: ResumenVersion) => r.arpu,
    conversion: (r: ResumenVersion) => r.conversion,
    arppu: (r: ResumenVersion) => r.arppu,
    d1: (r: ResumenVersion) => r.retencion[0],
    d7: (r: ResumenVersion) => r.retencion[6],
    d30: (r: ResumenVersion) => r.retencion[29],
  })[m];

function cmp(m: Metrica, A: ResumenVersion, B: ResumenVersion, dif: Respuesta["dif"]): Comparacion {
  return comparar(metrica(m)(A), metrica(m)(B), dif?.[m]);
}

function veredictoActual(A: ResumenVersion, B: ResumenVersion, dif: Respuesta["dif"]): Veredicto {
  return veredicto(cmp("arpu", A, B, dif), cmp("d30", A, B, dif), ag(estado.A).total, ag(estado.B).total);
}

const ICONO: Record<Tono, string> = { verde: "✓", ambar: "!", rojo: "✕", gris: "=" };

function delta(c: Comparacion) {
  const cls = c.ruido ? "ruido" : c.d > 0 ? "up" : "down";
  const txt = (c.d > 0 ? "+" : c.d < 0 ? "−" : "±") + Math.abs(c.d * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " %";
  return `<span class="delta ${cls}" title="${c.ruido ? "Diferencia tan pequeña que podría ser casualidad" : "Cambio respecto al original"}">${txt}</span>`;
}

// ---------- 1. Llegada ----------
const htmlExperimentos = (lista: Experimento[]) => lista.map(
  (e) => `<button type="button" class="exp" data-exp="${e.id}">
    <span class="ic" aria-hidden="true">${e.icono}</span>
    <span class="txt"><b>${e.pregunta}</b><small>${e.detalle}</small></span>
    <span class="go" aria-hidden="true">›</span>
  </button>`,
).join("");
$("experimentos").innerHTML = htmlExperimentos(EXPERIMENTOS);
$("juegos").innerHTML = JUEGOS.map(
  (j) => `<a class="exp" href="?juego=${j.id}" data-juego="${j.id}">
    <span class="ic" aria-hidden="true">${j.icono}</span>
    <span class="txt"><b>${j.nombre}</b><small>${j.resumen}</small></span>
    <span class="go" aria-hidden="true">›</span>
  </a>`,
).join("");

function pintarInicio(A: ResumenVersion | null) {
  document.body.classList.toggle("calculando", !A);
  if (!A) return;
  $("st-dinero").textContent = eur(A.arpu.p50);
  $("st-siguen").textContent = pct(A.retencion[29].p50, 1).replace(" %", "");
  $("st-pagan").textContent = pct(A.conversion.p50, 1).replace(" %", "");
}

const probar = (e: Event) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-exp]");
  const exp = buscarExp(btn?.dataset.exp ?? null);
  if (!exp) return;
  evento("experimento", { experimento: exp.id, juego: estado.juego?.id ?? "-" });
  estado.exp = exp;
  estado.B = palancasDe(exp, estado.A);
  olvidar();
  ir("resultado");
};
$("experimentos").addEventListener("click", probar);
$("j-experimentos").addEventListener("click", probar);
const modoLibre = () => {
  evento("modo-libre", { juego: estado.juego?.id ?? "-" });
  estado.exp = null;
  estado.B = { ...estado.A };
  estado.editando = "B";
  olvidar();
  ir("detalles");
};
$("ir-libre").addEventListener("click", modoLibre);
$("j-libre").addEventListener("click", modoLibre);

// ---------- Demo de un juego ----------
$("juegos").addEventListener("click", (e) => {
  const m = e as MouseEvent;
  if (m.ctrlKey || m.metaKey || m.shiftKey) return; // abrir en otra pestaña
  const j = juegoPorId((e.target as HTMLElement).closest<HTMLElement>("[data-juego]")?.dataset.juego ?? null);
  if (!j) return;
  e.preventDefault();
  evento("juego", { juego: j.id });
  ponerJuego(j);
  ir("juego");
});
$("j-volver").addEventListener("click", () => {
  irInicio();
  $("h-juegos").scrollIntoView({ block: "start" });
});

const enlace = (f?: { titulo: string; url: string }) =>
  f ? ` <a href="${f.url}" target="_blank" rel="noopener">${f.titulo}</a>` : "";
const NOMBRE_SIN: Record<Fuente, string> = { tienda: "Tienda", gacha: "Gacha", pase: "Pase de batalla", anuncios: "Anuncios" };

/** Fila que explica cuántos jugadores pagan en la demo. Asignar un género a cada juego es decisión nuestra. */
function htmlPublico(j: Juego) {
  const veces = factorPago(j.genero).toLocaleString("es-ES", { maximumFractionDigits: 1 });
  const texto = j.genero
    ? `Se cuenta como juego de ${GENEROS[j.genero].nombre}. La proporción sale de comparar cuánta gente paga en ese género con la media, en Estados Unidos. Elegir el género es decisión nuestra.${enlace(FUENTE_PUBLICO)}`
    : "No hay un dato para su género, así que usa el público general.";
  return `<li><span class="d-nom">Jugadores que pagan <span class="d-sup">supuesto</span></span><b class="num">${j.genero ? `×${veces} la media` : "la media"}</b><span class="d-txt">${texto}</span></li>`;
}

function prepararJuego() {
  const j = estado.juego;
  if (!j) return;
  $("j-icono").textContent = j.icono;
  $("j-nombre").textContent = `Un juego que cobra como ${j.nombre}`;
  $("j-real").textContent = j.nombre;
  $("j-resumen").textContent = j.resumen + ".";
  const n = ENCAJE[j.encaje.nivel];
  $("j-sem").className = "sem " + n.clase;
  $("j-sem").textContent = n.icono;
  $("j-encaje-t").textContent = n.titulo;
  $("j-encaje").innerHTML = j.encaje.texto + enlace(j.encaje.fuente);
  $("j-falta").textContent = j.falta;
  $("j-experimentos").innerHTML = htmlExperimentos(experimentosDe(palancasJuego(j), j.sin));
  $("j-ley").innerHTML = leyendaFuentes(j.sin);
  const supuestos = j.datos.filter((d) => d.supuesto).length + 1; // el público siempre cuenta como supuesto
  $("j-datos-nota").textContent = `${j.datos.length + 1 - supuestos} con fuente, ${supuestos} ${supuestos === 1 ? "supuesto" : "supuestos"}`;
  $("j-lista").innerHTML = htmlPublico(j) + j.datos.map((d) => {
    const p = TODAS.find((x) => x.k === d.k);
    const nombre = p ? p.nombre.replace("…", "") : NOMBRE_SIN[d.k as Fuente];
    const valor = p ? p.fmt(palancasJuego(j)[p.k]) : "no se incluye";
    return `<li><span class="d-nom">${nombre}${d.supuesto ? ' <span class="d-sup">supuesto</span>' : ""}</span><b class="num">${valor}</b><span class="d-txt">${d.texto}${enlace(d.fuente)}</span></li>`;
  }).join("");
}

function pintarJuego(A: ResumenVersion | null) {
  document.body.classList.toggle("calculando", !A);
  $("j-dinero").textContent = A ? eur(A.arpu.p50) : "…";
  $("j-siguen").textContent = A ? pct(A.retencion[29].p50, 1).replace(" %", "") : "…";
  $("j-pagan").textContent = A ? pct(A.conversion.p50, 1).replace(" %", "") : "…";
  if (!A) {
    $("j-fuentes").innerHTML = "";
    return;
  }
  graficos.fuentes($("j-fuentes"), A, null, "Demo");
}

// ---------- 2. Resultado ----------
function defControl() {
  return TODAS.find((p) => p.k === estado.exp!.k)!;
}

function prepararPrueba() {
  const exp = estado.exp;
  if (!exp) return;
  const def = defControl();
  const input = $<HTMLInputElement>("r-slider");
  Object.assign(input, { min: String(def.min), max: String(def.max), step: String(def.step) });
  input.value = String(estado.B[exp.k]);
  $("h-resultado").textContent = exp.pregunta;
  $("r-aviso").hidden = !estado.juego;
  $("r-aviso").textContent = estado.juego ? avisoDemo(estado.juego) : "";
  $("ver-ag").hidden = !!estado.juego;
  $("r-control").textContent = exp.control;
  $("r-min").textContent = def.fmt(def.min);
  $("r-max").textContent = def.fmt(def.max);
  const a = estado.A[exp.k];
  $("r-antes-txt").textContent = `original: ${def.fmt(a)}`;
  $("r-antes").style.setProperty("--pos", String((a - def.min) / (def.max - def.min)));
  pintarPrueba();
}

function pintarPrueba() {
  const exp = estado.exp;
  if (!exp) return;
  const def = defControl();
  const a = estado.A[exp.k], b = estado.B[exp.k];
  $("chip-a").textContent = etiquetaValor(exp.k, a);
  $("chip-b").textContent = etiquetaValor(exp.k, b);
  $("r-out").textContent = def.fmt(b);
}

function barras(nombre: string, que: string, c: Comparacion, a: number, b: number, fmt: (v: number) => string) {
  const max = Math.max(a, b) || 1;
  return `<div class="cmp-fila">
    <div class="cmp-t"><span><b>${nombre}</b> <span class="que">${que}</span></span>${delta(c)}</div>
    <div class="cbar a" style="--w:${(a / max) * 100}%"><span>Antes <b>${fmt(a)}</b></span></div>
    <div class="cbar b" style="--w:${(b / max) * 100}%"><span>Con tu cambio <b>${fmt(b)}</b></span></div>
  </div>`;
}

function pintarResultado() {
  const exp = estado.exp;
  if (!exp) return;
  pintarPrueba();
  const r = listo();
  if (!r || !r.B) {
    document.body.classList.add("calculando");
    return;
  }
  const { A, B, dif } = r;
  const v = veredictoActual(A, B, dif);
  const sem = $("ver-sem");
  sem.className = "sem " + v.tono;
  sem.textContent = ICONO[v.tono];
  $("ver-titulo").textContent = v.titulo;
  $("ver-sub").textContent = v.sub;

  $("ver-barras").innerHTML =
    barras("Dinero por cada jugador", "de media, en 3 meses", cmp("arpu", A, B, dif), A.arpu.p50, B.arpu.p50, (x) => eur(x)) +
    barras("Siguen jugando al mes", "de cada 100 que instalan", cmp("d30", A, B, dif), A.retencion[29].p50, B.retencion[29].p50, (x) => pct(x, 1).replace(" %", "")) +
    barras("Pagan algo alguna vez", "de cada 100 que instalan", cmp("conversion", A, B, dif), A.conversion.p50, B.conversion.p50, (x) => pct(x, 2).replace(" %", ""));

  const agA = ag(estado.A).total, agB = ag(estado.B).total;
  const nA = nivelAgresividad(agA), nB = nivelAgresividad(agB);
  $("ver-ag").innerHTML = `<span class="ag-t">¿Presiona a los jugadores para pagar? ${termino("agresividad", "(?)")}</span>
    <span class="ag-v"><span class="pill ${nA.clase}">${nA.texto} · ${agA}</span><span aria-hidden="true">→</span><span class="pill ${nB.clase}">${nB.texto} · ${agB}</span></span>`;

  $("porque").innerHTML = porQue(exp.k, { pA: estado.A, pB: estado.B, A, B, agA, agB });

  if (exp.grafico === "retencion") {
    $("r-graf-tit").textContent = "Cuánta gente sigue jugando, día a día";
    graficos.retencion($("r-graf"), $("r-ley"), A, B, false);
    $("r-lectura").innerHTML = `<b>Cómo leerlo:</b> cada línea es el porcentaje de jugadores que sigue jugando cada día. Si la naranja va por debajo de la verde, tu cambio hace que la gente se vaya antes.`;
  } else {
    $("r-graf-tit").textContent = "De dónde sale el dinero";
    $("r-ley").innerHTML = leyendaFuentes(sin());
    graficos.fuentes($("r-graf"), A, B);
    $("r-lectura").innerHTML = `<b>Cómo leerlo:</b> cada barra es todo lo que gana el juego por jugador; los colores dicen de dónde sale. Compara el color que has tocado.`;
  }
}
function leyendaFuentes(faltan: readonly Fuente[]) {
  const todas: [Fuente, string, string][] = [
    ["tienda", "--src-tienda", "Tienda"], ["gacha", "--src-gacha", termino("gacha", "Gacha")],
    ["pase", "--src-pase", termino("pase", "Pase")], ["anuncios", "--src-ads", "Anuncios"],
  ];
  return todas.filter(([f]) => !faltan.includes(f)).map(([, color, txt]) => `<span><i class="dot" style="background:var(${color})"></i>${txt}</span>`).join("");
}

$<HTMLInputElement>("r-slider").addEventListener("input", (e) => {
  if (!estado.exp) return;
  estado.B[estado.exp.k] = Number((e.target as HTMLInputElement).value);
  pintarPrueba();
  actualizarUrl();
  pedir(15);
});
$<HTMLInputElement>("r-slider").addEventListener("change", () => {
  if (estado.exp) eventoUnaVez("probar-valor", { experimento: estado.exp.id }, "r-" + estado.exp.id);
});
$("volver-inicio").addEventListener("click", () => (estado.juego ? ir("juego") : ir("inicio")));
$("ver-detalles").addEventListener("click", () => {
  evento("ver-detalles", { experimento: estado.exp?.id ?? "-" });
  estado.editando = "B";
  ir("detalles");
});

// ---------- 3. Detalles ----------
iniciarGlosario($("glo-lista"), $("pop"));
$("grupos").innerHTML = htmlPalancas(false);

/** Volver al resultado solo tiene sentido si "tu cambio" sigue siendo el del experimento. */
function soloCambiaElExperimento() {
  const exp = estado.exp;
  return !!exp && TODAS.every((p) => p.k === exp.k || estado.A[p.k] === estado.B[p.k]);
}

function pintarPalancas() {
  const ed = estado.editando, otro: Version = ed === "A" ? "B" : "A";
  const nombre = { A: "el original", B: "tu cambio" };
  $("palancas").dataset.editando = ed;
  $("ed-a").setAttribute("aria-pressed", String(ed === "A"));
  $("ed-b").setAttribute("aria-pressed", String(ed === "B"));
  for (const p of TODAS) {
    const v = estado[ed][p.k], vo = estado[otro][p.k];
    $<HTMLInputElement>("in-" + p.k).value = String(v);
    const distinto = v !== vo;
    $("out-" + p.k).innerHTML = p.fmt(v) + (distinto ? `<span class="otro">en ${nombre[otro]}: ${p.fmt(vo)}</span>` : "");
    const fila = $("row-" + p.k);
    fila.classList.toggle("cambiada", distinto);
    fila.querySelector("label")!.dataset.otro = nombre[otro];
  }
  const pl = estado[ed];
  $("gacha-der").innerHTML = `Conseguir el premio cuesta <b class="num">${eur(costeEsperadoGacha(pl), 0)}</b> de media y, como mucho, <b class="num">${eur(pl.gachaCoste * pl.gachaPity, 0)}</b>.`;
  $("det-juego").hidden = !estado.juego;
  if (estado.juego) $("det-juego").textContent = avisoDemo(estado.juego);
  document.querySelector<HTMLElement>('[data-tab="etica"]')!.hidden = !!estado.juego;
  if (estado.juego && !document.querySelector<HTMLElement>('[data-panel="etica"]')!.hidden) document.querySelector<HTMLElement>('[data-tab="jugadores"]')!.click();
  $("det-volver").hidden = !soloCambiaElExperimento();
}

interface Kpi {
  nombre: string;
  term: string;
  sigla?: string;
  que: string;
  m: Metrica;
  fmt: (v: number) => string;
}
const KPIS_DINERO: Kpi[] = [
  { nombre: "Dinero por jugador", term: "arpu", que: "Lo que gana el juego, de media, por cada persona que lo instala.", m: "arpu", fmt: (v) => eur(v) },
  { nombre: "Jugadores que pagan", term: "conversion", que: "De cada 100 que instalan, cuántos pagan algo alguna vez.", m: "conversion", fmt: (v) => pct(v, 2) },
  { nombre: "Gasto de quien paga", term: "arppu", que: "Lo que gasta de media un jugador que ha pagado.", m: "arppu", fmt: (v) => eur(v, 0) },
];
const KPIS_RET: Kpi[] = [
  { nombre: "Al día siguiente", term: "retencion", sigla: "D1", que: "Siguen jugando 1 día después de instalar.", m: "d1", fmt: (v) => pct(v, 1) },
  { nombre: "A la semana", term: "retencion", sigla: "D7", que: "Siguen jugando 7 días después.", m: "d7", fmt: (v) => pct(v, 1) },
  { nombre: "Al mes", term: "retencion", sigla: "D30", que: "Siguen jugando 30 días después.", m: "d30", fmt: (v) => pct(v, 2) },
];
const MARCADOR: Kpi[] = [
  { nombre: "Dinero por jugador", term: "arpu", que: "Lo que gana el juego, de media, por cada persona que lo instala.", m: "arpu", fmt: (v) => eur(v) },
  { nombre: "Siguen al cabo de un mes", term: "retencion", sigla: "D30", que: "De cada 100 que instalan, cuántos siguen jugando a los 30 días.", m: "d30", fmt: (v) => pct(v, 1) },
  { nombre: "Jugadores que pagan", term: "conversion", que: "De cada 100 que instalan, cuántos pagan algo alguna vez.", m: "conversion", fmt: (v) => pct(v, 2) },
];

function tarjetas(lista: Kpi[], A: ResumenVersion, B: ResumenVersion, dif: Respuesta["dif"]) {
  return lista.map((k) => {
    const a = metrica(k.m)(A), b = metrica(k.m)(B);
    return `<div class="kpi">
      <span class="nombre">${k.nombre} <span class="eyebrow">${termino(k.term, k.sigla ?? GLOSARIO[k.term][0])}</span></span>
      <span class="que">${k.que}</span>
      <div class="vals">
        <span class="v" style="color:var(--a)" title="Original">${k.fmt(a.p50)}</span>
        <span class="vb"><span class="dot b"></span><b class="num" style="color:var(--b)">${k.fmt(b.p50)}</b>${delta(cmp(k.m, A, B, dif))}</span>
      </div>
      <span class="rango num">${termino("rango", "Rango probable")} del original: ${k.fmt(a.p10)} – ${k.fmt(a.p90)}</span>
    </div>`;
  }).join("");
}

function pintarResumen(A: ResumenVersion, B: ResumenVersion, dif: Respuesta["dif"]) {
  const el = $("resumen");
  if (iguales(estado.A, estado.B)) {
    el.innerHTML = `<p class="etiqueta">Resultado</p><p class="frase">Aún no has cambiado nada.</p>
      <p class="sub">Mueve cualquier control de abajo y aquí verás si tu cambio sale bien o mal frente al original.</p>`;
  } else {
    const v = veredictoActual(A, B, dif);
    const r = resumirComparacion(cmp("arpu", A, B, dif), cmp("d30", A, B, dif));
    el.innerHTML = `<div class="verd"><div class="sem ${v.tono}" aria-hidden="true">${ICONO[v.tono]}</div><div>
      <p class="etiqueta">Tu cambio frente al original</p><p class="frase">${v.titulo}</p>
      <p class="sub">${r.partes.map((p) => (p.tono ? `<span class="${p.tono}">${p.texto}</span>` : p.texto)).join("")}</p></div></div>`;
  }
  $("tiles").innerHTML = MARCADOR.map((k) => {
    const a = metrica(k.m)(A), b = metrica(k.m)(B);
    const sigla = termino(k.term, k.sigla ?? GLOSARIO[k.term][0]);
    return `<div class="tile">
      <span class="t-lab">${k.nombre} <span class="sigla">${sigla}</span></span>
      <div class="t-vals"><span class="t-a"><i class="dot a"></i>${k.fmt(a.p50)}</span><span class="t-flecha" aria-hidden="true">→</span><span class="t-b"><i class="dot b"></i>${k.fmt(b.p50)}</span></div>
      ${delta(cmp(k.m, A, B, dif))}
      <span class="t-que">${k.que}</span>
    </div>`;
  }).join("");
}

function pintarEtica() {
  const agB = ag(estado.B), agA = ag(estado.A).total;
  const nv = nivelAgresividad(agB.total);
  $("etica").innerHTML = `<div class="etica">
    ${graficos.medidor(agB.total, `var(--${nv.color})`)}
    <div style="display:grid;gap:8px;min-width:0">
      <div><span class="pill ${nv.clase}">${nv.texto}</span> <span class="estado">${agB.total} de 100 con tu cambio · ${agA} en el original</span></div>
      <div class="factores">${agB.factores.map((f) => `<div class="factor"><span>${f.nombre}</span><div class="mini"><div style="width:${f.valor * 100}%"></div></div><span class="num">${Math.round(f.peso * f.valor)}</span></div>`).join("")}</div>
    </div></div>`;
}

function pintarDetalles() {
  const r = listo();
  if (!r || !r.B) return;
  const { A, B, dif } = r;
  pintarResumen(A, B, dif);
  $("kpis-dinero").innerHTML = tarjetas(KPIS_DINERO, A, B, dif);
  $("kpis-ret").innerHTML = tarjetas(KPIS_RET, A, B, dif);
  $("mk-arpu").textContent = eur(B.arpu.p50);
  $("mk-conv").textContent = pct(B.conversion.p50, 1);
  $("mk-d30").textContent = pct(B.retencion[29].p50, 1);
  graficos.retencion($("ch-ret"), $("ley-ret"), A, B);
  graficos.fuentes($("ch-fuentes"), A, B);
  graficos.quienPaga($("ch-quien"), A, B, segmentosJuego(estado.juego).cuota);
}

// Pestañas
document.querySelector(".tabs")!.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]");
  if (!btn) return;
  evento("pestana", { pestana: btn.dataset.tab ?? "-" });
  for (const b of document.querySelectorAll<HTMLElement>(".tabs [data-tab]")) b.setAttribute("aria-selected", String(b === btn));
  for (const p of document.querySelectorAll<HTMLElement>("[data-panel]")) p.hidden = p.dataset.panel !== btn.dataset.tab;
  pintarDetalles(); // los gráficos se dibujan con el ancho real del panel visible
});

// Controles
for (const p of TODAS) {
  const input = $<HTMLInputElement>("in-" + p.k);
  input.addEventListener("input", () => {
    estado[estado.editando][p.k] = Number(input.value);
    pintarPalancas();
    pintarEtica();
    actualizarUrl();
    pedir(15);
  });
  input.addEventListener("change", () =>
    eventoUnaVez("palanca", { palanca: p.k, version: estado.editando === "A" ? "original" : "cambio" }, p.k + estado.editando),
  );
}
const editar = (v: Version) => {
  estado.editando = v;
  pintarPalancas();
};
$("ed-a").addEventListener("click", () => {
  evento("editar-original");
  editar("A");
});
$("ed-b").addEventListener("click", () => editar("B"));
$("copiar").addEventListener("click", () => {
  evento("copiar-original");
  estado.B = { ...estado.A };
  pintarPalancas();
  pintarEtica();
  actualizarUrl();
  pedir(50);
});
$("det-volver").addEventListener("click", () => ir("resultado"));
$("det-inicio").addEventListener("click", () => {
  const j = estado.juego;
  ponerJuego(j);
  ir(j ? "juego" : "inicio");
});

// ---------- Enlace compartible ----------
let urlPendiente: number | null = null;
function actualizarUrl() {
  if (urlPendiente !== null) clearTimeout(urlPendiente);
  urlPendiente = window.setTimeout(() => history.replaceState(null, "", urlDe(estado.vista)), 400);
}
$("compartir").addEventListener("click", async () => {
  evento("compartir", { pantalla: estado.vista });
  const url = location.origin + urlDe(estado.vista);
  const aviso = $("aviso-copia");
  try {
    await navigator.clipboard.writeText(url);
    aviso.textContent = "Enlace copiado. Quien lo abra verá esta misma comparación.";
  } catch {
    aviso.textContent = "No se pudo copiar automáticamente. Copia la dirección de la barra del navegador.";
  }
  aviso.classList.add("copiado");
  $("compartir").textContent = "Copiado";
  setTimeout(() => ($("compartir").textContent = "Copiar enlace"), 2000);
});

// ---------- Barra superior ----------
/** La llegada enseña siempre el juego de ejemplo, así que al volver se sale de la demo. */
function irInicio() {
  if (estado.juego) ponerJuego(null);
  ir("inicio");
}
$("ir-inicio-marca").addEventListener("click", irInicio);
for (const a of document.querySelectorAll<HTMLAnchorElement>("[data-abrir]")) {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    const d = $<HTMLDetailsElement>(a.dataset.abrir!);
    d.open = true;
    d.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

let rz: number | null = null;
window.addEventListener("resize", () => {
  if (rz !== null) clearTimeout(rz);
  rz = window.setTimeout(pintarTodo, 100);
});

// ---------- Medición de uso (sin cookies) ----------
document.addEventListener("click", (e) => {
  const el = e.target as HTMLElement;
  const term = el.closest<HTMLElement>(".term");
  if (term?.dataset.g) eventoUnaVez("glosario-termino", { termino: term.dataset.g }, "g-" + term.dataset.g, 10000);
  const enlace = el.closest<HTMLAnchorElement>("a[href^='http']");
  if (enlace) evento("enlace-externo", { destino: new URL(enlace.href).hostname });
});
for (const id of ["como", "glosario"]) {
  const d = $<HTMLDetailsElement>(id);
  d.addEventListener("toggle", () => d.open && evento("abrir-seccion", { seccion: id }));
}

// ---------- Arranque ----------
iniciarAnalitica();
{
  const q = new URLSearchParams(location.search);
  const compartido = [...q.keys()].some((k) => k === "exp" || k === "juego" || k.startsWith("a.") || k.startsWith("b."));
  evento("entrada", { tipo: compartido ? "enlace-compartido" : "normal" });
}
leerUrl();
ir(estado.vista, { push: false, arriba: false });
