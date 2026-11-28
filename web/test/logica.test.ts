import { describe, expect, it } from "vitest";
import { PALANCAS_DEFECTO } from "@motor";
import { agresividad, codificar, comparar, costeEsperadoGacha, decodificar, nivelAgresividad, resumirComparacion } from "../src/logica";
import { ajustar, TODAS } from "../src/palancas";

const rango = (p50: number, ancho = 0.1) => ({ p10: p50 * (1 - ancho), p50, p90: p50 * (1 + ancho) });

describe("comparar", () => {
  it("marca como ruido los cambios pequeños frente a la variabilidad", () => {
    expect(comparar(rango(1, 0.2), rango(1.05)).ruido).toBe(true);
    expect(comparar(rango(1, 0.2), rango(1.2)).ruido).toBe(false);
    expect(comparar(rango(1, 0.2), rango(1.2)).d).toBeCloseTo(0.2);
  });
});

describe("resumirComparacion", () => {
  const sube = { d: 0.1, ruido: false }, baja = { d: -0.2, ruido: false }, igual = { d: 0.001, ruido: true };
  const frase = (r: ReturnType<typeof resumirComparacion>) => r.partes.map((p) => p.texto).join("");
  it("describe el dilema dinero frente a retención", () => {
    const r = resumirComparacion(sube, baja);
    expect(frase(r)).toBe("La versión B gana un 10 % más por jugador y pierde un 20 % de los jugadores que siguen al mes.");
    expect(r.consejo).toMatch(/dilema/);
  });
  it("reconoce una mejora sin coste", () => {
    expect(resumirComparacion(igual, sube).consejo).toMatch(/mejora/);
  });
  it("avisa cuando no hay diferencias claras", () => {
    expect(resumirComparacion(igual, igual).consejo).toMatch(/pequeñas/);
  });
});

describe("gacha", () => {
  it("coste esperado con pity 90 y probabilidad 0,6 % ≈ 139 €", () => {
    expect(costeEsperadoGacha(PALANCAS_DEFECTO)).toBeCloseTo(139.4, 0);
  });
});

describe("agresividad", () => {
  it("la configuración por defecto es moderada y una agresiva sube", () => {
    const base = agresividad(PALANCAS_DEFECTO).total;
    expect(nivelAgresividad(base).texto).toBe("Moderada");
    const dura = agresividad({ ...PALANCAS_DEFECTO, gachaPity: 200, gachaCoste: 3, adsTope: 8, gachaCada: 7, paseDias: 14 }).total;
    expect(dura).toBeGreaterThan(80);
    expect(nivelAgresividad(dura).texto).toBe("Muy alta");
  });
});

describe("enlace compartible", () => {
  it("codifica solo lo que cambia y se puede leer de vuelta", () => {
    const p = new URLSearchParams();
    const B = { ...PALANCAS_DEFECTO, gachaP: 0.004, adsTope: 0 };
    codificar(PALANCAS_DEFECTO, "a", p);
    codificar(B, "b", p);
    expect(p.toString()).toBe("b.gachaP=0.004&b.adsTope=0");
    expect(decodificar(p, "a")).toEqual(PALANCAS_DEFECTO);
    expect(decodificar(p, "b")).toEqual(B);
  });
  it("ignora valores inválidos", () => {
    const p = new URLSearchParams("a.precio=abc&a.gachaPity=-5&a.inventada=3");
    expect(decodificar(p, "a")).toEqual(PALANCAS_DEFECTO);
  });
  it("ajusta valores fuera de rango al control", () => {
    const pity = TODAS.find((x) => x.k === "gachaPity")!;
    expect(ajustar(pity, 999)).toBe(200);
    expect(ajustar(pity, 92)).toBe(90);
  });
});
