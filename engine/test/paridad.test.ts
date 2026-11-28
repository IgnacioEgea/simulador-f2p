/**
 * Pruebas de paridad con el modelo de referencia en Python (`modelo.py`, modo aleatorio "hash").
 * Los valores de referencia se generan con `python3 scripts/exportar_referencia.py`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  calibrar,
  monteCarlo,
  normal,
  resumir,
  retencionEsperada,
  riesgoBase,
  simular,
  uniforme,
  FUENTES,
  type ParametrosSegmentos,
} from "../src/index";

const ref = JSON.parse(readFileSync(new URL("./referencia.json", import.meta.url), "utf8"));
const { r1, b } = ref.calibracion;

const cerca = (a: number, e: number, rel = 1e-9, abs = 1e-12) =>
  expect(Math.abs(a - e)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(e)));

describe("generador aleatorio", () => {
  it("da exactamente los mismos uniformes que Python", () => {
    for (const c of ref.aleatorio.uniforme) expect(uniforme(c.semilla, c.flujo, c.jugador, c.dia)).toBe(c.valor);
  });
  it("da las mismas normales que Python", () => {
    for (const c of ref.aleatorio.normal) cerca(normal(c.semilla, c.a, c.b, c.jugador, c.dia), c.valor, 1e-12);
  });
});

describe("curva de retención y calibración", () => {
  it("reproduce el riesgo base y la retención esperada", () => {
    riesgoBase(r1, b).forEach((q, i) => cerca(q, ref.calibracion.riesgo_base[i], 1e-12));
    retencionEsperada(r1, b).forEach((r, i) => cerca(r, ref.calibracion.retencion_esperada[i], 1e-12));
  });
  it("calibra R1 y b igual que scipy", () => {
    const c = calibrar();
    cerca(c.r1, r1, 1e-4);
    cerca(c.b, b, 1e-4);
  });
});

describe("simulación: paridad por escenario y semilla", () => {
  for (const esc of ref.escenarios) {
    for (const esperado of esc.resultados) {
      it(`${esc.nombre} · semilla ${esperado.semilla}`, () => {
        const r = simular({
          r1,
          b,
          palancas: esc.palancas,
          efectos: esc.efectos,
          segmentos: (esc.segmentos ?? undefined) as ParametrosSegmentos | undefined,
          semilla: esperado.semilla,
          n: 10_000,
        });
        r.retencion.forEach((v, d) => expect(v).toBe(esperado.retencion[d]));
        expect(r.conversion).toBe(esperado.conversion);
        r.cuotaReal.forEach((v, s) => expect(v).toBe(esperado.cuotaReal[s]));
        cerca(r.arpu, esperado.arpu);
        cerca(r.arppu, esperado.arppu);
        for (const f of FUENTES) cerca(r.ingresosFuente[f], esperado.ingresosFuente[f]);
        r.ingresosSeg.forEach((fila, f) => fila.forEach((v, s) => cerca(v, esperado.ingresosSeg[f][s])));
      });
    }
  }
});

describe("propiedades del motor", () => {
  it("es determinista para una misma semilla", () => {
    const a = simular({ r1, b, semilla: 5, n: 2000 });
    const c = simular({ r1, b, semilla: 5, n: 2000 });
    expect(c).toEqual(a);
  });
  it("usa números aleatorios comunes: una palanca de gasto no cambia la retención", () => {
    const base = simular({ r1, b, semilla: 3, n: 5000 });
    const caro = simular({ r1, b, semilla: 3, n: 5000, palancas: { precio: 1.5, adsEcpm: 12 } });
    expect(Array.from(caro.retencion)).toEqual(Array.from(base.retencion));
  });
  it("resume Monte Carlo con mediana y rango P10–P90", () => {
    const res = resumir(monteCarlo({ r1, b, n: 2000 }, 9));
    expect(res.retencion).toHaveLength(90);
    expect(res.arpu.p10).toBeLessThanOrEqual(res.arpu.p50);
    expect(res.arpu.p50).toBeLessThanOrEqual(res.arpu.p90);
  });
});
