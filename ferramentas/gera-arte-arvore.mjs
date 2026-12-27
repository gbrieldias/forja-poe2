// Monta dados/arte-arvore.json: onde está, no repositório do Path of Building, cada imagem da árvore de passivas. Só endereços e conferência, nenhuma imagem.
// uso: node ferramentas/gera-arte-arvore.mjs <clone do PathOfBuilding-PoE2 na mesma versão de dados/pob>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const clone = process.argv[2], pasta = 'src/TreeData/1_0/', ler = (f) => readFileSync(path.join(clone, pasta, f));
if (!clone) throw new Error('Diga onde está o clone do PathOfBuilding-PoE2.');
if (!ler('tree.json').equals(readFileSync('dados/pob/' + pasta + 'tree.json'))) throw new Error('O clone não é da mesma versão de dados/pob.');
const arv = JSON.parse(ler('tree.json')), onde = new Map();
for (const [arq, m] of Object.entries(arv.ddsCoords)) if (!/^(skills-disabled|legion|oils)/.test(arq)) for (const [nome, i] of Object.entries(m)) if (!onde.has(nome.toLowerCase())) onde.set(nome.toLowerCase(), [arq, i]);
const usados = new Set();
/** Peça: [arquivo, camada] ou [arquivo, camada, x, y, largura, altura], já no tamanho da redução `mip` */
const peca = (nome, mip) => { const [arq, i] = onde.get(nome.toLowerCase()); usados.add(arq); return Array.isArray(i) ? [arq, i[4], ...i.slice(0, 4).map((x) => x / 2 ** mip)] : [arq, i]; };
const folhas = {};
/** `mip`: quantas vezes a imagem já vem reduzida à metade. Devolve onde cada nome ficou na folha. */
const folha = (nome, nomes, lado, mip = 0) => { folhas[nome] = { lado, mip, pecas: nomes.map((n) => peca(n, mip)) }; return Object.fromEntries(nomes.map((n, i) => [n.toLowerCase(), i])); };

const nos = Object.values(arv.nodes).filter((n) => !n.isQuestReward), sorte = (l) => [...new Set(l)].sort((a, b) => (a < b ? -1 : 1));
const usa = sorte(nos.filter((n) => !(n.isOnlyImage || n.isJewelSocket || n.containJewelSocket || n.classesStart || n.isAscendancyStart) && onde.has(n.icon.toLowerCase())).map((n) => n.icon)), pequeno = (i) => onde.get(i.toLowerCase())[0].includes('_64_64_');
const p = folha('icones-64', usa.filter(pequeno), 64), g = folha('icones-128', usa.filter((i) => !pequeno(i)), 128), d = folha('desenhos', sorte(nos.map((n) => n.activeEffectImage).filter(Boolean)), 256, 1);
// na ordem que a tela espera: solta, dá para pegar, pega
const tres = ['Unallocated', 'CanAllocate', 'Allocated'], moldura = (n, l) => l.map((x) => n + x);
folha('molduras', [...moldura('PSSkillFrame', ['', 'Highlighted', 'Active']), ...['NotableFrame', 'KeystoneFrame', 'JewelFrame'].flatMap((n) => moldura(n, tres)), 'AscendancyMiddle'], 160);
// todas as ascendências usam a mesma moldura, menos a Abyssal Lich
for (const [f, a] of [['molduras-asc', 'Deadeye'], ['molduras-abissal', 'Abyssal Lich']]) folha(f, ['Small', 'Large'].flatMap((t) => moldura(`${a}Frame${t}`, ['Normal', 'CanAllocate', 'Allocated'])), 160);
const joias = folha('joias', Object.keys(arv.ddsCoords['jewel-sockets_160_164_BC7.dds.zst']), 128);
folha('anel', ['BGTree'], 1600, 1); folha('anel-aceso', ['BGTreeActive'], 1600, 1);
const asc = {};
for (const c of arv.classes) for (const [x, nome] of [[c, c.name], ...c.ascendancies.map((a) => [a, a.name])]) {
  folha('classe-' + nome.replaceAll(' ', '-'), [x.background.image], 1500);
  if (x !== c) asc[x.id] = [+x.background.x.toFixed(1), +x.background.y.toFixed(1), nome];
}
const ponto = (n) => { const q = arv.groups[n.group - 1], k = arv.constants, r = k.orbitRadii[n.orbit], a = n.orbit ? k.orbitAnglesByOrbit[n.orbit][n.orbitIndex] : 0; return [+(q.x + Math.sin(a) * r).toFixed(1), +(q.y - Math.cos(a) * r).toFixed(1)]; };
const icone = {}, efeito = {}, trava = {}, fundo = [];
for (const n of nos) {
  const i = n.icon.toLowerCase(), e = n.activeEffectImage && d[n.activeEffectImage.toLowerCase()];
  if (n.unlockConstraint) trava[n.skill] = n.unlockConstraint.nodes ?? [];
  if (n.isOnlyImage) { if (e != null) fundo.push([...ponto(n), e, n.skill]); continue; }
  if (!n.isJewelSocket) { if (i in p) icone[n.skill] = p[i]; else if (i in g) icone[n.skill] = 1000 + g[i]; }
  if (e != null) efeito[n.skill] = e;
}
const arquivos = Object.fromEntries([...usados].sort().map((f) => { const b = ler(f); return [f, [b.length, createHash('sha256').update(b).digest('hex')]]; }));
writeFileSync('dados/arte-arvore.json', JSON.stringify({ versao: execFileSync('git', ['-C', clone, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), pasta, arquivos, folhas, icone, efeito, fundo, trava, asc, joias }));
console.log(Object.keys(folhas).length, 'folhas,', Object.keys(icone).length, 'ícones,', (Object.values(arquivos).reduce((a, x) => a + x[0], 0) / 1e6).toFixed(1), 'MB em', Object.keys(arquivos).length, 'arquivos');
