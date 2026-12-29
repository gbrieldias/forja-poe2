// Desenha o ícone do programa em todos os tamanhos, a partir da bigorna do menu. Uso: npx electron ferramentas/gera-marca.cjs
const { app, BrowserWindow } = require('electron'), { readFileSync, writeFileSync } = require('node:fs'), path = require('node:path');
const raiz = path.join(__dirname, '..'), marca = path.join(raiz, 'renderer/public/arte/marca');
const traco = / d="([^"]+)"/.exec(readFileSync(path.join(raiz, 'renderer/public/arte/linha/bigorna.svg'), 'utf8'))[1];
// quanto menor, mais a bigorna ocupa e menos detalhe entra
const svg = (n) => { const l = n <= 24 ? 44 : n <= 48 ? 40 : 36, k = l / 48, x = (48 - l) / 2, y = (48 - 32 * k) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 48 48"><defs><linearGradient id="f" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="#353841"/><stop offset="1" stop-color="#121317"/></linearGradient><linearGradient id="o" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f8c868"/><stop offset=".5" stop-color="#dba74b"/><stop offset="1" stop-color="#a8701f"/></linearGradient></defs><rect x=".75" y=".75" width="46.5" height="46.5" rx="10" fill="url(#f)" stroke="#b9945a" stroke-opacity="${n <= 24 ? 0.5 : 0.75}" stroke-width="${n <= 24 ? 1.5 : 1}"/><path transform="translate(${x} ${y}) scale(${k})" fill="url(#o)" fill-rule="evenodd" d="${traco}"/></svg>`; };
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, webPreferences: { offscreen: true } }); await w.loadURL('data:text/html,<canvas></canvas>');
  const pngs = [];
  for (const n of [16, 24, 32, 48, 64, 128, 256]) {
    const b64 = await w.webContents.executeJavaScript(`(async()=>{const i=new Image();i.src='data:image/svg+xml;base64,${Buffer.from(svg(n)).toString('base64')}';await i.decode();const c=document.createElement('canvas');c.width=c.height=${n};c.getContext('2d').drawImage(i,0,0,${n},${n});return c.toDataURL('image/png').split(',')[1]})()`);
    const p = Buffer.from(b64, 'base64'); writeFileSync(path.join(marca, `forja-${n}.png`), p); pngs.push([n, p]);
  }
  const cab = Buffer.alloc(6 + 16 * pngs.length); cab.writeUInt16LE(1, 2); cab.writeUInt16LE(pngs.length, 4); let em = cab.length;
  pngs.forEach(([n, p], i) => { const o = 6 + 16 * i; cab[o] = cab[o + 1] = n & 255; cab.writeUInt16LE(1, o + 4); cab.writeUInt16LE(32, o + 6); cab.writeUInt32LE(p.length, o + 8); cab.writeUInt32LE(em, o + 12); em += p.length; });
  const ico = Buffer.concat([cab, ...pngs.map(([, p]) => p)]);
  for (const f of [path.join(marca, 'forja.ico'), path.join(__dirname, 'forja.ico')]) writeFileSync(f, ico);
  console.log('pronto', ico.length); app.quit();
});
