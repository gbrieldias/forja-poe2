// A Genesis Tree (Breach) para a tela: pontos, ligações e textos. Uso: node ferramentas/gera-genesis.mjs <clone de github.com/natedunn/exile.sh>
// Geometria e textos do exile.sh (código MIT; dados do jogo por RePoE). Nenhuma imagem entra: o catálogo ganha só o endereço dos ícones, como nas outras passivas.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const casa = process.argv[2], le = (p) => JSON.parse(readFileSync(p, 'utf8'));
const t = le(path.join(casa, 'public/genesis-trees/v1/tree.json')), cru = le(path.join(casa, 'shared/fixtures/genesis/BrequelTree.json')).passives;
const onde = new Map(t.nodes.map((n, i) => [n.id, i])), dono = {}, mil = Math.round;
const nos = t.nodes.map((n) => {
  const w = / Womb$/.test(n.name);
  dono[n.icon] ??= Number(n.id);
  // o identificador é o que o registro do jogo escreve; `g` é um ponto com o mesmo desenho, para buscar cada imagem uma vez só
  return { i: Number(n.id), id: cru[n.id].id, x: mil(n.x), y: mil(n.y), t: w ? 2 : n.notable ? 1 : 0, womb: n.womb, nome: n.name, e: n.stats.flatMap((s) => s.split('\n').join(' ')), op: n.options ?? [], g: dono[n.icon] };
});
// linha reta: só as pontas; curva: também o caminho
const fios = t.edges.map((e) => [onde.get(e.from), onde.get(e.to), ...(e.path.includes('A') ? [e.path] : [])]);
writeFileSync('dados/mapas/genesis.json', `{"fonte":${JSON.stringify(t.source.url)},"nos":[\n${nos.map((n) => JSON.stringify(n)).join(',\n')}\n],\n"fios":${JSON.stringify(fios)}}\n`);
const c = le('dados/imagens.json');
for (const n of t.nodes) if (!/ Womb$/.test(n.name)) { const p = 'p' + n.icon.replace(/\.dds$/, ''); let k = c.a.indexOf(p); if (k < 0) k = c.a.push(p) - 1; c.passivas[n.id] ??= k; }
writeFileSync('dados/imagens.json', JSON.stringify(c));
console.log(nos.length, 'pontos,', fios.length, 'ligações');
