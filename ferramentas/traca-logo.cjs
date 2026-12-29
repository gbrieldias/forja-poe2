// Traça o logo em vetor a partir da imagem original, uma peça por letra. Uso: npx electron ferramentas/traca-logo.cjs <imagem com fundo transparente>
const { app, BrowserWindow } = require('electron'), { readFileSync, writeFileSync } = require('node:fs'), path = require('node:path');
const raiz = path.join(__dirname, '..'), publico = path.join(raiz, 'renderer/public/arte'), arq = process.argv.at(-1);
const traca = (b64, tipo) => `(async () => {
  const i = new Image(); i.src = 'data:image/${tipo};base64,${b64}'; await i.decode();
  const c = document.createElement('canvas'), L = (c.width = i.width), A = (c.height = i.height), x = c.getContext('2d'); x.drawImage(i, 0, 0);
  const p = x.getImageData(0, 0, L, A).data, a = (u, v) => (u < 0 || v < 0 || u >= L || v >= A ? 0 : p[(v * L + u) * 4 + 3]), N = 128;
  // contorno no meio da transparência, com a posição entre os pontos
  const liga = new Map(), meio = (p1, p2, v1, v2) => p1 + (p2 - p1) * ((N - v1) / (v2 - v1));
  for (let v = -1; v < A; v++) for (let u = -1; u < L; u++) {
    const q = [a(u, v), a(u + 1, v), a(u + 1, v + 1), a(u, v + 1)], n = q.reduce((s, y, k) => s | (y >= N ? 1 << k : 0), 0); if (!n || n === 15) continue;
    const e = [() => ['h' + u + ',' + v, meio(u, u + 1, q[0], q[1]), v], () => ['v' + (u + 1) + ',' + v, u + 1, meio(v, v + 1, q[1], q[2])], () => ['h' + u + ',' + (v + 1), meio(u, u + 1, q[3], q[2]), v + 1], () => ['v' + u + ',' + v, u, meio(v, v + 1, q[0], q[3])]];
    for (const [de, para] of ({ 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 1], [2, 3]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] })[n]) { const s = e[de](), t = e[para](); liga.set(s[0], { p: [s[1] + 0.5, s[2] + 0.5], vai: t[0] }); }
  }
  const voltas = []; while (liga.size) { const [k0] = liga.keys(), l = []; for (let k = k0; liga.has(k); ) { const s = liga.get(k); liga.delete(k); l.push(s.p); k = s.vai; } if (l.length > 40) voltas.push(l); }
  const cor = [205, 250, 300, 350, 400, 440, 480].map((v) => { let m = [0, 0, 0], n = 0; for (let u = 0; u < L; u++) { const o = (v * L + u) * 4; if (p[o + 3] > 250 && (u < 1005 || u > 1092)) { m = m.map((y, k) => y + p[o + k]); n++; } } return [v, ...m.map((y) => Math.round(y / n))]; });
  return { L, A, voltas, cor };
})()`;
const reta = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return l ? Math.abs(x * (a[1] - p[1]) - y * (a[0] - p[0])) / l : Math.hypot(p[0] - a[0], p[1] - a[1]); };
const simples = (l, e) => { if (l.length < 3) return l; let m = 0, k = 0; for (let i = 1; i < l.length - 1; i++) { const d = reta(l[i], l[0], l.at(-1)); if (d > m) { m = d; k = i; } } return m > e ? [...simples(l.slice(0, k + 1), e).slice(0, -1), ...simples(l.slice(k), e)] : [l[0], l.at(-1)]; };
const caixa = (l) => { const x = l.map((p) => p[0]), y = l.map((p) => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, webPreferences: { offscreen: true } }); await w.loadURL('data:text/html,<canvas></canvas>');
  const { voltas, cor } = await w.webContents.executeJavaScript(traca(readFileSync(arq).toString('base64'), path.extname(arq).slice(1).replace('jpg', 'jpeg')));
  const l = voltas.map((v) => { const k = Math.floor(v.length / 2), s = [...simples(v.slice(0, k + 1), 0.4).slice(0, -1), ...simples([...v.slice(k), v[0]], 0.4).slice(0, -1)]; return { s, c: caixa(v) }; });
  // a gema é vermelha e fica no meio do O: vai à parte, com a luz dela
  const gema = l.find(({ c }) => c[2] - c[0] < 90 && c[0] > 990 && c[2] < 1110), resto = l.filter((x) => x !== gema);
  const de = (c) => { const m = (c[0] + c[2]) / 2; return m < 690 ? 'bigorna' : m < 920 ? 'f' : m < 1180 ? 'o' : m < 1400 ? 'r' : m < 1580 ? 'j' : 'a'; };
  const x0 = 140, y0 = 188, L = 1732, A = 310, n1 = (v) => String(Math.round(v * 10) / 10), risco = (s, f = (p) => [p[0] - x0, p[1] - y0], n = n1) => 'M' + s.map((p) => f(p).map(n).join(' ')).join('L') + 'Z';
  const pecas = {}; for (const { s, c } of resto) (pecas[de(c)] ??= []).push(risco(s));
  const g = gema.c, gx = (g[0] + g[2]) / 2 - x0, gy = (g[1] + g[3]) / 2 - y0, gl = (g[2] - g[0]) / 2, ga = (g[3] - g[1]) / 2, brilho = 'M' + [[gx, gy - ga], [gx + gl, gy], [gx, gy + ga], [gx - gl, gy]].map((p) => p.map(n1).join(' ')).join('L') + 'Z';
  const hex = (c) => '#' + c.map((y) => y.toString(16).padStart(2, '0')).join('');
  const ouro = cor.map(([, ...c]) => [hex(c)]).map(([h], i) => `<stop offset="${((cor[i][0] - y0) / A).toFixed(3)}" stop-color="${h}"/>`).join('');
  const defs = `<defs><linearGradient id="ouro" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${A}">${ouro}</linearGradient><radialGradient id="gema"><stop stop-color="#ff691a"/><stop offset=".35" stop-color="#ff2a14"/><stop offset="1" stop-color="#ee0a1c"/></radialGradient><radialGradient id="luz"><stop offset=".3" stop-color="#ff1a1a" stop-opacity=".4"/><stop offset="1" stop-color="#ff1a1a" stop-opacity="0"/></radialGradient></defs>`;
  const partes = Object.entries(pecas).map(([k, d]) => `<path class="p ${k}" fill="url(#ouro)" fill-rule="evenodd" d="${d.join('')}"/>`).join('') + `<circle class="p luz" cx="${n1(gx)}" cy="${n1(gy)}" r="68" fill="url(#luz)"/><path class="p gema" fill="url(#gema)" d="${brilho}"/>`;
  writeFileSync(path.join(publico, 'marca/logo.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${A}">${defs}${partes}</svg>\n`);
  // a bigorna sozinha, no quadro que os ícones usam
  const b = resto.filter(({ c }) => de(c) === 'bigorna'), t = caixa(b.flatMap((x) => x.s)), k = 47 / (t[2] - t[0]), oy = (32 - (t[3] - t[1]) * k) / 2;
  writeFileSync(path.join(publico, 'linha/bigorna.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 32"><path fill-rule="evenodd" d="${b.map(({ s }) => risco(simples(s, 0.8), (p) => [(p[0] - t[0]) * k + 0.5, (p[1] - t[1]) * k + oy], (v) => String(Math.round(v * 100) / 100))).join('')}"/></svg>\n`);
  console.log(Object.fromEntries(Object.entries(pecas).map(([q, d]) => [q, d.length])), 'gema', g.map(Math.round), 'pontos', l.reduce((s, x) => s + x.s.length, 0), cor.map((c) => c.join(',')).join(' | ')); app.quit();
});
