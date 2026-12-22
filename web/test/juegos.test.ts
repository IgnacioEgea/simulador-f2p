import { beforeAll, describe, expect, it } from "vitest";
import { calibrar, monteCarlo, PALANCAS_DEFECTO, resumir, type Fuente, type Resumen } from "@motor";
import { experimentosDe, palancasDe } from "../src/experimentos";
import { JUEGOS, palancasJuego } from "../src/juegos";
import { agresividad, codificar, costeEsperadoGacha, decodificar, segmentosSin } from "../src/logica";
import { ajustar, TODAS } from "../src/palancas";

const res: Record<string, Resumen> = {};
beforeAll(() => {
  const { r1, b } = calibrar();
  for (const j of JUEGOS) res[j.id] = resumir(monteCarlo({ r1, b, palancas: palancasJuego(j), segmentos: segmentosSin(j.sin) }, 50));
});
const arpu = (id: string) => res[id].arpu.p50;
const fuente = (id: string, f: Fuente) => res[id].ingresosFuente[f].p50;
const juego = (id: string) => JUEGOS.find((j) => j.id === id)!;

describe("demos de juegos", () => {
  it("son 10, con id único", () => {
    expect(new Set(JUEGOS.map((j) => j.id)).size).toBe(10);
  });
  it.each(JUEGOS.map((j) => [j.id, j] as const))("%s: valores dentro de los controles y explicados", (_, j) => {
    const pl = palancasJuego(j);
    for (const p of TODAS) expect(ajustar(p, pl[p.k]), p.k).toBeCloseTo(pl[p.k], 6);
    for (const k of Object.keys(j.palancas).filter((k) => !(k === "adsTope" && pl.adsTope === 0))) expect(j.datos.map((d) => d.k)).toContain(k);
    for (const d of j.datos) expect(d.fuente || d.texto.includes("supuesto") || d.k === "adsEcpm", d.texto).toBeTruthy();
    expect(j.sin.includes("anuncios")).toBe(pl.adsTope === 0);
  });
  it.each(JUEGOS.map((j) => [j.id, j] as const))("%s: no ingresa nada por lo que no tiene", (id, j) => {
    for (const f of ["tienda", "gacha", "pase", "anuncios"] as const) {
      if (j.sin.includes(f)) expect(fuente(id, f)).toBe(0);
      else expect(fuente(id, f)).toBeGreaterThan(0);
    }
  });
  it.each(JUEGOS.map((j) => [j.id, j] as const))("%s: sus experimentos cambian algo y caben en el enlace", (_, j) => {
    const base = palancasJuego(j);
    for (const e of experimentosDe(base, j.sin)) {
      const B = palancasDe(e, base);
      expect(B[e.k]).not.toBe(base[e.k]);
      expect(ajustar(TODAS.find((p) => p.k === e.k)!, e.valor)).toBeCloseTo(e.valor, 6);
      const q = new URLSearchParams();
      codificar(B, "b", q, base);
      expect(decodificar(q, "b", base)).toEqual(B);
    }
  });
});

// Lo que dicen los textos de "¿Se parece a la realidad?" tiene que seguir siendo verdad si cambia el modelo.
describe("contraste con la realidad", () => {
  const orden = () => JUEGOS.map((j) => j.id).sort((a, b) => arpu(b) - arpu(a));
  it("Genshin es el que más gana por jugador y Subway Surfers el que menos", () => {
    expect(orden()[0]).toBe("genshin");
    expect(orden()[9]).toBe("subway-surfers");
  });
  it("coste del premio en Fate/Grand Order: dentro de los 167-185 $ publicados", () => {
    expect(Math.round(costeEsperadoGacha(palancasJuego(juego("fgo"))))).toBe(174);
  });
  it("Fortnite: la tienda da más que el pase", () => {
    expect(fuente("fortnite", "tienda")).toBeGreaterThan(fuente("fortnite", "pase"));
  });
  it("Pokémon es el gacha que menos presiona", () => {
    const g = JUEGOS.filter((j) => !j.sin.includes("gacha")).map((j) => [agresividad(palancasJuego(j), j.sin).total, j.id] as const);
    expect(g.sort((a, b) => a[0] - b[0])[0][1]).toBe("pokemon-pocket");
  });
  it("Clash Royale: con el pase más caro pagan menos que en Brawl Stars, y cada uno deja más", () => {
    expect(res["clash-royale"].conversion.p50).toBeLessThan(res["brawl-stars"].conversion.p50);
    expect(res["clash-royale"].arppu.p50).toBeGreaterThan(res["brawl-stars"].arppu.p50);
  });
  it("fallos conocidos: Royal Match casi igual que Brawl Stars, Candy Crush en la mitad, Subway Surfers vive de la tienda", () => {
    expect(Math.abs(arpu("royal-match") / arpu("brawl-stars") - 1)).toBeLessThan(0.1);
    expect(arpu("candy-crush") / arpu("brawl-stars")).toBeCloseTo(0.5, 1);
    expect(fuente("subway-surfers", "tienda")).toBeGreaterThan(fuente("subway-surfers", "anuncios"));
  });
});

describe("juegos sin alguna forma de pago", () => {
  it("un gacha que no existe no suma agresividad", () => {
    expect(agresividad(PALANCAS_DEFECTO).total).toBe(24);
    expect(agresividad(PALANCAS_DEFECTO, ["gacha"]).total).toBe(0);
  });
  it("el enlace conserva un cambio que vuelve al valor por defecto", () => {
    const A = { ...PALANCAS_DEFECTO, adsTope: 0 }, B = { ...PALANCAS_DEFECTO };
    const q = new URLSearchParams();
    codificar(B, "b", q, A);
    expect(decodificar(q, "b", A)).toEqual(B);
  });
});
