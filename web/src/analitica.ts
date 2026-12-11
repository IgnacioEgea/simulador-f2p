/**
 * Medición de uso con PostHog (https://posthog.com), en modo sin cookies:
 * no guarda nada en el navegador del visitante, así que no hace falta banner.
 * Solo se activa en la web publicada; en local y en las versiones de prueba
 * de Vercel no se envía nada.
 *
 * Para que no cuenten tus propias visitas abre una vez la web con ?yo=1
 * (se guarda en ese navegador). Para volver a contarlas: ?yo=0.
 */
import type { PostHog } from "posthog-js";

/** Clave pública del proyecto en PostHog (Settings → Project → Project token, empieza por "phc_"). Vacía = no se mide nada. */
export const POSTHOG_CLAVE = "phc_w7q6M5bB8CrEQWoANKTBDNWWLwuBdh6xqYaSEPbnwAzk";
/** Servidor de PostHog: EU si la cuenta se creó en eu.posthog.com. */
const POSTHOG_HOST = "https://eu.i.posthog.com";
const DOMINIO = "simulador-f2p.vercel.app";
const CLAVE_YO = "simulador.sin-analitica";

type Datos = Record<string, string | number>;

let ph: PostHog | null = null;
let activa = false;
const cola: Array<(p: PostHog) => void> = [];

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

/** Carga PostHog si toca. Llamar una vez al arrancar. */
export function iniciarAnalitica() {
  if (!POSTHOG_CLAVE || location.hostname !== DOMINIO || excluido()) return;
  activa = true;
  // Se carga aparte para no hacer más pesada la primera carga de la web
  import("posthog-js").then(({ default: posthog }) => {
    posthog.init(POSTHOG_CLAVE, {
      api_host: POSTHOG_HOST,
      defaults: "2026-08-30",
      cookieless_mode: "always", // sin cookies ni almacenamiento local
      capture_pageview: false, // las "páginas" (pantallas) las mandamos nosotros
      capture_pageleave: true, // permite medir cuánto tiempo se quedan
      autocapture: false, // solo los eventos con nombre de abajo, para que el panel sea legible
      disable_session_recording: true,
      person_profiles: "never",
      advanced_disable_flags: true, // no usamos feature flags: una llamada menos
    });
    ph = posthog;
    for (const f of cola.splice(0)) f(posthog);
  }).catch(() => {
    activa = false; // si un bloqueador lo impide, la web sigue igual
  });
}

function enviar(f: (p: PostHog) => void) {
  if (!activa) return;
  if (ph) f(ph);
  else if (cola.length < 50) cola.push(f);
}

/** Cuenta una visita a una pantalla ("inicio", "resultado", "detalles") como si fuera una página. */
export function pantalla(nombre: string) {
  enviar((p) => p.capture("$pageview", { $current_url: location.origin + "/" + nombre, pantalla: nombre }));
}

/** Cuenta una acción (evento) con datos opcionales. */
export function evento(nombre: string, datos?: Datos) {
  enviar((p) => p.capture(nombre, datos));
}

/** Para no contar 20 eventos al pulsar varias veces: solo el primero de cada clave en `ms` milisegundos. */
const ultimos = new Map<string, number>();
export function eventoUnaVez(nombre: string, datos: Datos, clave: string, ms = 3000) {
  const ahora = Date.now();
  if ((ultimos.get(clave) ?? 0) > ahora - ms) return;
  ultimos.set(clave, ahora);
  evento(nombre, datos);
}
