/**
 * Demos: el diseño de monetización de 10 juegos conocidos, traducido a las palancas del simulador.
 *
 * Los 10.000 jugadores virtuales son los mismos en todas las demos: solo cambia el diseño. Las cifras NO
 * son una estimación de lo que gana cada juego. Cada valor lleva su fuente o la marca de supuesto.
 * Precios en dólares pasados a euros 1:1 (como en el resto del modelo) y redondeados al paso del control.
 */
import { PALANCAS_DEFECTO, type Fuente, type Palancas } from "@motor";

export interface Enlace {
  titulo: string;
  url: string;
}
export interface Dato {
  /** Palanca a la que corresponde, o la fuente de ingresos que el juego no tiene. */
  k: keyof Palancas | Fuente;
  texto: string;
  /** Sin fuente = supuesto propio. */
  fuente?: Enlace;
}
export type Encaje = "si" | "parte" | "no";
export interface Juego {
  id: string;
  nombre: string;
  icono: string;
  /** Cómo gana dinero, en una línea. */
  resumen: string;
  palancas: Partial<Palancas>;
  /** Formas de ganar dinero que el juego no tiene (o que el modelo no puede representar). */
  sin: Fuente[];
  datos: Dato[];
  /** Contraste del resultado de la simulación con lo que se sabe del juego. */
  encaje: { nivel: Encaje; texto: string; fuente?: Enlace };
  /** Lo que el simulador no representa de este juego. */
  falta: string;
}

const APPMAGIC: Enlace = { titulo: "AppMagic, vía Udonis (2026)", url: "https://www.blog.udonis.co/mobile-marketing/mobile-games/top-grossing-mobile-games" };
const ADS_SUPUESTO = "No encontré una cifra pública: es un supuesto.";

export const JUEGOS: Juego[] = [
  {
    id: "genshin", nombre: "Genshin Impact", icono: "⚔️", resumen: "Personajes al azar y pase de batalla",
    palancas: { gachaP: 0.006, gachaPity: 90, gachaCoste: 2, gachaCada: 21, pasePrecio: 10, paseDias: 42, adsTope: 0 },
    sin: ["anuncios"],
    datos: [
      { k: "gachaP", texto: "0,6 % de que toque un personaje de 5 estrellas en cada tirada.", fuente: { titulo: "Genshin Impact Wiki", url: "https://genshin-impact.fandom.com/wiki/Wish" } },
      { k: "gachaPity", texto: "5 estrellas seguro en la tirada 90.", fuente: { titulo: "Genshin Impact Wiki", url: "https://genshin-impact.fandom.com/wiki/Wish" } },
      { k: "gachaCoste", texto: "Desde 1,98 $ por tirada (redondeado a 2 €).", fuente: { titulo: "GamesRadar", url: "https://www.gamesradar.com/games/open-world/thanks-to-the-ftc-genshin-impact-has-to-say-the-quiet-part-out-loud-obtaining-a-single-character-can-cost-up-to-usd475" } },
      { k: "gachaCada", texto: "Cada evento dura unas 3 semanas.", fuente: { titulo: "Genshin Impact Wiki", url: "https://genshin-impact.fandom.com/wiki/Wish" } },
      { k: "pasePrecio", texto: "9,99 $ por temporada.", fuente: { titulo: "Pro Game Guides", url: "https://progameguides.com/genshin-impact/genshin-impact-battle-pass/" } },
      { k: "paseDias", texto: "La fuente habla de unos 45 días; se usan 42, las 6 semanas de cada versión del juego.", fuente: { titulo: "Pro Game Guides", url: "https://progameguides.com/genshin-impact/genshin-impact-battle-pass/" } },
    ],
    encaje: { nivel: "si", texto: "Es la demo que más dinero saca por jugador, y también es el que más gana por descarga en la realidad de los que tienen cifra pública aquí (19,76 $ acumulados).", fuente: APPMAGIC },
    falta: "El 50 % de probabilidad de que el 5 estrellas no sea el personaje destacado: conseguir uno concreto puede llegar a costar 475 $, más del doble que aquí. Tampoco la suscripción mensual.",
  },
  {
    id: "fgo", nombre: "Fate/Grand Order", icono: "🔮", resumen: "Casi todo viene de los premios al azar",
    palancas: { gachaP: 0.008, gachaPity: 330, gachaCoste: 1.5, gachaCada: 14, adsTope: 0 },
    sin: ["pase", "anuncios"],
    datos: [
      { k: "gachaP", texto: "Entre 0,7 % y 0,8 % para el personaje destacado.", fuente: { titulo: "shattered.io (2026)", url: "https://shattered.io/fate-grand-order-pity-odds-2026/" } },
      { k: "gachaPity", texto: "El destacado sale seguro en la tirada 330.", fuente: { titulo: "Web oficial de Fate/Grand Order", url: "https://webview.fate-go.us/iframe/2026/0319_new_mst_pu/" } },
      { k: "gachaCoste", texto: "3 cristales por tirada; 167 cristales cuestan 79,99 $: 1,44 $ (redondeado a 1,50 €).", fuente: { titulo: "shattered.io (2026)", url: "https://shattered.io/fate-grand-order-pity-odds-2026/" } },
      { k: "gachaCada", texto: "Un evento cada 14 días. Las fechas varían mucho: es un supuesto." },
    ],
    encaje: { nivel: "si", texto: "Conseguir el premio cuesta aquí 174 € de media. La estimación publicada para el juego real es de 167 a 185 $.", fuente: { titulo: "shattered.io (2026)", url: "https://shattered.io/fate-grand-order-pity-odds-2026/" } },
    falta: "Las tiradas gratis que regala el juego y los coleccionistas que buscan varias copias del mismo personaje.",
  },
  {
    id: "pokemon-pocket", nombre: "Pokémon TCG Pocket", icono: "🃏", resumen: "Sobres de cartas y pase mensual",
    palancas: { gachaP: 0.0165, gachaPity: 100, gachaCoste: 1.25, gachaCada: 30, pasePrecio: 10, paseDias: 30, adsTope: 0 },
    sin: ["anuncios"],
    datos: [
      { k: "gachaP", texto: "Alrededor de 1,66 % por sobre para una carta ex concreta. La cifra es una estimación de la fuente.", fuente: { titulo: "TopUpList (2026)", url: "https://topuplist.com/de/blogs/detail/everyday-wonders-pull-rates-pack-points-guide" } },
      { k: "gachaPity", texto: "Con 100 sobres juntas los 500 puntos para elegir una carta ex.", fuente: { titulo: "Pokémon Zone", url: "https://pokemon-zone.com/articles/tcg-pocket-in-game-economy" } },
      { k: "gachaCoste", texto: "6 lingotes por sobre, a unos 0,20 $ cada uno: 1,20 $ (redondeado a 1,25 €).", fuente: { titulo: "Game8", url: "https://game8.co/games/Pokemon-TCG-Pocket/archives/481400" } },
      { k: "gachaCada", texto: "Una colección nueva al mes, más o menos: es un supuesto." },
      { k: "pasePrecio", texto: "9,99 € al mes por el pase prémium.", fuente: { titulo: "Bulbapedia", url: "https://bulbapedia.bulbagarden.net/wiki/TCG_Pocket" } },
      { k: "paseDias", texto: "Se renueva cada 30 días.", fuente: { titulo: "Bulbapedia", url: "https://bulbapedia.bulbagarden.net/wiki/TCG_Pocket" } },
    ],
    encaje: { nivel: "parte", texto: "Sale como el juego de premios al azar que menos presiona, porque el tope de gasto por carta es bajo (125 €). No encontré ingresos por descarga para contrastar el dinero." },
    falta: "Los dos sobres gratis al día y las cartas más raras, que cuestan hasta 500 sobres.",
  },
  {
    id: "lol", nombre: "League of Legends", icono: "🏰", resumen: "Aspectos, pase largo y premios al azar",
    palancas: { gachaP: 0.005, gachaPity: 80, gachaCoste: 3, gachaCada: 41, pasePrecio: 13, paseDias: 68, adsTope: 0 },
    sin: ["anuncios"],
    datos: [
      { k: "gachaP", texto: "0,5 % de que toque el aspecto exaltado.", fuente: { titulo: "Riot Games", url: "https://support.riotgames.com/en-us/league-of-legends/store/the-sanctum" } },
      { k: "gachaPity", texto: "Sale seguro en la tirada 80.", fuente: { titulo: "Riot Games", url: "https://support.riotgames.com/en-us/league-of-legends/store/the-sanctum" } },
      { k: "gachaCoste", texto: "400 RP por tirada, unos 2,96 € con el paquete de 13.500 RP (redondeado a 3 €).", fuente: { titulo: "Precios de RP", url: "https://blog.loltheory.gg/riot-points-prices/" } },
      { k: "gachaCada", texto: "8 lanzamientos entre enero y noviembre de 2026: uno cada 41 días de media.", fuente: { titulo: "Wiki de League of Legends", url: "https://wiki.leagueoflegends.com/en-us/Sanctum?oldid=4089771" } },
      { k: "pasePrecio", texto: "1.650 RP, unos 13 €.", fuente: { titulo: "Riot Games", url: "https://support.riotgames.com/en-us/league-of-legends/events/league-of-legends-season-3-act-i" } },
      { k: "paseDias", texto: "Del 29 de julio al 5 de octubre de 2026: 68 días.", fuente: { titulo: "Riot Games", url: "https://support.riotgames.com/en-us/league-of-legends/events/league-of-legends-season-3-act-i" } },
    ],
    encaje: { nivel: "parte", texto: "El tope de gasto cuadra: 240 € aquí y 32.000 RP (unos 237 €) en el juego. Pero el simulador da al azar casi todo el dinero, y no encontré ningún dato que lo confirme. Además es un juego de PC y las cifras de abandono del modelo son de móvil.", fuente: { titulo: "Wiki de League of Legends", url: "https://wiki.leagueoflegends.com/en-us/Sanctum?oldid=4089771" } },
    falta: "Los jugadores de PC, que se comportan distinto a los de móvil, y la compra directa de aspectos con sus propios precios.",
  },
  {
    id: "fortnite", nombre: "Fortnite", icono: "🏗️", resumen: "Tienda de aspectos y pase de batalla",
    palancas: { pasePrecio: 9, paseDias: 88, adsTope: 0 },
    sin: ["gacha", "anuncios"],
    datos: [
      { k: "pasePrecio", texto: "800 paVos, que cuestan 8,99 $ desde marzo de 2026.", fuente: { titulo: "Dot Esports", url: "https://dotesports.com/fortnite/news/fortnite-raises-v-bucks-prices-lowers-battle-pass-cost" } },
      { k: "paseDias", texto: "110, 78 y 75 días en las tres últimas temporadas completas: 88 de media.", fuente: { titulo: "Pro Game Guides", url: "https://progameguides.com/fortnite/start-and-end-dates-for-all-fortnite-seasons/" } },
    ],
    encaje: { nivel: "parte", texto: "Acierta en que la tienda da más dinero que el pase, como en el juego real. Pero seguramente se queda corto en el total: aquí, quien no puede tirar en premios al azar no gasta ese dinero en aspectos.", fuente: { titulo: "Esports.gg", url: "https://esports.gg/guides/fortnite/how-does-fortnite-make-money/" } },
    falta: "La suscripción mensual, las colaboraciones con marcas y que completar el pase devuelve paVos para comprar el siguiente. Tampoco es un juego solo de móvil.",
  },
  {
    id: "brawl-stars", nombre: "Brawl Stars", icono: "🌵", resumen: "Pase mensual y ofertas de tienda",
    palancas: { pasePrecio: 9, paseDias: 29, adsTope: 0 },
    sin: ["gacha", "anuncios"],
    datos: [
      { k: "pasePrecio", texto: "8,99 $ el pase normal (12,99 $ la versión Plus).", fuente: { titulo: "Sportsdunia (marzo de 2026)", url: "https://www.sportsdunia.com/gaming/brawl-stars-sands-of-time-brawl-pass-march-2026" } },
      { k: "paseDias", texto: "Del 4 de marzo al 2 de abril de 2026: 29 días.", fuente: { titulo: "Sportsdunia (marzo de 2026)", url: "https://www.sportsdunia.com/gaming/brawl-stars-sands-of-time-brawl-pass-march-2026" } },
      { k: "anuncios", texto: "El juego quitó los anuncios en 2018.", fuente: { titulo: "Pocket Gamer", url: "https://www.pocketgamer.com/brawl-stars/brawl-stars-is-set-to-remove-ads-indefinitely" } },
    ],
    encaje: { nivel: "parte", texto: "Acierta en que gana bastante menos por jugador que Genshin (4,15 $ frente a 19,76 $ por descarga). Falla al dejarlo casi igual que Royal Match, que en realidad gana más del doble.", fuente: APPMAGIC },
    falta: "Los premios sorpresa que se consiguen jugando y las ofertas personalizadas.",
  },
  {
    id: "clash-royale", nombre: "Clash Royale", icono: "👑", resumen: "Pase de temporada y ofertas de tienda",
    palancas: { pasePrecio: 12, paseDias: 28, adsTope: 0 },
    sin: ["gacha", "anuncios"],
    datos: [
      { k: "pasePrecio", texto: "11,99 $, el último precio oficial publicado (2023).", fuente: { titulo: "Supercell", url: "https://supercell.com/en/games/clashroyale/blog/news/pass-royale-price-changes-2/" } },
      { k: "paseDias", texto: "4 semanas la temporada actual; la anterior duró 5.", fuente: { titulo: "Timesaver (2026)", url: "https://timesaver.gg/blog/is-pass-royale-worth-it-october-2026-shocktober" } },
      { k: "anuncios", texto: "Sin anuncios en la demo. No lo pude confirmar: es un supuesto." },
    ],
    encaje: { nivel: "parte", texto: "Se comporta como Brawl Stars, que es de la misma empresa y vende lo mismo. Con el pase más caro, pagan menos jugadores pero cada uno deja más. No encontré ingresos por descarga para contrastarlo." },
    falta: "Los cofres de la suerte: se consiguen sobre todo jugando y no encontré sus probabilidades.",
  },
  {
    id: "candy-crush", nombre: "Candy Crush Saga", icono: "🍬", resumen: "Compras pequeñas para pasar de nivel",
    palancas: { adsTope: 1 },
    sin: ["gacha", "pase"],
    datos: [
      { k: "adsTope", texto: `Hay vídeos con premio, pero solo para algunos jugadores. ${ADS_SUPUESTO}`, fuente: { titulo: "Comunidad de King", url: "https://community.king.com/en/candy-crush-saga/discussion/589491/request-to-restore-rewarded-video-ads-on-my-candy-crush-saga-account" } },
      { k: "pase", texto: "Existe un pase, pero dura de martes a domingo y el simulador no baja de 14 días.", fuente: { titulo: "Comunidad de King", url: "https://community.king.com/en/candy-crush-saga/discussion/482495/about-season-pass" } },
    ],
    encaje: { nivel: "no", texto: "Lo deja en la mitad que Brawl Stars, y en realidad gana más por descarga (5,65 $ frente a 4,15 $). Al modelo le falta su pase semanal y que mucha gente haga compras pequeñas a menudo.", fuente: APPMAGIC },
    falta: "El pase semanal, las vidas y pagar por seguir justo cuando te quedas a un movimiento, que es su truco principal.",
  },
  {
    id: "royal-match", nombre: "Royal Match", icono: "🤴", resumen: "Puzles sin anuncios, con pase mensual",
    palancas: { pasePrecio: 10, paseDias: 30, adsTope: 0 },
    sin: ["gacha", "anuncios"],
    datos: [
      { k: "pasePrecio", texto: "9,99 $.", fuente: { titulo: "App Store", url: "https://apps.apple.com/us/app/royal-match/id1482155847" } },
      { k: "paseDias", texto: "Dura un mes.", fuente: { titulo: "Dream Games", url: "https://dreamgames.helpshift.com/hc/az/3-royal-match/faq/112-royal-pass" } },
      { k: "anuncios", texto: "No tiene anuncios.", fuente: { titulo: "Esports.net", url: "https://www.esports.net/news/mobile-games/how-does-royal-match-make-money/" } },
    ],
    encaje: { nivel: "no", texto: "Lo deja casi igual que Brawl Stars porque los dos venden casi lo mismo, pero en realidad gana más del doble por descarga (9,80 $ frente a 4,15 $). El simulador usa el mismo público en todos los juegos y aquí se nota.", fuente: APPMAGIC },
    falta: "Su público, que paga más que la media, y pagar por movimientos extra al final de cada nivel.",
  },
  {
    id: "subway-surfers", nombre: "Subway Surfers", icono: "🛹", resumen: "Vive sobre todo de los anuncios",
    palancas: { adsTope: 6 },
    sin: ["gacha", "pase"],
    datos: [
      { k: "adsTope", texto: `Ofrece vídeos para seguir la partida, ganar llaves o abrir cajas. ${ADS_SUPUESTO}`, fuente: { titulo: "FoxData", url: "https://foxdata.com/en/blogs/subway-surfers-ingenious-monetization-strategies/" } },
      { k: "adsEcpm", texto: "6,70 € por cada 1.000 vídeos, el valor general del simulador." },
      { k: "pase", texto: "La App Store no muestra ningún pase de pago.", fuente: { titulo: "App Store", url: "https://apps.apple.com/in/app/id512939461" } },
    ],
    encaje: { nivel: "no", texto: "Acierta en que es el que menos gana por jugador. Pero dice que la mayor parte viene de la tienda (un 70 %), y el juego real vive sobre todo de los anuncios. El simulador le da los mismos compradores que a los demás.", fuente: { titulo: "Levvvel (2026)", url: "https://levvvel.com/statistics/subway-surfers/" } },
    falta: "Los anuncios que salen sin elegirlos y un público que casi nunca compra.",
  },
];

export const juegoPorId = (id: string | null) => JUEGOS.find((j) => j.id === id) ?? null;

/** Palancas completas de un juego (o las del juego de ejemplo si no hay ninguno). */
export const palancasJuego = (j: Juego | null): Palancas => ({ ...PALANCAS_DEFECTO, ...j?.palancas });

export const ENCAJE: Record<Encaje, { icono: string; clase: string; titulo: string }> = {
  si: { icono: "✓", clase: "verde", titulo: "Sí, cuadra con lo que se sabe" },
  parte: { icono: "≈", clase: "ambar", titulo: "Solo en parte" },
  no: { icono: "✕", clase: "rojo", titulo: "No del todo: aquí el simulador falla" },
};
