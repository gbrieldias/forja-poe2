// Gera dados/comercio.json: em que tipos (comum, runa, implícito...) o site oficial conhece cada atributo.
// Fonte: stats.ndjson em inglês do Exiled Exchange 2 (MIT, ver THIRD_PARTY_NOTICES.md). Uso: node ferramentas/gera-comercio.mjs <stats.ndjson>
import { readFileSync, writeFileSync } from 'node:fs';
const LETRA = { explicit: 'e', implicit: 'i', fractured: 'f', enchant: 'n', rune: 'r', desecrated: 'd', crafted: 'c', sanctum: 's' };
const tipos = {}, textos = {};
for (const l of readFileSync(process.argv[2], 'utf8').split('\n')) {
  if (!l.trim()) continue;
  const s = JSON.parse(l), por = {};
  for (const [t, ids] of Object.entries(s.trade?.ids ?? {})) for (const id of ids) {
    const m = /^(\w+)\.stat_(\d+)$/.exec(id);
    if (m && LETRA[t] && m[1] === t) por[m[2]] = (por[m[2]] ?? '') + LETRA[t];
  }
  for (const [h, x] of Object.entries(por)) {
    tipos[h] = [...new Set((tipos[h] ?? '') + x)].join('');
    // só o texto principal: "reduced" no lugar de "increased" troca o sinal do valor
    const k = s.ref.replace(/\+(?=#)/g, '').toLowerCase();
    if (!(textos[k] ??= []).includes(h)) textos[k].push(h);
  }
}
writeFileSync('dados/comercio.json', JSON.stringify({ tipos, textos }));
console.log(Object.keys(tipos).length, 'atributos,', Object.keys(textos).length, 'textos');
