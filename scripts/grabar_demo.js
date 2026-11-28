// Graba un vídeo de demostración con subtítulos explicativos en cada paso.
const { chromium } = require('playwright');
// Uso: cd web && npm run build && npx vite preview --port 4173, y en otra terminal: node scripts/grabar_demo.js
const SD = require('path').join(__dirname, '..', 'demo-video') + '/';
const W = 1280, H = 720;

const CSS = `
#demo-cap{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:9999;
  width:min(980px,calc(100% - 64px));background:rgba(12,18,24,.94);color:#fff;border-radius:14px;
  padding:18px 26px 20px;font:500 22px/1.35 Inter,system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.35);
  display:grid;grid-template-columns:auto 1fr;gap:4px 18px;align-items:start;transition:opacity .35s}
#demo-cap .n{grid-row:span 2;font:700 15px/1 'IBM Plex Mono',monospace;background:#2bb39f;color:#08221e;
  border-radius:999px;padding:8px 11px;margin-top:3px}
#demo-cap .t{font:700 24px/1.25 'Bricolage Grotesque',Inter,sans-serif}
#demo-cap .s{color:#c3ced8;font-size:18px}
#demo-cap.oculto{opacity:0}
body{user-select:none}
.demo-foco{outline:4px solid #f5a524!important;outline-offset:6px;border-radius:12px;transition:outline-color .3s}
#demo-cursor{position:fixed;z-index:10000;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;
  background:rgba(245,165,36,.55);border:2px solid #f5a524;pointer-events:none;transition:transform .12s}
#demo-cursor.click{transform:scale(.6)}
#demo-portada{position:fixed;inset:0;z-index:10001;background:#0f151b;color:#fff;display:grid;place-content:center;
  text-align:center;gap:14px;padding:40px;transition:opacity .6s}
#demo-portada h1{font:700 56px/1.05 'Bricolage Grotesque',sans-serif;margin:0}
#demo-portada p{font:400 24px/1.4 Inter,sans-serif;color:#c3ced8;margin:0;max-width:820px}
#demo-portada .e{font:600 14px/1 'IBM Plex Mono',monospace;letter-spacing:.12em;color:#2bb39f;text-transform:uppercase}
`;

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, colorScheme: 'light',
    recordVideo: { dir: SD, size: { width: W, height: H } } });
  const p = await ctx.newPage();
  await p.goto('http://localhost:4173/');
  await p.addStyleTag({ content: CSS });
  await p.evaluate(() => {
    const c = document.createElement('div'); c.id = 'demo-cursor'; document.body.append(c);
    addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; });
    addEventListener('mousedown', () => c.classList.add('click'));
    addEventListener('mouseup', () => c.classList.remove('click'));
    const cap = document.createElement('div'); cap.id = 'demo-cap'; cap.className = 'oculto'; document.body.append(cap);
  });
  const espera = ms => p.waitForTimeout(ms);
  const portada = async (eyebrow, titulo, sub, ms) => {
    await p.evaluate(([e, t, s]) => {
      const d = document.createElement('div'); d.id = 'demo-portada';
      d.innerHTML = `<span class="e">${e}</span><h1>${t}</h1><p>${s}</p>`; document.body.append(d);
    }, [eyebrow, titulo, sub]);
    await espera(ms);
    await p.evaluate(() => { const d = document.getElementById('demo-portada'); d.style.opacity = 0; setTimeout(() => d.remove(), 600); });
    await espera(700);
  };
  const rotulo = async (n, t, s) => {
    await p.evaluate(([n, t, s]) => {
      const c = document.getElementById('demo-cap'); c.classList.add('oculto');
      setTimeout(() => { c.innerHTML = `<span class="n">${n}</span><span class="t">${t}</span><span class="s">${s}</span>`; c.classList.remove('oculto'); }, 200);
    }, [n, t, s]);
    await espera(450);
  };
  const foco = async sel => p.evaluate(sel => {
    document.querySelectorAll('.demo-foco').forEach(e => e.classList.remove('demo-foco'));
    if (sel) document.querySelector(sel)?.classList.add('demo-foco');
  }, sel);
  const ir = async (sel, bloque = 'start', offset = 70) => {
    await p.evaluate(([sel, bloque, offset]) => {
      const el = document.querySelector(sel); const r = el.getBoundingClientRect();
      const y = bloque === 'start' ? scrollY + r.top - offset : scrollY + r.top - (innerHeight - 170 - r.height) / 2;
      scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }, [sel, bloque, offset]);
    await espera(1100);
  };
  const raton = async (sel, click = true) => {
    const bb = await p.locator(sel).first().boundingBox();
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 25 });
    await espera(250);
    if (click) { await p.mouse.down(); await espera(120); await p.mouse.up(); }
  };
  const arrastrar = async (k, valor) => {
    const inp = p.locator('#in-' + k);
    const [min, max, actual] = await inp.evaluate(e => [+e.min, +e.max, +e.value]);
    const bb = await inp.boundingBox();
    const x = v => bb.x + 8 + (bb.width - 16) * (v - min) / (max - min);
    const y = bb.y + bb.height / 2;
    await p.mouse.move(x(actual), y, { steps: 20 }); await espera(200);
    await p.mouse.down();
    await p.mouse.move(x(valor), y, { steps: 40 }); await espera(150);
    await p.mouse.up();
  };
  await p.mouse.move(W / 2, H / 2);
  await espera(1500);                       // primera simulación

  await portada('Proyecto de portfolio · Diseño de juegos y data science', 'Simulador de economía F2P',
    'Cambias una decisión de diseño de un juego gratuito y ves qué pasaría con 10.000 jugadores durante 3 meses.', 3800);

  // 1. La idea
  await foco('.guia');
  await rotulo('1/7', 'Se comparan dos versiones del mismo juego',
    'A es la versión de partida. B es la que quieres probar. Cada control es una decisión de diseño.');
  await espera(4200);

  // 2. Partimos de dos versiones iguales
  await foco('#palancas'); await ir('#palancas', 'start', 20);
  await rotulo('2/7', 'Empezamos con A y B iguales',
    'Pulsamos "Igualar B a A" y elegimos editar la versión B.');
  await espera(1200);
  await raton('#copiar'); await espera(1300);
  await raton('#ed-b'); await espera(1500);

  // 3. Un cambio: más anuncios
  await p.evaluate(() => {
    scrollTo({ top: 0, behavior: 'smooth' });
    const d = document.getElementById('row-adsTope').closest('details');
    document.querySelectorAll('#grupos details').forEach(x => x.open = x === d);
  });
  await espera(900);
  await p.evaluate(() => document.getElementById('row-adsTope').scrollIntoView({ block: 'center', behavior: 'smooth' }));
  await espera(900);
  await foco('#row-adsTope');
  await rotulo('3/7', 'Probamos un cambio: ofrecer más anuncios al día',
    'Pasamos de 3 a 6 anuncios con recompensa por jugador. La simulación se repite sola al soltar.');
  await espera(1800);
  await arrastrar('adsTope', 6);
  await espera(2600);

  // 4. Resultado
  await foco('#resumen'); await ir('#resumen', 'start', 24);
  const frase = await p.evaluate(() => document.querySelector('#resumen').innerText.split('\n')[0]);
  console.log('FRASE', frase);
  await rotulo('4/7', 'El resultado, resumido en una frase',
    'No compensa: el dinero por jugador apenas cambia y al mes quedan bastantes menos jugadores, porque los anuncios de más molestan.');
  await espera(4800);
  await foco('#kpis-dinero'); await ir('#kpis-dinero', 'start', 110);
  await rotulo('4/7', 'Cada cifra compara B con A',
    'Verde: B mejora. Rojo: B empeora. Gris: la diferencia es tan pequeña que podría ser casualidad.');
  await espera(5000);

  // 5. Retención
  await foco('#ch-ret'); await ir('#ch-ret', 'start', 120);
  await rotulo('5/7', 'Cuántos jugadores siguen jugando, día a día',
    'La línea roja (B) cae algo más rápido. Los círculos son datos reales de juegos móviles para comparar.');
  await espera(5000);

  // 6. Dinero y ética
  await foco('#ch-fuentes'); await ir('#ch-fuentes', 'start', 90);
  await rotulo('6/7', 'De dónde sale el dinero y quién lo paga',
    'Tienda, gacha, pase de batalla y anuncios. Muy pocos jugadores aportan casi todo el dinero.');
  await espera(4500);
  await foco('#etica'); await ir('#etica', 'start', 90);
  await rotulo('6/7', '¿Es una monetización agresiva?',
    'Avisa cuando el diseño presiona demasiado para pagar o ver anuncios.');
  await espera(4200);

  // 7. Glosario y compartir
  await foco(null); await ir('h1', 'start', 200);
  await rotulo('7/7', '¿Una palabra que no conoces?',
    'Las palabras subrayadas se explican al tocarlas. Al final hay un glosario completo.');
  await espera(900);
  await raton('button.term[data-g="f2p"]'); await espera(3800);
  await p.mouse.click(W - 40, 300); await espera(300);
  await ir('#palancas', 'start', 20); await foco('#compartir');
  await rotulo('7/7', 'Y se comparte con un enlace',
    '"Copiar enlace" guarda la comparación. Quien lo abra verá exactamente lo mismo.');
  await espera(800);
  await raton('#compartir'); await espera(3800);
  await foco(null);
  await p.evaluate(() => document.getElementById('demo-cap').classList.add('oculto'));

  await portada('Pruébalo tú', 'Mueve las palancas y compara',
    'Modelo calibrado con datos públicos del sector. Supuestos y fuentes en el repositorio.', 3500);
  await ctx.close();
  console.log(await p.video().path());
  await b.close();
})();
