// Gera dados/arvore.json, dados/pontos.json (como o registro do jogo chama cada passiva, bônus de missão e escolhas), dados/gemas.json e dados/gemas-texto.json (o que a dica da gema mostra) a partir do Path of Building que vem junto (dados/pob).
// Rodar depois de atualizar o Path of Building: node ferramentas/gera-dados.mjs
// A conta dos arcos segue o PassiveTree.lua do Path of Building e o tree-geometry.ts do Guia do Exilado (MIT, ver THIRD_PARTY_NOTICES.md).
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '..');
const pob = path.join(raiz, 'dados/pob/src');
const versao = readdirSync(path.join(pob, 'TreeData')).filter((v) => /^\d+_\d+$/.test(v)).sort((a, b) => Number(b.replace('_', '.')) - Number(a.replace('_', '.')))[0];
const t = JSON.parse(readFileSync(path.join(pob, 'TreeData', versao, 'tree.json'), 'utf8'));

async function traduz(nomes, linhas) {
  const p = spawn(path.join(raiz, 'ajudante/target/release/forja-ajudante.exe'), ['--motor', path.join(raiz, 'dados')], { stdio: ['pipe', 'pipe', 'inherit'] });
  p.stdin.write(JSON.stringify({ op: 'traduz', a: { nomes, linhas } }) + '\n');
  for await (const l of createInterface({ input: p.stdout })) {
    p.stdin.end();
    const r = JSON.parse(l);
    if (r.erro) throw new Error(r.erro);
    return r.ok;
  }
}

// ---------- gemas ----------
const cor = (s, d, i, tags) => {
  const m = Math.max(s, d, i);
  if (m > 0) return m === s ? 'forca' : m === d ? 'destreza' : 'inteligencia';
  return tags.includes('strength') ? 'forca' : tags.includes('dexterity') ? 'destreza' : tags.includes('intelligence') ? 'inteligencia' : '';
};
const gemas = {}, textos = {}, fala = {};
for (const f of readdirSync(path.join(pob, 'Data/Skills'))) for (const x of readFileSync(path.join(pob, 'Data/Skills', f), 'utf8').matchAll(/\nskills\["(\w+)"\] = \{([\s\S]*?)\n\}/g)) { const d = /\n\tdescription = "((?:[^"\\]|\\.)*)"/.exec(x[2])?.[1]; if (d) fala[x[1]] = d.replace(/\\n/g, ' ').replace(/\\(.)/g, '$1').replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1'); }
for (const bruto of readFileSync(path.join(pob, 'Data/Gems.lua'), 'utf8').replace(/\r/g, '').split(/\n\t\["/).slice(1)) {
  const s = (k) => (new RegExp(`\\n\\t\\t${k} = "((?:[^"\\\\]|\\\\.)*)"`).exec(bruto)?.[1] ?? '').replace(/\\(.)/g, '$1');
  const n = (k) => Number(new RegExp(`\\n\\t\\t${k} = (-?[\\d.]+)`).exec(bruto)?.[1] ?? 0);
  const nome = s('name');
  if (!nome || gemas[nome]) continue;
  const tags = [...(/\n\t\ttags = \{([\s\S]*?)\n\t\t\}/.exec(bruto)?.[1] ?? '').matchAll(/(\w+) = true/g)].map((x) => x[1]);
  gemas[nome] = { id: s('gameId'), sup: tags.includes('support') || s('gemType') === 'Support', cor: cor(n('reqStr'), n('reqDex'), n('reqInt'), tags), familia: s('gemFamily'), grau: n('Tier') };
  textos[nome] = { marcas: s('tagString'), texto: fala[s('grantedEffectId')] ?? '', pede: [n('reqStr'), n('reqDex'), n('reqInt')], armas: s('weaponRequirements') };
}

// ---------- árvore ----------
const nos = Object.values(t.nodes).filter((n) => n && !n.isQuestReward && Number.isInteger(Number(n.skill)) && n.group != null && !n.isOnlyImage);
const nomesNos = nos.map((n) => n.name ?? '');
const estat = nos.map((n) => (n.stats ?? []).filter((x) => typeof x === 'string'));
const nomesGemas = Object.keys(gemas);
// bônus de missão e passivas com escolha: nenhum dos dois traz a resposta no registro do jogo
const bonus = Object.values(t.nodes).filter((n) => n.isQuestReward), escolhas = nos.filter((n) => n.isMultipleChoiceVariant && n.options?.length);
const linhasDe = (x) => (x.stats ?? []).flatMap((s) => s.split('\n')), extras = [...bonus, ...escolhas].flatMap((n) => [n, ...(n.options ?? [])]);
const tr = await traduz([...nomesNos, ...nomesGemas], [...estat.flat().flatMap((x) => x.split('\n')), ...extras.flatMap(linhasDe)]);
nomesGemas.forEach((n, i) => (gemas[n].pt = tr.nomes[nomesNos.length + i]));

const k = t.constants;
const A16 = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330];
const A40 = [0, 10, 20, 30, 40, 45, 50, 60, 70, 80, 90, 100, 110, 120, 130, 135, 140, 150, 160, 170, 180, 190, 200, 210, 220, 225, 230, 240, 250, 260, 270, 280, 290, 300, 310, 315, 320, 330, 340, 350];
const angulo = (n) => {
  const tab = k.orbitAnglesByOrbit?.[n.orbit];
  if (Number.isFinite(tab?.[n.orbitIndex])) return tab[n.orbitIndex];
  const q = k.skillsPerOrbit[n.orbit] ?? 0;
  return q === 16 ? (A16[n.orbitIndex] * Math.PI) / 180 : q === 40 ? (A40[n.orbitIndex] * Math.PI) / 180 : q ? ((2 * Math.PI) / q) * n.orbitIndex : 0;
};
const r1 = (v) => Math.round(v * 10) / 10;
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const pos = new Map(nos.map((n) => {
  const g = t.groups[n.group - 1], r = k.orbitRadii[n.orbit] ?? 0, a = angulo(n);
  return [Number(n.skill), { x: g.x + Math.sin(a) * r, y: g.y - Math.cos(a) * r, n }];
}));
const arco = (cx, cy, r, a, b) => {
  const i = Math.atan2(a.y - cy, a.x - cx);
  let d = (Math.atan2(b.y - cy, b.x - cx) - i) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d <= -Math.PI) d += 2 * Math.PI;
  return [r1(cx), r1(cy), r1(r), r4(i), r4(i + d), d < 0 ? 1 : 0];
};
const liga = (a, b, o) => {
  const R = k.orbitRadii;
  if (o !== 0 && R[Math.abs(o)]) {
    const r = R[Math.abs(o)], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (!d || d >= r * 2) return null;
    const p = Math.sqrt(r * r - (d * d) / 4) * (o > 0 ? 1 : -1);
    return arco(a.x + dx / 2 + p * (dy / d), a.y + dy / 2 - p * (dx / d), r, a, b);
  }
  if (o === 0 && a.n.group === b.n.group && a.n.orbit === b.n.orbit && a.n.orbit > 0) {
    const g = t.groups[a.n.group - 1];
    return arco(g.x, g.y, R[a.n.orbit] ?? 0, a, b);
  }
  return null;
};
const inicio = {};
let li = 0;
const saida = nos.map((n, i) => {
  const id = Number(n.skill), p = pos.get(id);
  for (const c of n.classesStart ?? []) inicio[c] = id;
  const tipo = n.classesStart ? 'inicio' : n.isAscendancyStart ? 'asc' : n.isKeystone ? 'chave' : n.isJewelSocket ? 'joia' : n.isNotable ? 'notavel' : n.isAttribute ? 'atributo' : 'comum';
  const linhas = estat[i].flatMap((x) => x.split('\n'));
  const pt = linhas.map(() => tr.linhas[li++]);
  return { i: id, x: r1(p.x), y: r1(p.y), t: tipo, n: n.name ?? '', p: tr.nomes[i], e: pt, f: linhas, ...(n.ascendancyName ? { a: n.ascendancyName } : {}) };
});
const visto = new Set(), ligs = [];
for (const [id, p] of pos) for (const c of p.n.connections ?? []) {
  const q = pos.get(Number(c.id)), ch = [id, Number(c.id)].sort((a, b) => a - b).join();
  if (!q || visto.has(ch) || p.n.classesStart || q.n.classesStart || (p.n.ascendancyName ?? '') !== (q.n.ascendancyName ?? '')) {
    // o começo de cada classe entra sem linha para as outras classes
    if (!q || visto.has(ch) || (!p.n.classesStart && !q.n.classesStart)) continue;
  }
  visto.add(ch);
  const a = liga(p, q, Number(c.orbit) || 0);
  ligs.push(a ? [id, Number(c.id), ...a] : [id, Number(c.id)]);
}
const classes = t.classes.map((c) => ({ id: c.integerId, nome: c.name, inicio: inicio[c.name] ?? null, asc: (c.ascendancies ?? []).map((a) => ({ id: a.id, nome: a.name, interno: a.internalId })) }));
writeFileSync(path.join(raiz, 'dados/arvore.json'), JSON.stringify({ versao, limites: [t.min_x, t.min_y, t.max_x, t.max_y].map(r1), inicios: inicio, classes, nos: saida, ligacoes: ligs }));
const pt = new Map(extras.flatMap(linhasDe).map((x, i) => [x, tr.linhas[estat.flat().flatMap((y) => y.split('\n')).length + i]]));
const opcao = (o) => ({ id: o.effectId, nome: o.name, e: linhasDe(o), p: linhasDe(o).map((x) => pt.get(x)) });
const ponto = (n) => ({ no: Number(n.skill), nome: n.name, e: linhasDe(n), p: linhasDe(n).map((x) => pt.get(x)), ...(n.options?.length ? { op: n.options.filter((o) => o.effectId).map(opcao) } : {}) });
writeFileSync(path.join(raiz, 'dados/pontos.json'), JSON.stringify({
  versao, ids: Object.fromEntries(nos.filter((n) => n.stringId).map((n) => [n.stringId, Number(n.skill)])), atributos: nos.filter((n) => n.isAttribute).map((n) => Number(n.skill)),
  bonus: bonus.map(ponto).sort((a, b) => a.nome.localeCompare(b.nome)), escolhas: escolhas.map(ponto),
}));
writeFileSync(path.join(raiz, 'dados/gemas.json'), JSON.stringify(gemas));
writeFileSync(path.join(raiz, 'dados/gemas-texto.json'), JSON.stringify(textos));
console.log(`árvore ${versao}: ${saida.length} passivas, ${ligs.length} ligações; ${nomesGemas.length} gemas`);
console.log(JSON.stringify(classes).slice(0, 700));
