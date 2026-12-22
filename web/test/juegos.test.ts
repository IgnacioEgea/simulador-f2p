import { beforeAll, describe, expect, it } from "vitest";
import { calibrar, monteCarlo, PALANCAS_DEFECTO, resumir, type Fuente, type Resumen } from "@motor";
import { experimentosDe, palancasDe } from "../src/experimentos";
import { JUEGOS, palancasJuego, segmentosJuego, type Juego } from "../src/juegos";
import { codificar, costeEsperadoGacha, decodificar } from "../src/logica";
import { ajustar, TODAS } from "../src/palancas";
import { cuotaDe, factorPago, GENEROS, type Genero } from "../src/publico";

const res: Record<string, Resumen> = {};
const simular = (j: Juego) => {
  const segmentos = segmentosJuego(j);
  const { r1, b } = calibrar(undefined, segmentos);
  return resumir(monteCarlo({ r1, b, palancas: palancasJuego(j), segmentos }, 50));
};
beforeAll(() => {
  for (const j of JUEGOS) res[j.id] = simular(j);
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
    for (const d of j.datos) expect(d.fuente || d.supuesto, d.texto).toBeTruthy();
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
  it("Genshin es la demo que más gana por jugador", () => {
    expect(orden()[0]).toBe("genshin");
  });
  it("coste del premio en Fate/Grand Order: dentro de los 167-185 $ publicados", () => {
    expect(Math.round(costeEsperadoGacha(palancasJuego(juego("fgo"))))).toBe(174);
  });
  it("Fortnite: la tienda da más que el pase", () => {
    expect(fuente("fortnite", "tienda")).toBeGreaterThan(fuente("fortnite", "pase"));
  });
  it("mismo orden que los ingresos por descarga publicados: Genshin, Royal Match, Candy Crush, Brawl Stars", () => {
    const publicado = ["genshin", "royal-match", "candy-crush", "brawl-stars"];
    expect(orden().filter((id) => publicado.includes(id))).toEqual(publicado);
  });
  it("ese orden depende del género: como juego de disparos, Brawl Stars adelanta a Candy Crush pero no a Royal Match", () => {
    const v = simular({ ...juego("brawl-stars"), genero: "disparos" }).arpu.p50;
    expect(v).toBeGreaterThan(arpu("candy-crush"));
    expect(v).toBeLessThan(arpu("royal-match"));
  });
  it("toda comparación con la realidad cita su fuente", () => {
    for (const j of JUEGOS) expect(!!j.encaje.fuente, j.id).toBe(j.encaje.nivel !== "sin-datos");
  });
  it("Subway Surfers: los anuncios dan casi la mitad, y entre un 45 y un 54 % según su frecuencia", () => {
    const parte = (adsForzados: number) => {
      const j = juego("subway-surfers");
      const r = simular({ ...j, palancas: { ...j.palancas, adsForzados } });
      return Math.round((100 * r.ingresosFuente.anuncios.p50) / (r.ingresosFuente.anuncios.p50 + r.ingresosFuente.tienda.p50));
    };
    expect([23 / 5, 6.5, 23 / 2].map(parte)).toEqual([45, 49, 54]);
  });
});

describe("enlaces", () => {
  it("el enlace conserva un cambio que vuelve al valor por defecto", () => {
    const A = { ...PALANCAS_DEFECTO, adsTope: 0 }, B = { ...PALANCAS_DEFECTO };
    const q = new URLSearchParams();
    codificar(B, "b", q, A);
    expect(decodificar(q, "b", A)).toEqual(B);
  });
});

describe("público por género", () => {
  it("la cuota suma 1 y sin género es la del modelo", () => {
    for (const g of [null, ...(Object.keys(GENEROS) as Genero[])]) {
      const c = cuotaDe(g);
      expect(c.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      expect(1 - c[0]).toBeCloseTo(0.035 * factorPago(g), 12);
    }
  });
  it("no cambia la retención de partida", () => {
    for (const j of JUEGOS.filter((x) => x.id !== "subway-surfers")) expect(res[j.id].retencion[29].p50, j.id).toBeCloseTo(0.018, 2);
  });
});
