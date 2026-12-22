# Simulador de economía free-to-play

Simulación por agentes de la economía de un juego F2P: ajustas las palancas de monetización (tienda, gacha con pity, pase de batalla, anuncios con recompensa) y ves cómo cambian la retención, la conversión y los ingresos de una cohorte de 10.000 jugadores durante 90 días, con rangos de Monte Carlo.

Estado: motor y modelo de referencia listos; aplicación web en `web/`, lista para publicar en Vercel.

## Estructura

| Ruta | Qué es |
| --- | --- |
| `modelo_minimo.ipynb` | Notebook de referencia: calibración, Monte Carlo, análisis de sensibilidad y contraste con fuentes. |
| `modelo.py` | El mismo modelo en Python (NumPy). Es la fuente de verdad del modelo. |
| `engine/` | Motor en TypeScript para la web, sin dependencias en tiempo de ejecución. |
| `scripts/exportar_referencia.py` | Genera los resultados de referencia que usan las pruebas de paridad. |
| `web/` | La aplicación web (Vite + TypeScript, sin framework). Usa el motor de `engine/` directamente. |
| `prototipo/` | Prototipo navegable de la pantalla principal: `plantilla.html` + motor incrustado con `npm run build` → `pantalla-principal.html` (un solo archivo, sin servidor). |

## El modelo en una frase

Cada jugador recibe al instalar un segmento latente (no pagador, minnow, dolphin, whale). Cada día abandona con una probabilidad que sale de una curva de retención de ley de potencia, R(t) = R1 · t^-b, calibrada con D1/D7/D30 públicos (GameAnalytics 2026), multiplicada por su segmento y por el efecto de las palancas. Si sigue activo, ve anuncios, compra en la tienda, compra el pase o tira en el gacha según su segmento. Los supuestos y sus fuentes están en el notebook.

## Aplicación web

```bash
cd web
npm install
npm run dev       # http://localhost:5173
npm test          # pruebas de la lógica de la interfaz
npm run build     # compila a web/dist
```

- La simulación corre en un *Web Worker* para que la página no se congele: mientras arrastras un control hace 15 repeticiones y al soltarlo, 50.
- Toda la comparación A vs B va en la URL (`?a.gachaPity=70&b.adsTope=4`), así que copiar el enlace basta para compartirla. Solo se guardan los valores distintos de los de por defecto.
- Glosario: los términos subrayados abren su definición; la lista completa está al final de la página (`web/src/glosario.ts`).

### Demos de juegos conocidos

`web/src/juegos.ts` simula juegos que cobran como 10 títulos conocidos (Genshin Impact, Fate/Grand Order, Pokémon TCG Pocket, League of Legends, Fortnite, Brawl Stars, Clash Royale, Candy Crush Saga, Royal Match y Subway Surfers). Se abren con `?juego=genshin`.

**Los resultados son simulados: no son datos ni ingresos de esos juegos.** Cada demo ajusta cuántos jugadores pagan según el género, con la proporción entre géneros de AppsFlyer (`web/src/publico.ts`). Lo que gasta cada comprador y la retención no cambian, porque no hay fuente por género. Asignar un género a cada juego es una decisión propia y puede cambiar el resultado. Cada valor lleva enlace a su fuente o la marca de supuesto, y cada demo dice si el resultado coincide con alguna cifra pública, si no coincide o si no hay con qué compararlo.

Los anuncios que salen solos (`adsForzados`) valen 0 en el juego de ejemplo. Se añadieron porque sin ellos la demo de Subway Surfers daba demasiado peso a la tienda. Los ve solo quien aún no ha comprado nada, y su efecto sobre el abandono es un supuesto.

El indicador de agresividad no se aplica a estas demos, porque es una fórmula propia sin calibrar.

Los nombres de los juegos son marcas de sus dueños, que no tienen relación con este proyecto.

`web/test/juegos.test.ts` comprueba que esos textos sigan siendo verdad si cambia el modelo.

### Publicar en Vercel

En Vercel, al importar el repositorio, pon **Root Directory = `web`** y deja activada la opción de incluir archivos de fuera de ese directorio (viene activada por defecto): la web importa el motor desde `../engine`. `web/vercel.json` fija el resto (Vite, `npm ci`, `npm run build`, salida `dist`). No hace falta ninguna variable de entorno.

## Motor TypeScript

```ts
import { calibrar, monteCarlo, resumir } from "@simulador-f2p/engine";

const { r1, b } = calibrar();                     // curva base a partir de D1/D7/D30
const res = resumir(monteCarlo({ r1, b, palancas: { gachaPity: 60, adsTope: 4 } }, 50));
res.arpu;          // { p10, p50, p90 }
res.retencion[29]; // D30
```

50 ejecuciones × 10.000 jugadores × 90 días tardan unos 160 ms en Node 22, suficiente para recalcular al mover un control.

```bash
cd engine
npm install
npm test          # pruebas de paridad con Python
npm run build && npm run bench
```

## Paridad con Python

El motor y `modelo.py` comparten un generador aleatorio basado en contador: cada número depende solo de (semilla, flujo, jugador, día). Con `simular(..., aleatorio="hash")` en Python y la misma semilla en TypeScript, los dos dan **los mismos resultados**: retención y conversión idénticas e ingresos iguales hasta el redondeo (tolerancia relativa 1e-9). Las pruebas cubren 8 escenarios × 3 semillas, la calibración y el generador.

Si cambias `modelo.py`, regenera la referencia y vuelve a pasar las pruebas:

```bash
python3 scripts/exportar_referencia.py
cd engine && npm test
```

El notebook usa el generador de NumPy (modo `"numpy"`, por defecto), así que sus cifras difieren de las del motor dentro del ruido de Monte Carlo, no por diferencias del modelo.
