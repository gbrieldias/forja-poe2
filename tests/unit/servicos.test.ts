// O que acontece quando algo dá errado em volta: site recusa, internet cai, a pessoa cancela, o arquivo está estragado, a build muda no meio.
// As respostas dos sites são controladas aqui; nenhum teste usa a internet.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { Forja } from '../../main/src/builds/forja';
import { Melhorias, type Fonte } from '../../main/src/builds/melhorias';
import { daBuild, RegistroJogo, type Subiu } from '../../main/src/client-log/registro-jogo';
import { gravador } from '../../main/src/database/arquivo';
import { PARADO, type Ajudante } from '../../main/src/pob/ajudante';
import { Motor, type Sessao } from '../../main/src/pob/motor';
import { cotacoes, esqueceListas, ligaDaVez, mercado, precoTroca, precoUnico } from '../../main/src/prices/mercado';
import { baixa } from '../../main/src/services/rede';
import { maisNova, projeto, Versao, type Onde } from '../../main/src/services/versao';
import { AJUSTES, nivelDe, NIVEIS } from '../../shared/constantes';
import type { Comparacao, EstadoBusca, ItemLido } from '../../shared/tipos';
import { valida } from '../../shared/validadores';

const real = globalThis.fetch;
let pasta = '', pedidos: string[] = [];
beforeEach(() => { pasta = mkdtempSync(path.join(tmpdir(), 'forja-t-')); pedidos = []; esqueceListas(); });
afterEach(() => { globalThis.fetch = real; rmSync(pasta, { recursive: true, force: true }); });
/** Troca a internet por respostas prontas; a última vale para o resto dos pedidos. */
function site(...l: (() => Response | Promise<Response>)[]): void {
  globalThis.fetch = (async (u: URL | string) => { pedidos.push(String(u)); return (l.length > 1 ? l.shift()! : l[0])(); }) as typeof fetch;
}
const diz = (codigo: number, corpo = '{}', h: Record<string, string> = {}) => () => new Response(corpo, { status: codigo, headers: h });
const cai = () => { throw new TypeError('fetch failed'); };
const vale = (o: unknown) => diz(200, JSON.stringify(o));
const U = 'https://poe.ninja/x';

test('site que recusa (403) ou pede pausa (429) não é tentado de novo', async () => {
  for (const [c, m] of [[403, /recusou o pedido \(erro 403\)/], [429, /pediu uma pausa/], [404, /não tem essa build/], [500, /erro 500/]] as const) {
    pedidos = []; site(diz(c));
    await assert.rejects(baixa(U), m);
    assert.equal(pedidos.length, 1, `erro ${c}`);
  }
});
test('queda rápida da internet e site reiniciando são tentados mais uma vez', async () => {
  site(cai, diz(200, 'veio')); assert.equal(await baixa(U), 'veio'); assert.equal(pedidos.length, 2);
  pedidos = []; site(diz(503), diz(200, 'veio')); assert.equal(await baixa(U), 'veio');
  pedidos = []; site(cai); await assert.rejects(baixa(U), /não respondeu/); assert.equal(pedidos.length, 2);
});
test('resposta que para no meio, resposta ilegível e site fora da lista viram mensagem', async () => {
  const quebra = () => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array([1])); }, pull(c) { c.error(new Error('caiu')); } }));
  site(quebra); await assert.rejects(baixa(U), /parou no meio/);
  site(diz(200, '<html>')); await assert.rejects(mercado(''), /não pôde ser lida/);
  pedidos = []; site(diz(200)); await assert.rejects(baixa('https://exemplo.com/'), /não está na lista/); await assert.rejects(baixa('http://poe.ninja/'), /não está na lista/);
  assert.equal(pedidos.length, 0);
  site(diz(302, '', { location: 'https://exemplo.com/' })); await assert.rejects(baixa(U), /não está na lista/);
});

test('cotação: a moeda de base que vem sem linha vale 1, e sem divine não há cotação inventada', () => {
  const c = cotacoes({ core: { primary: 'exalted', rates: { divine: 0.01 } }, lines: [{ id: 'divine', primaryValue: 100 }, { id: 'chaos', primaryValue: 10 }] });
  assert.deepEqual([c.porDivine['exalted'], c.porDivine['chaos'], c.porDivine['divine']], [100, 10, 1]);
  assert.deepEqual(cotacoes({ lines: [{ id: 'chaos', primaryValue: 10 }] }).porDivine, {});
});
test('liga: a escolhida enquanto existe; depois, a temporária da vez, nunca Standard nem hardcore', () => {
  const l = [{ name: 'Standard', indexed: true }, { name: 'HC Nova', indexed: true, hardcore: true }, { name: 'Nova', indexed: true }];
  assert.equal(ligaDaVez(l, 'Standard'), 'Standard');
  assert.equal(ligaDaVez(l, 'Acabou'), 'Nova');
  assert.equal(ligaDaVez(l, ''), 'Nova');
  assert.equal(ligaDaVez([{ name: 'Standard' }], ''), 'Standard');
});
test('liga sem cotação vira erro, não preço zero', async () => {
  site(vale({ economyLeagues: [{ name: 'Nova', indexed: true }] }), vale({ lines: [] }));
  await assert.rejects(mercado(''), /ainda não tem cotação na liga Nova/);
  site(vale({ economyLeagues: [] })); await assert.rejects(mercado(''), /não trouxe nenhuma liga/);
});
test('preço: com uma lista fora do ar, a resposta é o erro e não "sem preço"; e o site não é martelado', async () => {
  site(diz(429));
  await assert.rejects(precoUnico('Nova', 'armour.gloves', 'X', 'Y', false), /pediu uma pausa/);
  const n = pedidos.length;
  await assert.rejects(precoUnico('Nova', 'armour.gloves', 'X', 'Y', false), /pediu uma pausa/);
  assert.equal(pedidos.length, n, 'o erro fica guardado: a segunda consulta não vai ao site');
  esqueceListas(); site(diz(500)); await assert.rejects(precoTroca('Nova', ['Iron Rune']), /erro 500/);
  esqueceListas(); site(vale({ core: { primary: 'divine' }, lines: [], items: [] }));
  assert.equal(await precoUnico('Nova', 'armour.gloves', 'X', 'Y', false), null);
});

// ---------- busca de melhorias ----------
const lido = (nome: string, preco: ItemLido['preco'] = null): ItemLido => ({ texto: nome, nome, base: 'Base', rar: 'RARE', ilvl: 80, preco, nao: [] });
function bancada(calcula?: Fonte<string>['calcula']) {
  const b = { chave: 'k1', avisos: [] as Partial<EstadoBusca>[], contas: [] as string[], m: null as unknown as Melhorias<string> };
  b.m = new Melhorias<string>({
    separa: async (t) => t.split('|').filter(Boolean).map((x) => { const [n, p] = x.split('='); return lido(n, p ? [Number(p), 'divine', 'Divine Orb'] : null); }),
    calcula: calcula ?? (async (t, s) => { b.contas.push(t); await new Promise((r) => setTimeout(r, 1)); return { slot: s || 'Ring 1', c: t }; }),
    julga: (c, preco) => ({ raw: c, preco }) as unknown as Comparacao, chave: () => b.chave, diz: (e) => { b.avisos.push(e); },
  });
  return b;
}
const pronto = async (m: Melhorias<string>, ate: EstadoBusca['etapa'] = 'pronto') => { for (let i = 0; i < 400 && m.estado().etapa !== ate; i++) await new Promise((r) => setTimeout(r, 2)); return m.estado(); };

test('melhorias: cada anúncio é calculado uma vez, com progresso e resultado parcial', async () => {
  const b = bancada(), r = await b.m.avalia('a=1|b|a=1|c', 'Ring 1'), e = await pronto(b.m);
  assert.deepEqual(r, { achados: 4, novos: 3, semOrdem: false });
  assert.deepEqual([e.itens.length, e.feitos, e.achados, e.repetidos, b.contas], [3, 4, 4, 1, ['a', 'b', 'c']]);
  assert.ok(b.avisos.some((x) => (x as { novo?: unknown }).novo && x.feitos! < 4), 'a primeira peça aparece antes de terminar');
});
test('melhorias: a mesma peça de novo só atualiza o preço', async () => {
  const b = bancada(); await b.m.avalia('a=5', 'Ring 1'); await pronto(b.m);
  await b.m.avalia('a=3', 'Ring 1'); const e = await pronto(b.m);
  assert.deepEqual([e.itens.length, e.itens[0].c.preco?.[0], b.contas.length], [1, 3, 1]);
});
test('melhorias: peça que não dá para calcular aparece com o motivo, e as outras seguem', async () => {
  const b = bancada(async (t) => { if (t === 'ruim') throw new Error('Base desconhecida'); return t === 'fora' ? null : { slot: 'Ring 1', c: t }; });
  await b.m.avalia('ruim|fora|boa', 'Ring 1'); const e = await pronto(b.m);
  assert.deepEqual(e.fora, [{ nome: 'ruim', porque: 'Base desconhecida' }, { nome: 'fora', porque: 'não entra nesse espaço da build' }]);
  assert.equal(e.itens.length, 1);
});
test('melhorias: parar guarda o que já saiu e descarta o resto; buscar de novo funciona', async () => {
  const b = bancada(); await b.m.avalia(Array.from({ length: 40 }, (_, i) => 'p' + i).join('|'), 'Ring 1');
  for (let i = 0; i < 200 && b.m.estado().itens.length < 2; i++) await new Promise((r) => setTimeout(r, 1));
  b.m.para(); const n = b.m.estado().itens.length; await new Promise((r) => setTimeout(r, 30));
  assert.ok(n >= 2 && n < 40 && b.m.estado().itens.length === n); assert.equal(b.m.estado().etapa, 'parada');
  await b.m.avalia('nova', 'Ring 1'); assert.equal((await pronto(b.m)).itens.length, n + 1);
});
test('melhorias: o motor interrompido para a fila, sem virar uma lista de erros', async () => {
  const b = bancada(async () => { throw new Error(PARADO); }); await b.m.avalia('a|b|c', 'Ring 1'); const e = await pronto(b.m, 'parada');
  assert.deepEqual([e.etapa, e.fora.length, e.itens.length], ['parada', 0, 0]);
});
test('melhorias: a build mudou, o resultado fica marcado como velho até ser refeito', async () => {
  const b = bancada(); await b.m.avalia('a|b', 'Ring 1'); await pronto(b.m);
  b.chave = 'k2'; assert.deepEqual([b.m.estado().velhos, b.m.estado().itens.every((x) => x.velho)], [2, true]);
  b.m.refaz(); await pronto(b.m, 'calculando'); const e = await pronto(b.m);
  assert.deepEqual([e.velhos, e.itens.length, b.contas.length], [0, 2, 4]);
});
test('melhorias: texto sem nenhuma peça explica o que fazer', async () => { await assert.rejects(bancada().m.avalia('', ''), /Espere a lista de anúncios abrir/); });

// ---------- motor ----------
function falso(): { aj: Ajudante; ops: string[]; solta: () => void } {
  let abre: (() => void) | null = null; const ops: string[] = [];
  const aj = { pid: 1, geracao: 1, pede: (op: string) => { ops.push(op); return op === 'lenta' ? new Promise((ok) => { abre = () => ok('fim'); }) : Promise.resolve({ op }); }, para: () => abre?.() } as unknown as Ajudante;
  return { aj, ops, solta: () => abre?.() };
}
const S: Sessao = { codigo: 'x', pecas: {}, nivel: null, skills: [], cenario: 'build', proprio: {}, manual: null };
test('motor: "Parar" também tira da fila o que ainda não começou', async () => {
  const f = falso(), m = new Motor(f.aj), a = m.solto('lenta', {}), b = m.solto('nunca', {});
  const viu = assert.rejects(b, { message: PARADO });
  await new Promise((r) => setTimeout(r, 5)); m.para(); await a; await viu;
  assert.ok(!f.ops.includes('nunca')); assert.deepEqual(await m.solto('depois', {}), { op: 'depois' });
});
test('motor: trocar o idioma dos itens não devolve a conta guardada no outro idioma', async () => {
  const f = falso(), m = new Motor(f.aj); await m.conta(S, 'comparar'); await m.conta(S, 'comparar');
  assert.equal(f.ops.filter((x) => x === 'comparar').length, 1); m.nomes(true); await m.conta(S, 'comparar');
  assert.equal(f.ops.filter((x) => x === 'comparar').length, 2);
});

// ---------- arquivo e registro do jogo ----------
test('gravação: disco ocupado não perde a mudança', async () => {
  const a = path.join(pasta, 'x.json'); let v = 1; mkdirSync(a + '.novo');
  const g = gravador(a, () => v, 5), erro = console.error; console.error = () => undefined;
  try { g.marca(); await new Promise((r) => setTimeout(r, 60)); assert.ok(!existsSync(a)); rmSync(a + '.novo', { recursive: true }); v = 2; g.agora(); } finally { console.error = erro; }
  assert.equal(readFileSync(a, 'utf8'), '2');
});
test('dados estragados: a Forja abre vazia e guarda uma cópia do arquivo', () => {
  const nada = { pid: null, geracao: 0, pede: async () => ({}), para: () => undefined, desliga: () => undefined } as unknown as Ajudante;
  const abre = (t: string) => { writeFileSync(path.join(pasta, 'forja.json'), t); return new Forja({ usuario: pasta, dados: path.resolve('dados'), documentos: pasta, versao: '0' } as ConstructorParameters<typeof Forja>[0], nada, nada); };
  assert.equal(abre('{"formato":1,"perfis":[{"id"').b.perfis.length, 0);
  assert.equal(readFileSync(path.join(pasta, 'forja.json.estragado'), 'utf8'), '{"formato":1,"perfis":[{"id"');
  assert.deepEqual(abre('{"formato":1,"perfis":"x","historico":3,"ajustes":{"opacidade":"muita"}}').b.historico, []);
});
const subiu = (personagem: string, classe: string, nivel: number): Subiu => ({ personagem, classe, nivel }) as Subiu;
test('nível: a subida de alguém do grupo não muda a build', () => {
  const d = { nivel: 60, classe: 'Mercenary', asc: 'Witchhunter', personagem: '', classes: ['Mercenary', 'Witchhunter', 'Monk'] };
  assert.equal(daBuild(subiu('A', 'Witchhunter', 61), d), true);
  assert.equal(daBuild(subiu('B', 'Monk', 61), d), false);
  assert.equal(daBuild(subiu('A', 'Witchhunter', 12), d), false);
  assert.equal(daBuild(subiu('Outro', 'Witchhunter', 61), { ...d, personagem: 'Meu' }), false);
  assert.equal(daBuild(subiu('MEU', 'Witchhunter', 61), { ...d, personagem: 'Meu' }), true);
});
test('registro do jogo: ao voltar para o jogo a leitura continua de onde parou', async () => {
  const a = path.join(pasta, 'Client.txt'), linha = (n: number) => `2026/12/25 10:00:0${n} 1 a [INFO Client 1] : Fulano (Mercenary) is now level ${n}\n`, viu: number[] = [];
  writeFileSync(a, linha(5)); const r = new RegistroJogo((l) => viu.push(...l.map((x) => x.nivel)), () => undefined);
  const volta = async () => { r.liga(a); await new Promise((ok) => setTimeout(ok, 60)); r.desliga(); };
  await volta(); writeFileSync(a, linha(5) + linha(6)); await volta(); await volta();
  assert.deepEqual(viu, [5, 6]);
});

test('ajustes: a posição da sobreposição e a resistência mínima são aceitas; valor absurdo não', () => {
  assert.doesNotThrow(() => valida('ajustes.muda', { lugar: { x: 0.62, y: 0.08, l: 760, a: 860 } }));
  assert.throws(() => valida('ajustes.muda', { lugar: { x: 0, y: 0, l: 9, a: 9 } }));
  assert.throws(() => valida('ajustes.muda', { regua: { excelente: 1, significativo: 1, upgrade: 1, marginal: 1, res_min: 200 } }));
  assert.throws(() => valida('copia', { texto: '' }));
});

test('aparência: só passa o que as telas sabem mostrar, e cada nível é reconhecido', () => {
  for (const n of NIVEIS) { assert.doesNotThrow(() => valida('ajustes.muda', { aparencia: n.a, animar: n.animar })); assert.equal(nivelDe(n.a, n.animar), n.id); }
  assert.equal(nivelDe(AJUSTES.aparencia, AJUSTES.animar), 'equilibrado'); assert.ok(!nivelDe({ ...AJUSTES.aparencia, painel: 11 }, true));
  for (const x of [{ janela: 90 }, { painel: 100 }, { painel: -1 }, { efeitos: 101 }, { vidro: 'sim' }]) assert.throws(() => valida('ajustes.muda', { aparencia: { ...AJUSTES.aparencia, ...x } }), JSON.stringify(x));
});
test('aparência: a opacidade escolhida até a 0.4 vira transparência do painel, e o resto dos ajustes fica', () => {
  const nada = { pid: null, geracao: 0, pede: async () => ({}), para: () => undefined, desliga: () => undefined } as unknown as Ajudante;
  const abre = (ajustes: object) => { writeFileSync(path.join(pasta, 'forja.json'), JSON.stringify({ formato: 1, perfis: [], revisao: 3, ajustes })); return new Forja({ usuario: pasta, dados: path.resolve('dados'), documentos: pasta, versao: '0' } as ConstructorParameters<typeof Forja>[0], nada, nada).aj; };
  const a = abre({ opacidade: 80, menuCurto: true }); assert.equal(a.aparencia.painel, 20); assert.equal(a.menuCurto, true); assert.ok(!('opacidade' in a));
  for (const o of [100, 'muita', undefined]) assert.deepEqual(abre({ opacidade: o }).aparencia, AJUSTES.aparencia);
});

// ---------- versão nova ----------
const lanca = (tag: string, assets: unknown[] = []) => vale({ tag_name: tag, html_url: 'https://github.com/a/b/releases/x', body: 'notas', assets });
const versao = (p: Partial<Onde> = {}) => { let saiu = 0; const v = new Versao({ atual: '0.1.0', repo: 'a/b', tipo: 'portatil', dir: pasta, exe: 'Forja PoE2.exe', ajudante: '', usuario: pasta, args: [], avisa: () => undefined, anota: () => undefined, sai: () => { saiu++; }, ...p }); return { v, saiu: () => saiu }; };
test('versão: compara números, e teste vem antes da versão pronta', () => {
  for (const [a, b] of [['0.1.1', '0.1.0'], ['0.10.0', '0.9.9'], ['v1.0', '0.9'], ['0.2.0', '0.2.0-beta.1'], ['0.2.0-beta.10', '0.2.0-beta.9']]) { assert.ok(maisNova(a, b), a); assert.ok(!maisNova(b, a), b); }
  for (const x of ['0.1.0', 'nightly', '', '1']) assert.ok(!maisNova(x, '0.1.0'), x);
  assert.equal(projeto('https://github.com/a/b.git'), 'a/b'); for (const x of [undefined, '', 'https://mal.com/a/b', 'https://github.com/a']) assert.equal(projeto(x), '');
});
test('versão: sem endereço do projeto não consulta nada; com ele, avisa só o que é mais novo', async () => {
  site(lanca('v0.2.0'));
  assert.equal((await versao({ repo: '' }).v.procura()).publicada, false); assert.deepEqual(pedidos, []);
  const e = await versao().v.procura(); assert.deepEqual([e.etapa, e.nova, e.notas], ['tem', '0.2.0', 'notas']); assert.deepEqual(pedidos, ['https://api.github.com/repos/a/b/releases/latest']);
  site(lanca('v0.1.0')); assert.equal((await versao().v.procura()).etapa, 'emdia');
  site(diz(404)); assert.equal((await versao().v.procura()).etapa, 'emdia');
  site(diz(403)); assert.equal((await versao().v.procura()).etapa, 'erro'); assert.equal((await versao().v.procura(true)).etapa, '');
  // sozinha, de 10 em 10 minutos, ela não pisca "Verificando" e guarda o que já sabia quando a internet falha
  const vistas: string[] = [], c = versao({ avisa: (x) => void vistas.push(x.etapa) }).v; site(lanca('v0.2.0')); await c.procura(true); assert.deepEqual(vistas, ['tem']); site(diz(403)); assert.equal((await c.procura(true)).etapa, 'tem');
});
test('versão: no limite do GitHub, diz a hora, anota, não insiste e deixa o link', async () => {
  const volta = Math.floor(Date.now() / 1000) + 1800, h = { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(volta) }, notas: string[] = [];
  const hora = new Date(volta * 1000 + 60_000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  site(diz(403, '{}', h)); const { v } = versao({ anota: (t) => void notas.push(t) });
  for (let i = 0; i < 3; i++) { const e = await v.procura(); assert.equal(e.etapa, 'erro'); assert.ok(e.texto.includes(`Volta às ${hora}`) && e.texto.includes('sozinha'), e.texto); assert.equal(e.link, 'https://github.com/a/b/releases/latest'); }
  await v.procura(true); await v.instala(); assert.equal(pedidos.length, 1); assert.equal(notas.length, 1);
  // já sabia da versão nova: o limite não apaga isso
  site(lanca('v0.2.0'), diz(403, '{}', h)); const c = versao().v; await c.procura(true); assert.equal((await c.procura(true)).etapa, 'tem'); const e = await c.procura(); assert.deepEqual([e.etapa, e.nova], ['erro', '0.2.0']);
  // sem internet por muito tempo: uma linha só no registro, e outra se cair de novo depois de voltar
  notas.length = 0; const d = versao({ anota: (t) => void notas.push(t) }).v; site(diz(500)); await d.procura(true); await d.procura(true); assert.equal(notas.length, 1); site(lanca('v0.1.0')); await d.procura(true); site(diz(500)); await d.procura(true); assert.equal(notas.length, 2);
  // hora sem sentido: vale a mensagem de sempre
  site(diz(403, '{}', { ...h, 'x-ratelimit-reset': '1' })); assert.match((await versao().v.procura()).texto, /erro 403/);
});
test('versão: arquivo trocado, sem conferência ou de outro site é recusado, e nada fica no disco', async () => {
  const bom = Buffer.from('conteudo'), sha = createHash('sha256').update(bom).digest('hex'), a = (p: object) => ({ name: 'ForjaPoE2-0.2.0-portatil.zip', size: bom.length, digest: 'sha256:' + sha, browser_download_url: 'https://github.com/a/b/x.zip', ...p });
  const tenta = async (arq: object, corpo: Buffer) => { site(lanca('0.2.0', [arq]), () => new Response(new Uint8Array(corpo))); const { v, saiu } = versao(); await v.instala(); assert.equal(saiu(), 0); assert.ok(!existsSync(path.join(pasta, 'atualizacao', 'ForjaPoE2-0.2.0-portatil.zip'))); assert.equal(v.estado().etapa, 'erro'); return v.estado().texto; };
  assert.match(await tenta(a({}), Buffer.from('trocado!')), /não confere/);
  assert.match(await tenta(a({}), Buffer.from('conteudo a mais')), /maior/);
  assert.match(await tenta(a({}), Buffer.from('cont')), /metade/);
  assert.match(await tenta(a({ digest: null }), bom), /recusada/);
  assert.match(await tenta(a({ browser_download_url: 'https://mal.com/x.zip' }), bom), /endereço/);
  assert.match(await tenta(a({ name: 'outro.txt' }), bom), /sem o arquivo/);
  // o arquivo certo, mas que não é um pacote da Forja: também não troca nada
  assert.match(await tenta(a({}), bom), /Não foi possível abrir/);
});
