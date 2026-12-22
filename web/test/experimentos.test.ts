import { describe, expect, it } from "vitest";
import { PALANCAS_DEFECTO } from "@motor";
import { deCada100, EXPERIMENTOS, palancasDe, porQue, veredicto } from "../src/experimentos";
import { agresividad } from "../src/logica";

const sube = { d: 0.08, ruido: false }, baja = { d: -0.25, ruido: false }, igual = { d: 0.002, ruido: true };

describe("veredicto", () => {
  it("rojo si se gana menos y se pierden jugadores", () => {
    expect(veredicto(baja, baja, 24, 30).tono).toBe("rojo");
  });
  it("ámbar en el dilema dinero frente a jugadores", () => {
    expect(veredicto(sube, baja, 24, 24).tono).toBe("ambar");
  });
  it("ámbar si gana más pero la agresividad sube mucho", () => {
    expect(veredicto(sube, igual, 24, 40)).toMatchObject({ tono: "ambar", titulo: expect.stringMatching(/presiona/) });
  });
  it("verde si gana más sin perder jugadores ni presionar", () => {
    expect(veredicto(sube, igual, 24, 26).tono).toBe("verde");
  });
  it("gris si no cambia nada", () => {
    expect(veredicto(igual, igual, 24, 24).tono).toBe("gris");
  });
});

describe("experimentos", () => {
  it("cada uno cambia una sola palanca respecto al original", () => {
    for (const e of EXPERIMENTOS) {
      const pl = palancasDe(e);
      const distintas = (Object.keys(PALANCAS_DEFECTO) as (keyof typeof pl)[]).filter((k) => pl[k] !== PALANCAS_DEFECTO[k]);
      expect(distintas).toEqual([e.k]);
    }
  });
  it("todos tienen explicación", () => {
    const r = { arpu: { p10: 1, p50: 1, p90: 1 }, ingresosFuente: { tienda: { p50: 1 }, gacha: { p50: 1 }, pase: { p50: 1 }, anuncios: { p50: 1 } } } as never;
    for (const e of EXPERIMENTOS) {
      const pB = palancasDe(e);
      const txt = porQue(e.k, { pA: PALANCAS_DEFECTO, pB, A: r, B: r, agA: agresividad(PALANCAS_DEFECTO).total, agB: agresividad(pB).total });
      expect(txt.length).toBeGreaterThan(40);
    }
  });
  it("formatea 'de cada 100'", () => {
    expect(deCada100(0.018)).toBe("1,8 de cada 100");
    expect(deCada100(0.3)).toBe("30 de cada 100");
  });
});
