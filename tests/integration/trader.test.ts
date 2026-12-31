// A janela Mercado contra o motor de verdade. A igualdade com o Path of Building original é medida à parte, em ferramentas/paridade.mjs;
// aqui se confere o caminho da Forja até ele: a build certa, uma ida ao site por clique, e nada mudado no meio.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { Forja } from '../../main/src/builds/forja';
import { Ajudante } from '../../main/src/pob/ajudante';
import { decodifica } from '../../main/src/pob/build-xml';
import { abreGemas } from '../../main/src/pob/gemas';
import { abreAtributos } from '../../main/src/trade/atributos';
import { abreCategorias } from '../../main/src/trade/categorias';
import type { Marco } from '../../shared/andamento';
import { derruba } from '../../shared/trader';
import { valida } from '../../shared/validadores';

const dados = path.resolve('dados'), exe = 'ajudante/target/release/forja-ajudante.exe', builds = JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>;
let f: Forja, motor: Ajudante, pob: Ajudante, dir: string, idas: string[] = [], pagina = '', marcos: (Marco | null)[] = [];
type Q = { stats: { value?: { min?: number }; filters: { id: string; value: { weight: number } }[] }[] };
const consulta = (url: string): Q => JSON.parse(gunzipSync(Buffer.from(url.split('/').pop()!, 'base64url')).toString());
/** a ordem de atributos com o mesmo ganho depende do Lua */
const emOrdem = (q: Q) => ({ ...q, stats: q.stats.map((s) => ({ ...s, filters: [...s.filters].sort((a, b) => a.id.localeCompare(b.id)) })) });
const igual = (a: Q, b: Q): void => {
  const x = emOrdem(a), y = emOrdem(b), pesos = (q: Q) => q.stats[0].filters.map((k) => [k.id, k.value.weight] as const);
  pesos(x).forEach(([id, p], i) => { const [id2, p2] = pesos(y)[i]; assert.equal(id, id2); assert.ok(Math.abs(p - p2) <= 1e-9 * Math.max(1, Math.abs(p)), `${id}: ${p} e ${p2}`); });
  assert.equal(pesos(x).length, pesos(y).length); assert.deepEqual(x.stats.slice(1), y.stats.slice(1)); assert.ok(Math.abs(x.stats[0].value!.min! - y.stats[0].value!.min!) < 1e-6);
};
const anuncio = (i: number, vida: number, preco: string) => `Bota ${'ABCDEF'[i]}\nVaal Greaves\nSum: ${40 - i}\nItem Level: 80\n+${vida} to maximum Life\n+30% to Fire Resistance\nAsking Price\n${preco}\nTravel to Hideout\nListed 2 hours ago\nFulano${i}#${1000 + i}\n`;
const lista = (total: string, ...v: [number, string][]) => `Showing 3 results (${total} matched)\n` + v.map(([a, b], i) => anuncio(i, a, b)).join('');
const linhaDe = async (slot: string): Promise<number> => (await f.trader!.abre()).linhas.find((l) => l.slot === slot && !l.unico)!.linha;

before(async () => {
  abreGemas(dados); abreAtributos(dados); abreCategorias(dados); dir = mkdtempSync(path.join(tmpdir(), 'forja-'));
  motor = new Ajudante(exe, '--motor', dados, path.join(dir, 'log'), 60_000); pob = new Ajudante(exe, '--mercado', dados, path.join(dir, 'log'), 60_000);
  f = new Forja({ dados, usuario: dir, documentos: dir, versao: 'teste' }, motor, motor);
  f.ligaTrader(pob, async (url) => { idas.push(url); await f.trader!.recebe(pagina); }, (m) => marcos.push(m));
  f.b.mercado = { liga: 'Teste', pedida: '', ligas: ['Teste'], quando: Date.now(), porDivine: { divine: 1, exalted: 200, chaos: 20 }, nomes: {} };
  await f.importa(builds['b20']); await f.calcula();
});
after(() => { motor.desliga(); pob.desliga(); f.fecha(); rmSync(dir, { recursive: true, force: true }); });

test('a build gravada pelo motor gera a mesma pesquisa que o arquivo dela', async () => {
  const direto = new Ajudante(exe, '--mercado', dados, path.join(dir, 'log'), 60_000), p = f.perfil!;
  try {
    const roda = async (xml: string, slot: string): Promise<Q> => {
      const a = await direto.pede<{ linhas: { linha: number; slot: string; unico: boolean }[] }>('abre', { xml, liga: 'Teste', pesos: [], tipoDeVenda: 1 }), linha = a.linhas.find((l) => l.slot === slot && !l.unico)!.linha;
      await direto.pede('executa', { linha, valores: {} });
      for (;;) { const x = await direto.pede<{ consulta?: string }>('anda', { ms: 500 }); if (x.consulta) return JSON.parse(x.consulta); }
    };
    const gravada = (await f['motorRef'].conta<{ xml: string }>({ ...f['sessao'](p), codigo: p.codigo, cru: true }, 'exporta', { skill: null })).xml;
    for (const slot of ['Boots', 'Weapon 1']) igual(await roda(decodifica(p.codigo), slot), await roda(gravada, slot));
  } finally { direto.desliga(); }
});
test('um clique, uma ida ao site, e a lista sai calculada e em ordem', async () => {
  idas = []; pagina = lista('3,213', [60, '1 × Exalted Orb'], [150, '1.5 × Divine Orb'], [100, '40 × Chaos Orb']);
  const linha = await linhaDe('Boots'), r = await f.trader!.busca(linha, { corrompidos: true, espelhados: true, runas: 1, moeda: 1, preco: 900 });
  assert.equal(idas.length, 1); assert.equal(r.total, 3213); assert.equal(r.itens.length, 3); assert.equal(r.ajuste, ''); assert.equal(r.semOrdem, false);
  const nomes = (k: 'StatValue' | 'Price' | 'Weight') => r.ordem[k]!.map((i) => r.itens[i].nome);
  assert.deepEqual(nomes('StatValue'), ['Bota B', 'Bota C', 'Bota A']); assert.deepEqual(nomes('Price'), ['Bota A', 'Bota B', 'Bota C']); assert.deepEqual(nomes('Weight'), ['Bota A', 'Bota B', 'Bota C']);
  assert.ok(!r.itens[0].anuncio.includes('Rune:') && !JSON.stringify(r).includes('Fulano'), 'o anúncio fica como estava à venda, e sem o vendedor');
  assert.equal(marcos.at(-1), null); assert.ok(marcos.some((m) => m && /peso de cada modificador/.test(m.texto)));
  // o que a pessoa escolheu volta, e o que este espaço não tem não se perde
  assert.equal((await f.trader!.abre()).valores[linha].preco, 900);
  await f.trader!.opcoes(await linhaDe('Amulet')); assert.equal((await f.trader!.abre()).valores[await linhaDe('Amulet')].preco, 900);
});
test('poucos resultados: o próximo mínimo é o do original, e só com outro clique', async () => {
  idas = []; pagina = lista('3', [60, '1 × Exalted Orb'], [150, '2 × Exalted Orb'], [100, '3 × Exalted Orb']);
  const linha = await linhaDe('Boots'), r = await f.trader!.busca(linha, {}); assert.equal(r.ajuste, 'poucos'); assert.equal(idas.length, 1);
  await f.trader!.refina(linha); assert.equal(idas.length, 2);
  const min = idas.map((u) => consulta(u).stats[0].value!.min!); assert.ok(Math.abs(min[1] - min[0] / 2) < 1e-6, min.join(' e '));
});
test('nenhum anúncio é resposta, e não erro', async () => {
  pagina = 'Showing 0 results (0 matched)\nNo results found';
  const r = await f.trader!.busca(await linhaDe('Boots'), {}).catch((e: Error) => e); assert.ok(!(r instanceof Error), String(r)); assert.deepEqual([(r as { total: number }).total, (r as { itens: unknown[] }).itens.length], [0, 0]);
});
test('peça trocada na Forja entra na conta, e os resultados de antes ficam marcados', async () => {
  pagina = lista('500', [100, '1 × Exalted Orb'], [90, '1 × Exalted Orb'], [80, '1 × Exalted Orb']);
  const linha = await linhaDe('Boots'); await f.trader!.busca(linha, {});
  const antes = consulta(idas.at(-1)!); f.veste('Boots', 'Rarity: RARE\nBota Nova\nVaal Greaves\nItem Level: 80\nImplicits: 0\n+10 to maximum Life'); await f.calcula();
  const e = await f.trader!.abre(); assert.equal(e.linhas.find((l) => l.linha === linha)!.peca!.nome, 'Bota Nova'); assert.equal(e.resultados.find((r) => r.linha === linha)!.velho, true);
  await f.trader!.busca(linha, {}); assert.notDeepEqual(consulta(idas.at(-1)!).stats[0], antes.stats[0]);
});
test('cancelar para a pesquisa antes do site, e a seguinte funciona', async () => {
  const linha = await linhaDe('Body Armour'); idas = [];
  const p = f.trader!.busca(linha, {}).then(() => 'foi', (e: Error) => e.message); setTimeout(() => f.trader!.para(), 150);
  assert.equal(await p, 'Parado.'); assert.equal(idas.length, 0);
  await f.trader!.busca(linha, {}).catch(() => undefined); assert.equal(idas.length, 1);
});
test('os pesos mudam a pesquisa e a nota, e voltam ao padrão', async () => {
  const e = await f.trader!.ajusta({ pesos: [{ stat: 'Life', peso: 1 }] }); assert.deepEqual(e.pesos.map((p) => [p.stat, p.peso]), [['Life', 1]]);
  assert.ok(e.resultados.find((r) => r.itens.length)!.itens.every((x) => x.detalhes.every((d) => d.stat === 'Life')));
  assert.deepEqual((await f.trader!.ajusta({ pesos: [] })).pesos.map((p) => [p.stat, p.peso]), [['FullDPS', 1], ['TotalEHP', 0.5]]);
});
test('não diminuir as resistências: pede ao site, confere cada peça e desligada não muda nada', async () => {
  const p = f.perfil!, caos = (n: number) => `Rarity: RARE\nBota de Caos\nVaal Greaves\nItem Level: 80\nImplicits: 0\n+${n}% to Chaos Resistance`;
  f.veste('Boots', caos(45)); await f.calcula();
  const linha = await linhaDe('Boots'), somas = (q: Q) => q.stats.flatMap((s) => s.filters).filter((x) => x.id.includes('pseudo_total_')) as unknown as { id: string; value: { min: number } }[];
  // o mínimo é o que a build tem hoje: a bota em uso vira indispensável
  const hoje = (await f.calcula(), f.resumo!.conta!.ficha), min = Math.min(75, hoje['ChaosResist']);
  f.filtros({ ...(p.filtros ?? { teto: 0, moeda: 'divine', ganho: 3, lugares: {} }), resist: { fire: null, cold: null, lightning: null, chaos: min } });
  const um = (i: number, res: number, preco: string) => anuncio(i, 100, preco).replace('+30% to Fire', `+${res}% to Chaos`), falta = 45 - (hoje['ChaosResistTotal'] - min);
  pagina = 'Showing 3 results (500 matched)\n' + um(0, falta, '1 × Exalted Orb') + um(1, falta - 5, '1 × Exalted Orb') + um(2, 45, '').replace('Asking Price\n\n', '');
  assert.ok(falta > 5, String(falta)); idas = []; const sem = await f.trader!.busca(linha, {}); assert.deepEqual(somas(consulta(idas[0])), []); assert.deepEqual(sem.somas, []);
  await f.trader!.ajusta({ resist: true }); let e = await f.trader!.abre(); assert.equal(e.resist, true); assert.equal(e.resultados.find((r) => r.linha === linha)!.travaVelha, true);
  const r = await f.trader!.busca(linha, {}); assert.equal(idas.length, 2);
  assert.deepEqual(somas(consulta(idas[1])).map((x) => [x.id, x.value.min]), [['pseudo.pseudo_total_chaos_resistance', falta]]);
  const cai = Object.fromEntries(r.itens.map((x) => [x.nome, derruba(r.antes, x.ficha, e.minimos).length])); assert.deepEqual(cai, { 'Bota A': 0, 'Bota B': 1, 'Bota C': 0 });
  assert.equal(r.itens.find((x) => x.nome === 'Bota C')!.preco, null, 'anúncio sem preço não derruba a busca');
  // as notas são do original: ligar a proteção não mexe nelas
  assert.deepEqual(r.itens.map((x) => [x.nome, x.nota]), sem.itens.map((x) => [x.nome, x.nota]));
  await f.trader!.refina(linha).catch(() => undefined);
  await f.trader!.ajusta({ resist: false }); await f.trader!.busca(linha, {}); assert.deepEqual(emOrdem(consulta(idas.at(-1)!)), emOrdem(consulta(idas[0])));
});
test('charm não tem pesquisa no original, e a tela sabe disso', async () => { assert.ok((await f.trader!.abre()).linhas.filter((l) => /^Charm/.test(l.slot)).every((l) => !l.serve)); });
test('pedidos da tela são conferidos', () => {
  const boa = { linha: 6, valores: { runas: 1, exige: [{ id: 'explicit.stat_3299347043', t: '# to maximum Life', min: 80 }] } };
  assert.deepEqual(valida('trader.busca', boa), boa);
  for (const ruim of [{ linha: 0, valores: {} }, { linha: 6, valores: { preco: -1 } }, { linha: 6, valores: { exige: [{ id: '../x', t: 'a' }] } }]) assert.throws(() => valida('trader.busca', ruim));
  assert.deepEqual(valida('trader.busca', { linha: 6, valores: { outro: 1 } }), { linha: 6, valores: {} });
  assert.throws(() => valida('trader.ajusta', { pesos: [{ stat: 'os.execute', peso: 1 }] }));
});
