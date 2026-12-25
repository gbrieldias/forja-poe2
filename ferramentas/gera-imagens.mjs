// Gera dados/imagens.json, o catálogo das imagens do jogo. Só endereços; nenhuma imagem é guardada aqui.
// Rodar depois de uma liga nova ou de atualizar o Path of Building: node ferramentas/gera-imagens.mjs
// As passivas e ascendências são conferidas uma a uma no site, mas só as que ainda não estavam no catálogo.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { arquivosDoIndice, FONTES, monta, problema, tamanhos } from '../main/src/imagens/catalogo.ts';
const raiz = path.resolve(import.meta.dirname, '..'), sai = path.join(raiz, 'dados/imagens.json'), cab = { 'user-agent': 'forja-poe2' };
const pega = async (u) => { const r = await fetch(u, { headers: cab, signal: AbortSignal.timeout(60_000) }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r; };
const velho = existsSync(sai) ? JSON.parse(readFileSync(sai, 'utf8')) : null;
const [pagina, indice, bases, unicos, gemas, asc] = await Promise.all([pega(FONTES.r).then((r) => r.text()), ...['index.json', 'base_items.min.json', 'uniques.min.json', 'skill_gems.min.json', 'ascendancies.min.json'].map((f) => pega(FONTES.r + f).then((r) => r.json()))]);
const arquivos = arquivosDoIndice(indice), noSite = new Set(arquivos.map((x) => x.replace(/\.webp$/, '').toLowerCase()));
const pob = path.join(raiz, 'dados/pob/src/TreeData'), v = readdirSync(pob).filter((x) => /^\d+_\d+$/.test(x)).sort((a, b) => Number(b.replace('_', '.')) - Number(a.replace('_', '.')))[0];
const nos = Object.values(JSON.parse(readFileSync(path.join(pob, v, 'tree.json'), 'utf8')).nodes);
const passivas = {}, classes = {};
for (const n of nos) if (n?.icon && Number.isInteger(Number(n.skill))) passivas[n.skill] = n.icon;
for (const x of Object.values(asc)) { const l = [...new Set(JSON.stringify(x).match(/Art\/2DArt\/BaseClassIllustrations\/[^"]+/g))], base = l.find((y) => /BaseIllustration/.test(y)), dela = l.filter((y) => y !== base).pop(), nome = x.name, c = base && /\/(\w+)BaseIllustration/.exec(base)[1]; if (nome && dela && !/DNT|UNUSED/.test(nome)) classes[nome.toLowerCase()] = dela; if (c) classes[c.toLowerCase()] = base; }
// de várias classes, o site só tem a ilustração com o nome em minúsculas
const baixas = Object.fromEntries(['warrior', 'mercenary', 'ranger', 'huntress', 'monk', 'witch', 'sorceress', 'druid', 'duelist', 'shadow', 'marauder', 'templar'].map((n) => [n, `art/2dart/baseclassillustrations/${n}baseillustration`]));
const limpo = (p) => p.replace(/\.(dds|png)$/i, ''), jaVi = new Set((velho?.a ?? []).filter((x) => x[0] === 'p').map((x) => x.slice(1)));
const falta = [...new Set([...Object.values(passivas), ...Object.values(classes), ...Object.values(baixas)].map(limpo))].filter((p) => !noSite.has(p.toLowerCase()) && !jaVi.has(p));
// Tablets e relíquias únicas não estão na lista de únicos do site. O par de nome e arquivo segue o unique-icons.json do Guia do Exilado (MIT).
const T = 'Art/2DItems/Currency/PrecursorTablets/PrecursorTablet', R = 'Art/2DItems/Relics/RelicUnique';
const aMais = { ...Object.fromEntries(Object.entries({ 'clear skies': 'DeliriumUnique1', 'cruel hegemony': 'OverseerUnique2', 'freedom of faith': 'RitualUnique1', 'season of the hunt': 'OverseerUnique1', 'the grand project': 'GenericUnique1', 'unforeseen consequences': 'AbyssUnique1', 'visions of paradise': 'GenericUnique3', 'wraeclast besieged': 'BreachUnique1' }).map(([n, f]) => [n, [T + f, 'TowerAugmentation']])),
  ...Object.fromEntries(Object.entries({ 'the burden of leadership': '3x1', 'the changing seasons': '2x1', 'the desperate alliance': '1x4', 'the last flame': '4x1', "the peacemaker's draught": '1x3' }).map(([n, f]) => [n, [R + f, 'Relic']])), "the master's reach": ['Art/2DItems/Armours/Gloves/Uniques/Darkreach', 'Gloves'] };
let i = 0; const nao = new Set();
await Promise.all(Array.from({ length: 8 }, async () => { while (i < falta.length) { const p = falta[i++]; const r = await fetch(`${FONTES.p}${p}.webp`, { method: 'HEAD', headers: cab, signal: AbortSignal.timeout(20_000) }).catch(() => null); if (!r?.ok || !/^image\//.test(r.headers.get('content-type') ?? '')) nao.add(p); } }));
const so = (m) => Object.fromEntries(Object.entries(m).filter(([, p]) => !nao.has(limpo(p))));
const c = monta({ versao: /PoE2 version ([\d.]+)/.exec(pagina)?.[1] ?? '', hoje: new Date().toISOString().slice(0, 10), arquivos, bases, unicos, gemas, aMais, passivas: so(passivas), classes: { ...so(baixas), ...so(classes) } });
const erro = problema(c, velho);
if (erro) { console.error('O catálogo novo', erro + '.', 'O antigo ficou como estava.'); process.exit(1); }
writeFileSync(sai, JSON.stringify(c));
console.log(`jogo ${c.versao}:`, tamanhos(c), `${c.a.length} arquivos; ${Object.keys(passivas).length - Object.keys(c.passivas).length} passivas sem imagem; sem imagem no site: ${nao.size}`);
