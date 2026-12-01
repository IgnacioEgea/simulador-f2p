import "./estilos.css";
import { PALANCAS_DEFECTO, type Palancas, type Rango } from "@motor";
import { eur, pct } from "./formato";
import { GLOSARIO, iniciarGlosario, termino } from "./glosario";
import * as graficos from "./graficos";
import { agresividad, codificar, comparar, costeEsperadoGacha, decodificar, nivelAgresividad, resumirComparacion } from "./logica";
import { ajustar, htmlPalancas, TODAS } from "./palancas";
import type { Peticion, Respuesta, ResumenVersion } from "./simulador.worker";
import SimuladorWorker from "./simulador.worker?worker";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
type Version = "A" | "B";

// ---------- Estado (se puede abrir desde un enlace compartido) ----------
const params = new URLSearchParams(location.search);
const B_EJEMPLO: Palancas = { ...PALANCAS_DEFECTO, gachaCada: 14, gachaPity: 70, adsTope: 4 };
const desdeEnlace = [...params.keys()].some((k) => k.startsWith("a.") || k.startsWith("b."));
const limpiar = (pl: Palancas) => {
  for (const p of TODAS) pl[p.k] = ajustar(p, pl[p.k]);
  return pl;
};
const estado = {
  editando: "A" as Version,
  comparar: params.get("comparar") !== "no",
  A: limpiar(decodificar(params, "a")),
  B: limpiar(desdeEnlace ? decodificar(params, "b") : { ...B_EJEMPLO }),
  res: null as Respuesta | null,
};

// ---------- Glosario y palancas ----------
iniciarGlosario($("glo-lista"), $("pop"));
$("grupos").innerHTML = htmlPalancas(false);
$<HTMLInputElement>("comparar").checked = estado.comparar;

function pintarPalancas() {
  const ed = estado.editando, otro: Version = ed === "A" ? "B" : "A";
  $("palancas").dataset.editando = ed;
  $("ed-a").setAttribute("aria-pressed", String(ed === "A"));
  $("ed-b").setAttribute("aria-pressed", String(ed === "B"));
  $("copiar").hidden = !estado.comparar;
  for (const p of TODAS) {
    const v = estado[ed][p.k], vo = estado[otro][p.k];
    $<HTMLInputElement>("in-" + p.k).value = String(v);
    const distinto = estado.comparar && v !== vo;
    $("out-" + p.k).innerHTML = p.fmt(v) + (distinto ? `<span class="otro">en ${otro}: ${p.fmt(vo)}</span>` : "");
    const fila = $("row-" + p.k);
    fila.classList.toggle("cambiada", distinto);
    fila.querySelector("label")!.dataset.otro = otro;
  }
  const pl = estado[ed];
  $("gacha-der").innerHTML = `Conseguir el premio cuesta <b class="num">${eur(costeEsperadoGacha(pl), 0)}</b> de media y, como mucho, <b class="num">${eur(pl.gachaCoste * pl.gachaPity, 0)}</b>.`;
}

// ---------- Simulación en segundo plano ----------
const worker = new SimuladorWorker();
let ultimoId = 0;
let enCurso = false;
let pendiente: number | null = null;

function pedir(runs: number) {
  if (pendiente !== null) clearTimeout(pendiente);
  pendiente = window.setTimeout(() => {
    pendiente = null;
    if (enCurso) return pedir(runs); // espera a que termine la anterior
    enCurso = true;
    document.body.classList.add("calculando");
    const peticion: Peticion = { id: ++ultimoId, A: { ...estado.A }, B: estado.comparar ? { ...estado.B } : null, runs };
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
  pintarResultados();
  if (r.runs < 50) pedir(50); // primero rápido mientras arrastras, luego la versión completa
};

// ---------- KPIs ----------
interface Kpi {
  nombre: string;
  term: string;
  sigla?: string;
  que: string;
  get: (r: ResumenVersion) => Rango;
  fmt: (v: number) => string;
}
const KPIS_DINERO: Kpi[] = [
  { nombre: "Ingresos por jugador", term: "arpu", que: "Lo que gana el juego, de media, por cada persona que lo instala.", get: (r) => r.arpu, fmt: (v) => eur(v) },
  { nombre: "Jugadores que pagan", term: "conversion", que: "De cada 100 que instalan, cuántos pagan algo alguna vez.", get: (r) => r.conversion, fmt: (v) => pct(v, 2) },
  { nombre: "Gasto de quien paga", term: "arppu", que: "Lo que gasta de media un jugador que ha pagado.", get: (r) => r.arppu, fmt: (v) => eur(v, 0) },
];
const KPIS_RET: Kpi[] = [
  { nombre: "Al día siguiente", term: "retencion", sigla: "D1", que: "Siguen jugando 1 día después de instalar.", get: (r) => r.retencion[0], fmt: (v) => pct(v, 1) },
  { nombre: "A la semana", term: "retencion", sigla: "D7", que: "Siguen jugando 7 días después.", get: (r) => r.retencion[6], fmt: (v) => pct(v, 1) },
  { nombre: "Al mes", term: "retencion", sigla: "D30", que: "Siguen jugando 30 días después.", get: (r) => r.retencion[29], fmt: (v) => pct(v, 2) },
];
function delta(a: Rango, b: Rango) {
  const { d, ruido } = comparar(a, b);
  const cls = ruido ? "ruido" : d > 0 ? "up" : "down";
  const txt = (d > 0 ? "+" : d < 0 ? "−" : "±") + Math.abs(d * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " %";
  return `<span class="delta ${cls}" title="${ruido ? "Diferencia pequeña: podría ser casualidad" : "Diferencia de B respecto a A"}">${txt}</span>`;
}
function tarjetas(lista: Kpi[], A: ResumenVersion, B: ResumenVersion | null) {
  return lista.map((k) => {
    const a = k.get(A), b = B && k.get(B);
    return `<div class="kpi">
      <span class="nombre">${k.nombre} <span class="eyebrow">${termino(k.term, k.sigla ?? GLOSARIO[k.term][0])}</span></span>
      <span class="que">${k.que}</span>
      <div class="vals">
        <span class="v" style="color:var(--a)" title="Versión A">${k.fmt(a.p50)}</span>
        ${b ? `<span class="vb"><span class="dot b"></span><b class="num" style="color:var(--b)">${k.fmt(b.p50)}</b>${delta(a, b)}</span>` : ""}
      </div>
      <span class="rango num">${termino("rango", "Rango probable")} de A: ${k.fmt(a.p10)} – ${k.fmt(a.p90)}</span>
    </div>`;
  }).join("");
}

// ---------- Resumen: veredicto + marcador ----------
const MARCADOR: Kpi[] = [
  { nombre: "Dinero por jugador", term: "arpu", que: "Lo que gana el juego, de media, por cada persona que lo instala.", get: (r) => r.arpu, fmt: (v) => eur(v) },
  { nombre: "Siguen al cabo de un mes", term: "retencion", sigla: "D30", que: "De cada 100 que instalan, cuántos siguen jugando a los 30 días.", get: (r) => r.retencion[29], fmt: (v) => pct(v, 1) },
  { nombre: "Jugadores que pagan", term: "conversion", que: "De cada 100 que instalan, cuántos pagan algo alguna vez.", get: (r) => r.conversion, fmt: (v) => pct(v, 2) },
];
function pintarResumen(A: ResumenVersion, B: ResumenVersion | null) {
  const el = $("resumen");
  if (!B) {
    el.innerHTML = `<p class="etiqueta">Resultado</p><p class="frase">Con esta configuración, el juego gana <span class="num">${eur(A.arpu.p50)}</span> por jugador y <span class="num">${pct(A.retencion[29].p50, 1)}</span> de los jugadores siguen al mes.</p>
      <p class="sub">Activa «Comparar con B» para probar un cambio.</p>`;
  } else {
    const r = resumirComparacion(comparar(A.arpu, B.arpu), comparar(A.retencion[29], B.retencion[29]));
    el.innerHTML = `<p class="etiqueta">Veredicto: B frente a A</p><p class="frase">${r.partes.map((p) => (p.tono ? `<span class="${p.tono}">${p.texto}</span>` : p.texto)).join("")}</p>
      <p class="sub">${r.consejo}</p>`;
  }
  $("tiles").innerHTML = MARCADOR.map((k) => {
    const a = k.get(A), b = B && k.get(B);
    const sigla = termino(k.term, k.sigla ?? GLOSARIO[k.term][0]);
    return `<div class="tile">
      <span class="t-lab">${k.nombre} <span class="sigla">${sigla}</span></span>
      <div class="t-vals">${b
        ? `<span class="t-a"><i class="dot a"></i>${k.fmt(a.p50)}</span><span class="t-flecha" aria-hidden="true">→</span><span class="t-b"><i class="dot b"></i>${k.fmt(b.p50)}</span>`
        : `<span class="t-solo">${k.fmt(a.p50)}</span>`}</div>
      ${b ? delta(a, b) : ""}
      <span class="t-que">${k.que}</span>
    </div>`;
  }).join("");
}

// ---------- Agresividad ----------
function pintarEtica() {
  const ed = estado.editando, otro: Version = ed === "A" ? "B" : "A";
  const ag = agresividad(estado[ed]);
  const nv = nivelAgresividad(ag.total);
  const vOtro = estado.comparar ? agresividad(estado[otro]).total : null;
  $("etica").innerHTML = `<div class="etica">
    ${graficos.medidor(ag.total, `var(--${nv.color})`)}
    <div style="display:grid;gap:8px;min-width:0">
      <div><span class="pill ${nv.clase}">${nv.texto}</span> <span class="estado">${ag.total} de 100 en la versión ${ed}${vOtro !== null ? ` · ${vOtro} en ${otro}` : ""}</span></div>
      <div class="factores">${ag.factores.map((f) => `<div class="factor"><span>${f.nombre}</span><div class="mini"><div style="width:${f.valor * 100}%"></div></div><span class="num">${Math.round(f.peso * f.valor)}</span></div>`).join("")}</div>
    </div></div>`;
}

function pintarResultados() {
  if (!estado.res) return;
  const { A, B } = estado.res;
  pintarResumen(A, B);
  $("kpis-dinero").innerHTML = tarjetas(KPIS_DINERO, A, B);
  $("kpis-ret").innerHTML = tarjetas(KPIS_RET, A, B);
  $("mk-arpu").textContent = eur(A.arpu.p50);
  $("mk-conv").textContent = pct(A.conversion.p50, 1);
  $("mk-d30").textContent = pct(A.retencion[29].p50, 1);
  graficos.retencion($("ch-ret"), $("ley-ret"), A, B);
  graficos.fuentes($("ch-fuentes"), A, B);
  graficos.quienPaga($("ch-quien"), A, B);
  pintarEtica();
}

// ---------- Enlace compartible ----------
function enlaceActual() {
  const p = new URLSearchParams();
  codificar(estado.A, "a", p);
  if (estado.comparar) codificar(estado.B, "b", p);
  else p.set("comparar", "no");
  const q = p.toString();
  return location.origin + location.pathname + (q ? "?" + q : "");
}
let urlPendiente: number | null = null;
function actualizarUrl() {
  if (urlPendiente !== null) clearTimeout(urlPendiente);
  urlPendiente = window.setTimeout(() => history.replaceState(null, "", enlaceActual()), 400);
}

// ---------- Eventos ----------
function alCambiar(runs: number) {
  pintarPalancas();
  pintarEtica();
  actualizarUrl();
  pedir(runs);
}
for (const p of TODAS) {
  const input = $<HTMLInputElement>("in-" + p.k);
  input.addEventListener("input", () => {
    estado[estado.editando][p.k] = Number(input.value);
    alCambiar(15);
  });
}
const editar = (v: Version) => {
  estado.editando = v;
  pintarPalancas();
  pintarEtica();
};
$("ed-a").addEventListener("click", () => editar("A"));
$("ed-b").addEventListener("click", () => {
  if (!estado.comparar) {
    estado.comparar = true;
    $<HTMLInputElement>("comparar").checked = true;
    alCambiar(50);
  }
  editar("B");
});
$<HTMLInputElement>("comparar").addEventListener("change", (e) => {
  estado.comparar = (e.target as HTMLInputElement).checked;
  if (!estado.comparar) estado.editando = "A";
  alCambiar(50);
});
$("copiar").addEventListener("click", () => {
  estado.B = { ...estado.A };
  alCambiar(50);
});
$("compartir").addEventListener("click", async () => {
  const url = enlaceActual();
  const aviso = $("aviso-copia");
  try {
    await navigator.clipboard.writeText(url);
    aviso.textContent = "Enlace copiado. Quien lo abra verá estas mismas versiones A y B.";
  } catch {
    aviso.textContent = "No se pudo copiar automáticamente. Copia la dirección de la barra del navegador.";
  }
  aviso.classList.add("copiado");
  $("compartir").textContent = "Copiado";
  setTimeout(() => ($("compartir").textContent = "Copiar enlace"), 2000);
});
let rz: number | null = null;
window.addEventListener("resize", () => {
  if (rz !== null) clearTimeout(rz);
  rz = window.setTimeout(() => estado.res && graficos.retencion($("ch-ret"), $("ley-ret"), estado.res.A, estado.res.B), 100);
});

pintarPalancas();
pintarEtica();
pedir(50);
