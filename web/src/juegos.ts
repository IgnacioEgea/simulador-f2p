/**
 * Demos: el diseño de monetización de 10 juegos conocidos, traducido a las palancas del simulador.
 *
 * En cada demo cambian el diseño y la proporción de jugadores que pagan, según el género (publico.ts). Las
 * cifras NO son una estimación de lo que gana cada juego. Cada valor lleva su fuente o la marca de supuesto.
 *
 * Regla para editar este archivo: ninguna afirmación sobre un juego real sin enlace a su fuente, y nada de
 * juicios sobre la empresa. Lo que no se pueda comprobar se dice que no se ha podido comprobar.
 * Precios en dólares pasados a euros 1:1 (como en el resto del modelo) y redondeados al paso del control.
 */
import { PALANCAS_DEFECTO, type Fuente, type Palancas, type ParametrosSegmentos } from "@motor";
import { segmentosSin } from "./logica";
import { cuotaDe, type Genero } from "./publico";

export interface Enlace {
  titulo: string;
  url: string;
}
export interface Dato {
  /** Palanca a la que corresponde, o la fuente de ingresos que el juego no tiene. */
  k: keyof Palancas | Fuente;
  texto: string;
  fuente?: Enlace;
  /** El valor que usa la demo es una suposición nuestra, aunque el texto cite alguna fuente. */
  supuesto?: true;
}
export type Encaje = "si" | "parte" | "no" | "sin-datos";
export interface Juego {
  id: string;
  nombre: string;
  icono: string;
  /** Cómo gana dinero, en una línea. */
  resumen: string;
  /** Género para el público (asignación nuestra). null = público general, sin dato para ese género. */
  genero: Genero | null;
  palancas: Partial<Palancas>;
  /** Formas de ganar dinero que el juego no tiene (o que el modelo no puede representar). */
  sin: Fuente[];
  datos: Dato[];
  /** Contraste del resultado de la simulación con lo que se sabe del juego. */
  encaje: { nivel: Encaje; texto: string; fuente?: Enlace };
  /** Lo que el simulador no representa de este juego. */
  falta: string;
}

const APPMAGIC: Enlace = { titulo: "Estimación de AppMagic, publicada por Udonis", url: "https://www.blog.udonis.co/mobile-marketing/mobile-games/top-grossing-mobile-games" };
const ADS_SUPUESTO = "No hay una cifra pública de cuántos al día.";

export const JUEGOS: Juego[] = [
  {
    id: "genshin", nombre: "Genshin Impact", icono: "⚔️", resumen: "Personajes al azar y pase",
    genero: "rpg",
    palancas: { gachaP: 0.006, gachaPity: 90, gachaCoste: 2, gachaCada: 21, pasePrecio: 10, paseDias: 42, adsTope: 0 },
    sin: ["anuncios"],
    datos: [
      { k: "gachaP", texto: "0,6 % de que toque un personaje de 5 estrellas en cada tirada.", fuente: { titulo: "Genshin Impact Wiki", url: "https://genshin-impact.fandom.com/wiki/Wish" } },
      { k: "gachaPity", texto: "5 estrellas seguro en la tirada 90.", fuente: { titulo: "Genshin Impact Wiki", url: "https://genshin-impact.fandom.com/wiki/Wish" } },
      { k: "gachaCoste", texto: "1,98 $ es lo mínimo que cuesta una tirada comprada (redondeado a 2 €).", fuente: { titulo: "GamesRadar", url: "https://www.gamesradar.com/games/open-world/thanks-to-the-ftc-genshin-impact-has-to-say-the-quiet-part-out-loud-obtaining-a-single-character-can-cost-up-to-usd475" } },
      { k: "gachaCada", texto: "Cada evento dura unas 3 semanas.", fuente: { titulo: "Genshin Impact Wiki", url: "https://genshin-impact.fandom.com/wiki/Wish" } },
      { k: "pasePrecio", texto: "9,99 $ por temporada.", fuente: { titulo: "Pro Game Guides", url: "https://progameguides.com/genshin-impact/genshin-impact-battle-pass/" } },
      { k: "paseDias", texto: "La fuente habla de unos 45 días; se usan 42, las 6 semanas de cada versión del juego.", fuente: { titulo: "Pro Game Guides", url: "https://progameguides.com/genshin-impact/genshin-impact-battle-pass/" } },
    ],
    encaje: { nivel: "si", texto: "De los cuatro juegos de esta lista con ingresos por descarga publicados en la misma fuente, este es el más alto (19,76 $ en toda su vida), y en la simulación también sale el primero. Solo se compara el orden, no la cantidad.", fuente: APPMAGIC },
    falta: "El 5 estrellas puede no ser el personaje destacado: conseguir uno concreto puede llegar a costar 475,20 $, según GamesRadar. En esta demo el tope son 180 €.",
  },
  {
    id: "fgo", nombre: "Fate/Grand Order", icono: "🔮", resumen: "Personajes al azar",
    genero: "rpg",
    palancas: { gachaP: 0.008, gachaPity: 330, gachaCoste: 1.5, gachaCada: 14, adsTope: 0 },
    sin: ["pase", "anuncios"],
    datos: [
      { k: "gachaP", texto: "Entre 0,7 % y 0,8 % para el personaje destacado, según un análisis no oficial.", fuente: { titulo: "shattered.io (2026)", url: "https://shattered.io/fate-grand-order-pity-odds-2026/" } },
      { k: "gachaPity", texto: "El destacado sale seguro en la tirada 330.", fuente: { titulo: "Web oficial de Fate/Grand Order", url: "https://webview.fate-go.us/iframe/2026/0319_new_mst_pu/" } },
      { k: "gachaCoste", texto: "3 cristales por tirada; 167 cristales cuestan 79,99 $: 1,44 $ (redondeado a 1,50 €).", fuente: { titulo: "shattered.io (2026)", url: "https://shattered.io/fate-grand-order-pity-odds-2026/" } },
      { k: "gachaCada", texto: "No hay una frecuencia fija publicada.", supuesto: true },
    ],
    encaje: { nivel: "parte", texto: "Conseguir el premio cuesta de media 174 € en la simulación, y un análisis no oficial calcula entre 167 y 185 $. Eso confirma la cuenta, no los ingresos, que no se han podido comparar.", fuente: { titulo: "shattered.io (2026)", url: "https://shattered.io/fate-grand-order-pity-odds-2026/" } },
    falta: "Si el juego tiene pase o anuncios no se ha comprobado, así que la demo no los incluye. Tampoco cuenta las tiradas que se consiguen jugando.",
  },
  {
    id: "pokemon-pocket", nombre: "Pokémon TCG Pocket", icono: "🃏", resumen: "Sobres de cartas y pase mensual",
    genero: "mesa",
    palancas: { gachaP: 0.0165, gachaPity: 100, gachaCoste: 1.25, gachaCada: 30, pasePrecio: 10, paseDias: 30, adsTope: 0 },
    sin: ["anuncios"],
    datos: [
      { k: "gachaP", supuesto: true, texto: "Aproximación para una carta ex concreta. La guía enlazada estima un 1,66 % por sobre, pero su propia tabla no lo deja claro.", fuente: { titulo: "TopUpList (2026)", url: "https://topuplist.com/de/blogs/detail/everyday-wonders-pull-rates-pack-points-guide" } },
      { k: "gachaPity", texto: "Con 100 sobres juntas los 500 puntos para elegir una carta ex.", fuente: { titulo: "Pokémon Zone", url: "https://pokemon-zone.com/articles/tcg-pocket-in-game-economy" } },
      { k: "gachaCoste", texto: "6 lingotes por sobre, a unos 0,20 $ cada uno: 1,20 $ (redondeado a 1,25 €).", fuente: { titulo: "Game8", url: "https://game8.co/games/Pokemon-TCG-Pocket/archives/481400" } },
      { k: "gachaCada", texto: "Una colección nueva al mes, como aproximación.", supuesto: true },
      { k: "pasePrecio", texto: "9,99 € al mes por el pase prémium.", fuente: { titulo: "Bulbapedia", url: "https://bulbapedia.bulbagarden.net/wiki/TCG_Pocket" } },
      { k: "paseDias", texto: "Se renueva cada 30 días.", fuente: { titulo: "The Game Haus (2026)", url: "https://thegamehaus.com/gamingg/how-pokemon-tcg-pockets-premium-currency-and-pass-system-work/2026/11/13/" } },
    ],
    encaje: { nivel: "sin-datos", texto: "No se ha encontrado una cifra pública comparable, así que no se sabe si el resultado se acerca a la realidad." },
    falta: "Los sobres gratis cada 12 horas y las cartas más raras, que piden hasta 2.500 puntos (500 sobres).",
  },
  {
    id: "lol", nombre: "League of Legends", icono: "🏰", resumen: "Aspectos, pase largo y premios al azar",
    genero: null,
    palancas: { gachaP: 0.005, gachaPity: 80, gachaCoste: 3, gachaCada: 41, pasePrecio: 13, paseDias: 68, adsTope: 0 },
    sin: ["anuncios"],
    datos: [
      { k: "gachaP", texto: "0,5 % de que toque el aspecto exaltado.", fuente: { titulo: "Riot Games", url: "https://support.riotgames.com/en-us/league-of-legends/store/the-sanctum" } },
      { k: "gachaPity", texto: "Sale seguro en la tirada 80.", fuente: { titulo: "Riot Games", url: "https://support.riotgames.com/en-us/league-of-legends/store/the-sanctum" } },
      { k: "gachaCoste", texto: "400 RP por tirada, unos 2,96 € con el paquete de 13.500 RP (redondeado a 3 €).", fuente: { titulo: "Precios de RP", url: "https://blog.loltheory.gg/riot-points-prices/" } },
      { k: "gachaCada", texto: "8 fechas de lanzamiento entre enero y noviembre de 2026, contando repeticiones y otros tipos de aspecto: una cada 41 días de media.", fuente: { titulo: "Wiki de League of Legends", url: "https://wiki.leagueoflegends.com/en-us/Sanctum?oldid=4089771" } },
      { k: "pasePrecio", texto: "1.650 RP. Son unos 13 € si 1.380 RP cuestan 10,99 €.", fuente: { titulo: "Riot Games", url: "https://support.riotgames.com/en-us/league-of-legends/events/league-of-legends-season-3-act-i" } },
      { k: "paseDias", texto: "Del 29 de julio al 5 de octubre de 2026: 68 días.", fuente: { titulo: "Riot Games", url: "https://support.riotgames.com/en-us/league-of-legends/events/league-of-legends-season-3-act-i" } },
    ],
    encaje: { nivel: "sin-datos", texto: "No se ha encontrado una cifra pública comparable. Además es un juego de PC, y el ritmo al que se van los jugadores está calculado con juegos de móvil." },
    falta: "La diferencia entre jugar en PC y en móvil, y los precios de su tienda.",
  },
  {
    id: "fortnite", nombre: "Fortnite", icono: "🏗️", resumen: "Tienda de aspectos y pase de batalla",
    genero: "disparos",
    palancas: { pasePrecio: 9, paseDias: 88, adsTope: 0 },
    sin: ["gacha", "anuncios"],
    datos: [
      { k: "pasePrecio", texto: "800 paVos, que cuestan 8,99 $ desde marzo de 2026.", fuente: { titulo: "Dot Esports", url: "https://dotesports.com/fortnite/news/fortnite-raises-v-bucks-prices-lowers-battle-pass-cost" } },
      { k: "paseDias", texto: "110, 78 y 75 días en las tres últimas temporadas completas: 88 de media.", fuente: { titulo: "Pro Game Guides", url: "https://progameguides.com/fortnite/start-and-end-dates-for-all-fortnite-seasons/" } },
    ],
    encaje: { nivel: "parte", texto: "En la simulación la tienda da más dinero que el pase, y Esports.gg también señala la tienda como la mayor fuente de ingresos. La cantidad total no se ha podido comparar.", fuente: { titulo: "Esports.gg", url: "https://esports.gg/guides/fortnite/how-does-fortnite-make-money/" } },
    falta: "La suscripción mensual, las colaboraciones y los 800 paVos que devuelve el pase al completarlo. Tampoco es un juego solo de móvil.",
  },
  {
    id: "brawl-stars", nombre: "Brawl Stars", icono: "🌵", resumen: "Pase mensual y tienda",
    genero: "accion",
    palancas: { pasePrecio: 9, paseDias: 29, adsTope: 0 },
    sin: ["gacha", "anuncios"],
    datos: [
      { k: "pasePrecio", texto: "8,99 $ el pase normal (12,99 $ la versión Plus).", fuente: { titulo: "Sportsdunia (marzo de 2026)", url: "https://www.sportsdunia.com/gaming/brawl-stars-sands-of-time-brawl-pass-march-2026" } },
      { k: "paseDias", texto: "Del 4 de marzo al 2 de abril de 2026: 29 días.", fuente: { titulo: "Sportsdunia (marzo de 2026)", url: "https://www.sportsdunia.com/gaming/brawl-stars-sands-of-time-brawl-pass-march-2026" } },
      { k: "anuncios", texto: "En 2018 anunció que quitaba los anuncios. No se ha comprobado si han vuelto.", fuente: { titulo: "Pocket Gamer", url: "https://www.pocketgamer.com/brawl-stars/brawl-stars-is-set-to-remove-ads-indefinitely" } },
    ],
    encaje: { nivel: "parte", texto: "Es el más bajo de los cuatro juegos de esta lista con ingresos por descarga publicados en la misma fuente (4,15 $), y también en la simulación. Pero depende del género: si se cuenta como juego de disparos en vez de acción, la simulación lo pone por encima de Candy Crush.", fuente: APPMAGIC },
    falta: "Los premios al azar que pueda dar el juego y la versión Plus del pase.",
  },
  {
    id: "clash-royale", nombre: "Clash Royale", icono: "👑", resumen: "Pase de temporada y tienda",
    genero: "estrategia",
    palancas: { pasePrecio: 12, paseDias: 28, adsTope: 0 },
    sin: ["gacha", "anuncios"],
    datos: [
      { k: "pasePrecio", texto: "11,99 $, el último precio oficial encontrado (2023). Puede haber cambiado.", fuente: { titulo: "Supercell", url: "https://supercell.com/en/games/clashroyale/blog/news/pass-royale-price-changes-2/" } },
      { k: "paseDias", texto: "4 semanas la temporada de diciembre de 2026; la anterior duró 5.", fuente: { titulo: "Timesaver (2026)", url: "https://timesaver.gg/blog/is-pass-royale-worth-it-october-2026-shocktober" } },
      { k: "anuncios", texto: "No está comprobado si el juego tiene anuncios.", supuesto: true },
    ],
    encaje: { nivel: "sin-datos", texto: "No se ha encontrado una cifra pública comparable, así que no se sabe si el resultado se acerca a la realidad." },
    falta: "Los cofres de la suerte: no se han encontrado sus probabilidades.",
  },
  {
    id: "candy-crush", nombre: "Candy Crush Saga", icono: "🍬", resumen: "Tienda y algún anuncio",
    genero: "match",
    palancas: { adsTope: 1 },
    sin: ["gacha", "pase"],
    datos: [
      { k: "adsTope", supuesto: true, texto: `Los vídeos con premio solo les salen a algunos jugadores. ${ADS_SUPUESTO}`, fuente: { titulo: "Comunidad de King", url: "https://community.king.com/en/candy-crush-saga/discussion/589491/request-to-restore-rewarded-video-ads-on-my-candy-crush-saga-account" } },
      { k: "pase", texto: "Según un mensaje sin fecha de su comunidad, el pase va de martes a domingo. El simulador no baja de 14 días.", fuente: { titulo: "Comunidad de King", url: "https://community.king.com/en/candy-crush-saga/discussion/482495/about-season-pass" } },
    ],
    encaje: { nivel: "parte", texto: "Queda por debajo de Royal Match y por encima de Brawl Stars, igual que en los ingresos por descarga publicados (5,65 $, frente a 9,80 $ y 4,15 $). Pero si Brawl Stars se cuenta como juego de disparos en vez de acción, el orden entre los dos se invierte.", fuente: APPMAGIC },
    falta: "El pase y cuánto gasta cada comprador, que no se conoce.",
  },
  {
    id: "royal-match", nombre: "Royal Match", icono: "🤴", resumen: "Puzles sin anuncios, con pase mensual",
    genero: "match",
    palancas: { pasePrecio: 10, paseDias: 30, adsTope: 0 },
    sin: ["gacha", "anuncios"],
    datos: [
      { k: "pasePrecio", texto: "9,99 $.", fuente: { titulo: "App Store", url: "https://apps.apple.com/us/app/royal-match/id1482155847" } },
      { k: "paseDias", texto: "Dura un mes.", fuente: { titulo: "Dream Games", url: "https://dreamgames.helpshift.com/hc/az/3-royal-match/faq/112-royal-pass" } },
      { k: "anuncios", texto: "Sin anuncios, según un artículo de 2024.", fuente: { titulo: "Esports.net", url: "https://www.esports.net/news/mobile-games/how-does-royal-match-make-money/" } },
    ],
    encaje: { nivel: "si", texto: "De los cuatro juegos de esta lista con ingresos por descarga publicados en la misma fuente, es el segundo (9,80 $), y en la simulación también. Solo se compara el orden, no la cantidad.", fuente: APPMAGIC },
    falta: "Cuánto gasta cada comprador, que no se conoce, y pagar por movimientos extra dentro de un nivel.",
  },
  {
    id: "subway-surfers", nombre: "Subway Surfers", icono: "🛹", resumen: "Anuncios y tienda",
    genero: "accion",
    palancas: { adsTope: 6, adsForzados: 6.5, adsEcpm: 4.5 },
    sin: ["gacha", "pase"],
    datos: [
      { k: "adsTope", supuesto: true, texto: `Ofrece vídeos a cambio de premios. ${ADS_SUPUESTO}`, fuente: { titulo: "FoxData", url: "https://foxdata.com/en/blogs/subway-surfers-ingenious-monetization-strategies/" } },
      { k: "adsForzados", supuesto: true, texto: "<a href='https://foxdata.com/en/blogs/subway-surfers-ingenious-monetization-strategies/' target='_blank' rel='noopener'>FoxData</a> dice que el juego tiene anuncios que salen solos, pero no cuántos. El cálculo es nuestro: unos 23 minutos de juego al día, como el 25 % de los juegos con más tiempo de uso (<a href='https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game' target='_blank' rel='noopener'>GameAnalytics</a>), y un anuncio cada 3,5 minutos, el punto medio del intervalo de 2 a 5 que da la fuente enlazada para juegos sin niveles.", fuente: { titulo: "GameBiz Consulting en PocketGamer.biz (2025)", url: "https://www.pocketgamer.biz/the-key-to-success-how-top-100-downloaded-games-implement-interstitial-ads-and-related-in-app-purchases" } },
      { k: "adsForzados", texto: "En el juego, cualquier compra quita los anuncios. En la demo se quitan los que salen solos.", fuente: { titulo: "GameBiz Consulting en PocketGamer.biz (2025)", url: "https://www.pocketgamer.biz/the-key-to-success-how-top-100-downloaded-games-implement-interstitial-ads-and-related-in-app-purchases" } },
      { k: "adsEcpm", supuesto: true, texto: "No es la cifra de este juego. Es la media de los juegos casuales fuera de China (3,02 $ en Android y 9,72 $ en iOS), según el reparto de jugadores de Subway Surfers que publica <a href='https://www.businessofapps.com/?p=86369' target='_blank' rel='noopener'>Business of Apps</a>: 75 % en Android y 22 % en iOS.", fuente: { titulo: "TopOn (primer semestre de 2025)", url: "https://mores.toponad.com/reports/TopOn%20Global%20Mobile%20Games%20Monetization%20Report%20_%202025%20H1.pdf" } },
      { k: "pase", texto: "La ficha de la App Store consultada no muestra ningún pase de pago.", fuente: { titulo: "App Store", url: "https://apps.apple.com/in/app/id512939461" } },
    ],
    encaje: { nivel: "parte", texto: "Según Levvvel, el juego se financia sobre todo con anuncios. En la simulación los anuncios y la tienda quedan casi empatados: los anuncios dan un 49 % del dinero, y entre un 45 y un 54 % según se suponga un anuncio cada 5 o cada 2 minutos.", fuente: { titulo: "Levvvel", url: "https://levvvel.com/statistics/subway-surfers/" } },
    falta: "Las cajas sorpresa y cuánto compra su público, que no se conoce. Tampoco se sabe cuánta gente deja el juego por los anuncios: aquí es un supuesto.",
  },
];

export const juegoPorId = (id: string | null) => JUEGOS.find((j) => j.id === id) ?? null;

/** Palancas completas de un juego (o las del juego de ejemplo si no hay ninguno). */
export const palancasJuego = (j: Juego | null): Palancas => ({ ...PALANCAS_DEFECTO, ...j?.palancas });

/** Público de un juego: proporción de pagadores de su género y formas de pago que tiene. */
export const segmentosJuego = (j: Juego | null): ParametrosSegmentos => segmentosSin(j?.sin ?? [], cuotaDe(j?.genero ?? null));

export const ENCAJE: Record<Encaje, { icono: string; clase: string; titulo: string }> = {
  si: { icono: "✓", clase: "verde", titulo: "Coincide en lo que se puede comparar" },
  parte: { icono: "≈", clase: "ambar", titulo: "Coincide solo en parte" },
  no: { icono: "✕", clase: "rojo", titulo: "No coincide: aquí el simulador falla" },
  "sin-datos": { icono: "?", clase: "gris", titulo: "No hay datos para comprobarlo" },
};
