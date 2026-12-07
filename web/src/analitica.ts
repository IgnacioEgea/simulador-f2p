/**
 * Medición de uso con Umami (https://umami.is): sin cookies ni datos personales,
 * así que no hace falta banner. Solo se activa en la web publicada; en local y en
 * las versiones de prueba de Vercel no se envía nada.
 *
 * Para que no cuenten tus propias visitas abre una vez la web con ?yo=1
 * (se guarda en ese navegador). Para volver a contarlas: ?yo=0.
 */

/** Código de la web en Umami (Ajustes → Websites → Website ID). Vacío = no se mide nada. */
export const UMAMI_ID = "";
const DOMINIO = "simulador-f2p.vercel.app";
const SCRIPT = "https://cloud.umami.is/script.js";
const CLAVE_YO = "umami.disabled"; // la misma clave que respeta el propio Umami

type Datos = Record<string, string | number>;
interface Umami {
  track(nombre: string, datos?: Datos): void;
  track(fn: (props: Record<string, unknown>) => Record<string, unknown>): void;
}
declare global {
  interface Window {
    umami?: Umami;
  }
}

let activa = false;
const cola: Array<(u: Umami) => void> = [];

function excluido(): boolean {
  try {
    const yo = new URLSearchParams(location.search).get("yo");
    if (yo === "1") localStorage.setItem(CLAVE_YO, "1");
    if (yo === "0") localStorage.removeItem(CLAVE_YO);
    return localStorage.getItem(CLAVE_YO) === "1";
  } catch {
    return false;
  }
}

/** Carga el script de Umami si toca. Llamar una vez al arrancar. */
export function iniciarAnalitica() {
  if (!UMAMI_ID || location.hostname !== DOMINIO || excluido()) return;
  activa = true;
  const s = document.createElement("script");
  s.defer = true;
  s.src = SCRIPT;
  s.dataset.websiteId = UMAMI_ID;
  s.dataset.domains = DOMINIO;
  s.dataset.autoPageview = "false"; // las "páginas" (pantallas) las mandamos nosotros
  s.dataset.excludeSearch = "true"; // la dirección lleva los valores de los controles: no hacen falta
  s.addEventListener("load", () => {
    const u = window.umami;
    if (u) for (const f of cola.splice(0)) f(u);
  });
  document.head.appendChild(s);
}

function enviar(f: (u: Umami) => void) {
  if (!activa) return;
  const u = window.umami;
  if (u) f(u);
  else if (cola.length < 50) cola.push(f);
}

/** Cuenta una visita a una pantalla ("inicio", "resultado", "detalles") como si fuera una página. */
export function pantalla(nombre: string) {
  enviar((u) => u.track((p) => ({ ...p, url: "/" + nombre, title: "Simulador F2P · " + nombre })));
}

/** Cuenta una acción (evento) con datos opcionales. */
export function evento(nombre: string, datos?: Datos) {
  enviar((u) => (datos ? u.track(nombre, datos) : u.track(nombre)));
}

/** Para no contar 20 eventos al arrastrar: solo el primero de cada clave en `ms` milisegundos. */
const ultimos = new Map<string, number>();
export function eventoUnaVez(nombre: string, datos: Datos, clave: string, ms = 3000) {
  const ahora = Date.now();
  if ((ultimos.get(clave) ?? 0) > ahora - ms) return;
  ultimos.set(clave, ahora);
  evento(nombre, datos);
}
