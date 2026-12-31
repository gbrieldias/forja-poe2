// Gera dados/comercio.json: em que tipos (comum, runa, implícito...) o site oficial conhece cada atributo.
// Fonte: stats.ndjson em inglês do Exiled Exchange 2 (MIT, ver THIRD_PARTY_NOTICES.md). Uso: node ferramentas/gera-comercio.mjs <stats.ndjson>
// Sem o arquivo, refaz só as formas sem número, com o que já está em dados/.
import { readFileSync, writeFileSync } from 'node:fs';
const LETRA = { explicit: 'e', implicit: 'i', fractured: 'f', enchant: 'n', rune: 'r', desecrated: 'd', crafted: 'c', sanctum: 's' };
const pronto = process.argv[2] ? { tipos: {}, textos: {}, habilidades: {} } : JSON.parse(readFileSync('dados/comercio.json', 'utf8'));
const { tipos, textos, habilidades = {} } = pronto, formas = {};
for (const l of process.argv[2] ? readFileSync(process.argv[2], 'utf8').split('\n') : []) {
  if (!l.trim()) continue;
  const s = JSON.parse(l), por = {};
  if (s.trade?.ids?.skill) habilidades[s.ref.toLowerCase()] = s.trade.ids.skill;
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
// a chance cheia o jogo escreve sem número ("inflict Bleeding"), e o site só conhece a frase com ele ("have #% chance to inflict Bleeding")
const molde = (t) => t.replace(/-?\d+(?:\.\d+)?/g, '#').replace(/\+(?=#)/g, '').toLowerCase(), mods = JSON.parse(readFileSync('dados/idiomas/en.json', 'utf8')).mods;
const cheias = new Map(mods.filter((m) => m.length === 2 && m[1].split('#').length === 2 && textos[molde(m[1])]?.length === 1).map((m) => [m[0], textos[molde(m[1])][0]]));
for (const [n, t, menos, valor] of mods) if (valor != null && !menos && !t.includes('#') && !textos[molde(t)] && cheias.has(n)) formas[molde(t)] = [cheias.get(n), valor];
// e o contrário: o site só conhece "are Corrupting", e o jogo escreve "inflict Corrupted Blood equal to 40% of Damage". O valor é o da linha
const secas = new Map(mods.filter((m) => m[3] != null && !m[2] && !m[1].includes('#') && textos[molde(m[1])]?.length === 1).map((m) => [m[0], textos[molde(m[1])][0]]));
for (const [n, t, menos, valor] of mods) if (valor == null && !menos && t.split('#').length === 2 && !textos[molde(t)] && secas.has(n)) formas[molde(t)] = [secas.get(n), null];
// o atributo que no site é uma opção ("Allocates Abasement"): cada opção tem o seu código, e a lista vem com o Path of Building
const opcoes = {};
for (const [, tipo, id, texto] of readFileSync('dados/pob/src/Data/TradeSiteStats.lua', 'utf8').matchAll(/\["id"\] = "(\w+)\.stat_(\d+\|\d+)",\s*\["text"\] = "((?:[^"\\]|\\.)*)"/g)) if (LETRA[tipo]) { const t = texto.replace(/\\n/g, ' ').replace(/\s+/g, ' '), x = (opcoes[t] ??= ['', id]); if (x[1] === id) x[0] += LETRA[tipo]; }
// arma e armadura têm um atributo próprio com o mesmo texto do geral ("(Local)" no site). Só com o texto não se sabe qual é, então vão os dois, e vale o que a peça tiver
const comuns = new Map([...readFileSync('dados/pob/src/Data/TradeSiteStats.lua', 'utf8').matchAll(/\["id"\] = "explicit\.stat_(\d+)",\s*\["text"\] = "((?:[^"\\]|\\.)*)"/g)].map(([, id, t]) => [t, id]));
for (const [t, id] of comuns) { const geral = t.replace(/ \(Local\)$/, ''); if (geral !== t && !textos[geral.replace(/\+(?=#)/g, '').toLowerCase()]) opcoes[geral] = ['e', id, ...(comuns.has(geral) ? [comuns.get(geral)] : [])]; }
writeFileSync('dados/comercio.json', JSON.stringify({ tipos, textos, formas, habilidades, opcoes }));
console.log(Object.keys(tipos).length, 'atributos,', Object.keys(textos).length, 'textos,', Object.keys(formas).length, 'outras formas,', Object.keys(habilidades).length, 'habilidades,', Object.keys(opcoes).length, 'opções');
