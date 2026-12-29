// Suportes pelo desenho e pontos de atributo pela ficha. As telas são desenhadas aqui, com ícones inventados: nenhuma arte do jogo entra nos testes.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { juntaSkills, puladas } from '../../main/src/game/habilidades-tela';
import { procuraNome } from '../../shared/procura';
import { IconesAprendidos } from '../../main/src/game/icones-aprendidos';
import { abreIcones, leSuportes, type Foto } from '../../main/src/game/icones-tela';
import { confere, divideAtributos, perto, valor } from '../../shared/atributos-ficha';
import type { SkillLida } from '../../shared/tipos';

/** Desenho inventado: manchas suaves de cor, sempre iguais para a mesma semente. */
function arte(semente: number): (u: number, v: number) => number[] {
  let x = semente * 7919 + 13;
  const r = () => (x = (x * 48271) % 2147483647) / 2147483647, m = Array.from({ length: 6 }, () => ({ u: r(), v: r(), c: [r() * 255, r() * 255, r() * 255] }));
  return (u, v) => { let p = 0.02; const c = [0.6, 0.6, 0.6]; for (const k of m) { const w = Math.exp(-((u - k.u) ** 2 + (v - k.v) ** 2) / 0.03); p += w; k.c.forEach((z, i) => { c[i] += z * w; }); } return c.map((z) => z / p); };
}
/** `borda`: quanto do desenho fica de fora de cada lado. A comparação de suportes usa um recorte um pouco menor que o encaixe. */
const amostra = (n: number, l = 12, borda = 0): string => Buffer.from(Array.from({ length: l * l }, (_, i) => arte(n)(borda + (((i % l) + 0.5) / l) * (1 - 2 * borda), borda + ((Math.floor(i / l) + 0.5) / l) * (1 - 2 * borda))).flat().map(Math.round)).toString('base64');
const pasta = mkdtempSync(path.join(tmpdir(), 'forja-i-'));
writeFileSync(path.join(pasta, 'icones-gemas.json'), JSON.stringify({ habilidades: [['Um'], ['Dois'], ['Tres']].map((n, i) => [n, amostra(i + 1)]), suportes: [['Eco I', 'Eco II', 'Sussurro'], ['Raio'], ['Muro'], ['Vento']].map((n, i) => [n, amostra(i + 20, 16, 1 / 24)]) }));
const ic = abreIcones(pasta);
rmSync(pasta, { recursive: true });
function tela(altura: number, linhas: { y: number; arte: number; sup: number[] }[]): Foto {
  const q = altura / 1080, l = Math.round(700 * q), px = new Uint8Array(l * altura * 4).fill(24);
  const poe = (cx: number, cy: number, meia: number, n: number) => { const f = arte(n); for (let y = Math.round((cy - meia) * q); y < (cy + meia) * q; y++) for (let x = Math.round((cx - meia) * q); x < (cx + meia) * q; x++) { const c = f((x / q - cx + meia) / (2 * meia), (y / q - cy + meia) / (2 * meia)); [c[2], c[1], c[0], 255].forEach((v, k) => { px[(y * l + x) * 4 + k] = v; }); } };
  for (const s of linhas) { poe(122.5, s.y, 20, s.arte); s.sup.forEach((n, i) => n && poe([213.5, 293.5, 374.5, 454.5, 533.5][i], s.y + 64.5, 12, n)); }
  return { l, a: altura, px };
}
const lida = (en: string): SkillLida => ({ nome: en, en, suporte: false, certeza: 3, valores: { nivel: 9 }, suportes: [] });

for (const altura of [1080, 1440, 2160]) test(`suportes pelo desenho, em ${altura} de altura`, () => {
  const r = leSuportes(tela(altura, [{ y: 222, arte: 1, sup: [20, 22] }, { y: 370, arte: 2, sup: [23, 0, 21] }]), ic, ['Dois', 'Um', 'Tres']);
  assert.deepEqual(r.get('Um')?.map((e) => [e.op, e.certo]), [[['Eco I', 'Eco II', 'Sussurro'], true], [['Muro'], true]]);
  assert.deepEqual(r.get('Dois')?.map((e) => e.op[0]), ['Vento', 'Raio'], 'encaixe vazio não conta');
  assert.equal(r.has('Tres'), false, 'habilidade que não está na tela fica de fora');
});
test('linha cortada pela rolagem não diz que a habilidade está sem suporte', () => {
  const r = leSuportes(tela(1080, [{ y: 666, arte: 1, sup: [20] }, { y: 814, arte: 2, sup: [21] }]), ic, ['Um', 'Dois']);
  assert.equal(r.get('Um')?.length, 1);
  assert.equal(r.has('Dois'), false);
});
test('o desenho manda, a lista do que combina escolhe o grau, e o grau segue o da build', () => {
  const f = tela(1080, [{ y: 222, arte: 1, sup: [20, 21] }]), x = { linhas: [], habilidades: [], foto: f, icones: ic };
  const a = juntaSkills([lida('Um')], { ...x, serve: () => new Set(['Eco I', 'Eco II', 'Raio']), atuais: () => ['Eco I'] })[0];
  assert.deepEqual(a.suportes, ['Eco I', 'Raio']);
  assert.deepEqual(juntaSkills([lida('Um')], { ...x, serve: () => null, atuais: () => [] })[0].suportes, ['Eco II', 'Raio'], 'sem nada na build, o maior grau, e não o de nome próprio');
  // o Path of Building não conhece todas as combinações: o que o jogo mostra vale mais do que a lista dele
  assert.deepEqual(juntaSkills([lida('Um')], { ...x, serve: () => new Set(['Muro', 'Vento']), atuais: () => [] })[0].suportes, ['Eco II', 'Raio']);
});
test('habilidade que o texto pulou entra só com o nível junto', () => {
  const l = [{ en: 'Ember Wall', pt: 'Muralha de Brasa' }, { en: 'Frost Step', pt: 'Passo Gélido' }];
  assert.deepEqual(puladas(['DPS: 10', 'MURALHA DE BRASA', 'NÍVEL; 20', 'Passo Gelido', 'oi', 'BAÚ', 'NÍVEL: 3'], [], l).map((s) => [s.en, s.valores['nivel']]), [['Ember Wall', 20]]);
  assert.deepEqual(puladas(['EMBER WALL', 'Level: 7'], [lida('Ember Wall')], l), []);
});
test('pontos de atributo pela ficha', () => {
  const igual = { str: 4, dex: 4, int: 4 }, conta = { str: 60, dex: 100, int: 70 };
  assert.deepEqual(divideAtributos(12, igual, conta, { str: 45, dex: 135, int: 50 }), { str: 1, dex: 11, int: 0 });
  assert.deepEqual(divideAtributos(12, igual, conta, { str: 60, dex: 100, int: 70 }), igual);
  assert.equal(divideAtributos(12, igual, conta, { str: 60, dex: 130, int: 70 }), null, 'sobram pontos: falta uma peça ou um bônus');
  assert.equal(divideAtributos(12, igual, conta, { str: 20, dex: 140, int: 70 }), null, 'não dá para ter ponto negativo');
  // 10% a mais de Destreza: cada ponto dela vale 5,5, e isso só aparece depois de uma conta de prova
  const lida = { str: 50, dex: 122, int: 60 }, p = perto(12, igual, conta, lida);
  assert.equal(p.str + p.dex + p.int, 12);
  const vale = valor(igual, conta, p, { str: 60 + (p.str - 4) * 5, dex: Math.floor(100 + (p.dex - 4) * 5.5), int: 70 + (p.int - 4) * 5 });
  assert.deepEqual(divideAtributos(12, igual, conta, lida, vale), { str: 2, dex: 8, int: 2 });
  assert.ok(confere(conta, { str: 61, dex: 99, int: 70 }) && !confere(conta, { str: 62, dex: 100, int: 70 }));
});

test('digitar o nome do suporte acha em português e em inglês, sem acento', () => {
  const l = [{ en: 'Heavy Projectiles II', pt: 'Projéteis Pesados II' }, { en: 'Magnified Area I', pt: 'Área Amplificada I' }, { en: 'Magnified Area II', pt: 'Área Amplificada II' }];
  const acha = (b: string) => procuraNome(l, b).map((g) => g.en);
  assert.deepEqual(acha('magni'), ['Magnified Area I', 'Magnified Area II']);
  assert.deepEqual(acha('area amplificada ii'), ['Magnified Area II']);
  assert.deepEqual(acha('ii magnified'), ['Magnified Area II']);
  assert.deepEqual(acha('magnified area 2'), ['Magnified Area II'], '2 é o mesmo que II');
  assert.deepEqual(acha('magnified 1'), ['Magnified Area I']);
  assert.deepEqual(acha('magnified 3'), []);
  assert.deepEqual(acha('projet'), ['Heavy Projectiles II']);
  assert.deepEqual(acha('xyz'), []);
  assert.equal(acha(' ').length, 3);
});

test('o que a pessoa responde vale para os desenhos iguais e para as próximas leituras', () => {
  // o 40 e o 41 não estão entre os ícones conhecidos
  const f = tela(1080, [{ y: 222, arte: 1, sup: [40, 20] }, { y: 370, arte: 2, sup: [21, 40, 41] }]), a = leSuportes(f, ic, ['Um', 'Dois']), um = a.get('Um')!, dois = a.get('Dois')!;
  assert.equal(um[0].igual, dois[1].igual); assert.notEqual(um[0].igual, dois[2].igual); assert.equal(um[0].sabe, undefined);
  const dir = mkdtempSync(path.join(tmpdir(), 'forja-a-')), arq = path.join(dir, 'x', 'icones.json');
  try {
    new IconesAprendidos(arq).aprende('Muro', um[0].amostra);
    const g = new IconesAprendidos(arq), b = leSuportes(f, ic, ['Um', 'Dois'], undefined, g.lista());
    assert.deepEqual([b.get('Um')![0], b.get('Dois')![1]].map((e) => [e.sabe, e.certo, e.op]), [['Muro', true, ['Muro']], ['Muro', true, ['Muro']]]);
    assert.equal(b.get('Dois')![2].sabe, undefined, 'desenho diferente continua sendo perguntado');
    // a tela maior e o ícone apagado são o mesmo desenho
    const escura = tela(1440, [{ y: 222, arte: 1, sup: [40, 41] }]); for (let i = 0; i < escura.px.length; i++) escura.px[i] *= 0.6;
    assert.deepEqual(leSuportes(escura, ic, ['Um'], undefined, g.lista()).get('Um')!.map((e) => e.sabe), ['Muro', undefined]);
    // o grau dito fica, mas dá para trocar pelos outros do mesmo desenho
    g.aprende('Eco I', um[0].amostra); assert.equal(g.lista().length, 1, 'a última resposta vale');
    const s = juntaSkills([lida('Um')], { linhas: [], habilidades: [], foto: f, icones: ic, serve: () => null, atuais: () => [], aprendidos: g.lista() })[0];
    assert.equal(s.encaixes![0].usa, 'Eco I'); assert.deepEqual(s.encaixes![0].op, ['Eco I', 'Eco II', 'Sussurro']);
    assert.throws(() => g.aprende('Muro', 'AAAA'));
    writeFileSync(arq, 'estragado'); writeFileSync(arq + '.bak', '{'); assert.deepEqual(new IconesAprendidos(arq).lista(), []);
  } finally { rmSync(dir, { recursive: true }); }
});
