// Gera dados/moedas.json, da tela Currency: o código que a troca oficial usa para cada item, o grupo e o que ele faz. Com um terceiro arquivo, também os preços de partida.
// Uso: node ferramentas/gera-moedas.mjs <codigos.txt: código, nome, grupo> <textos.txt: nome, texto> [precos.txt: linhas V, G e I], tudo separado por tabulação.
// O efeito de runas, soul cores e idols sai do Path of Building (dados/pob/src/Data/ModRunes.lua).
import { readFileSync, writeFileSync } from 'node:fs';
const [codigos, textos, precos] = process.argv.slice(2), linhas = (f) => readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => l.split('\t'));
const ids = {}, efeitos = {};
// o que o jogo guarda sem nome ou marcado como DNT nunca chega a quem joga
for (const [id, nome, grupo] of linhas(codigos)) if (nome.trim() && !nome.startsWith('[DNT')) ids[id] = [nome, grupo];
const nomes = new Set(Object.values(ids).map((x) => x[0]));
for (const [nome, t] of linhas(textos)) if (nomes.has(nome)) efeitos[nome] = [['', t.split(' / ')]];
let nome = '', onde = '';
const runas = {};
for (const l of readFileSync('dados/pob/src/Data/ModRunes.lua', 'utf8').split(/\r?\n/)) {
  let m;
  if ((m = /^\t\["(.+)"\] = \{$/.exec(l))) nome = m[1];
  else if ((m = /^\t\t\["(.+)"\] = \{$/.exec(l))) onde = m[1];
  else if ((m = /^\t{4}"(.*)",$/.exec(l)) && nomes.has(nome)) ((runas[nome] ??= {})[onde] ??= []).push(...m[1].replace(/\\"/g, '"').split('\\n'));
}
for (const [n, r] of Object.entries(runas)) efeitos[n] = Object.keys(r).sort().map((k) => [k, r[k]]);
const hora = (s) => Date.parse(s.includes(' ') ? s.replace(' ', 'T') + 'Z' : s + 'T00:00Z');
let p = null, grupo = '', quando = 0;
if (precos) for (const [t, a, b, c, d] of linhas(precos)) {
  if (t === 'V') p = { liga: 'Conquerors of Wraeclast', quando: hora(a), exalted: +b, chaos: +c, itens: [] };
  else if (t === 'G') { grupo = a; quando = hora(b); }
  else if (t === 'I') p.itens.push({ nome: a, grupo, divine: +b, volume: +c || 0, semana: d ? +d : null, quando, oficial: false });
}
// como o site oficial chama as moedas num anúncio: não muda com a lista de códigos
const { siglas } = JSON.parse(readFileSync('dados/moedas.json', 'utf8'));
writeFileSync('dados/moedas.json', JSON.stringify({ ids, efeitos, precos: p, siglas }));
console.log(Object.keys(ids).length, 'códigos,', Object.keys(efeitos).length, 'textos,', p?.itens.length ?? 0, 'preços');
