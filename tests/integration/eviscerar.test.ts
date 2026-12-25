// O exemplo do pedido: espada de duas mãos com 850 de DPS físico e +5 nas habilidades corpo a corpo contra 950 e +3.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Forja } from '../../main/src/builds/forja';
import { Ajudante } from '../../main/src/pob/ajudante';
import { abreGemas } from '../../main/src/pob/gemas';

const dados = path.resolve('dados');
// um .xml do Path of Building 2, ou um personagem público com espada de duas mãos
const BUILD = process.env['FORJA_BUILD'] ? readFileSync(process.env['FORJA_BUILD'], 'utf8') : (JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>)['b13'];
test('nível da habilidade e dano da arma pesam pela conta do Path of Building', async () => {
  abreGemas(dados);
  const pasta = mkdtempSync(path.join(tmpdir(), 'forja-')), novo = () => new Ajudante('ajudante/target/release/forja-ajudante.exe', '--motor', dados, path.join(pasta, 'log'), 60_000), a = novo(), b = novo();
  const f = new Forja({ dados, usuario: pasta, documentos: pasta, versao: 'teste' }, a, b);
  try {
    await f.importa(BUILD);
    const raw = (await f.atual('Weapon 1')).raw!, i = raw.search(/^Implicits: \d+$/m), cab = raw.slice(0, i);
    const faz = (mais: number, nivel: number) => `${cab}Implicits: 0\n170% increased Physical Damage\nAdds ${mais} to ${mais * 2} Physical Damage\n+${nivel} to Level of all Melee Skills\n`;
    const acha = async (alvo: number, nivel: number) => {
      let lo = 1, hi = 400;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if ((await f.compara({ raw: faz(m, nivel), slots: ['Weapon 1'] })).item.arma!.pdps < alvo) lo = m; else hi = m; }
      return f.compara({ raw: faz(hi, nivel), slots: ['Weapon 1'] });
    };
    const x = await acha(850, 5), y = await acha(950, 3), z = await acha(950, 5), d = (c: typeof x) => c.op[0].novo.dps;
    for (const [n, c] of [['850 e +5', x], ['950 e +3', y], ['950 e +5', z]] as const) console.log(n, 'pdps', c.item.arma!.pdps.toFixed(1), 'dps', d(c).toFixed(0), 'contra a atual', c.op[0].veredito.pct.toFixed(1) + '%');
    assert.ok(Math.abs(x.item.arma!.pdps - 850) < 6 && Math.abs(y.item.arma!.pdps - 950) < 6);
    assert.ok(d(z) > d(x) && d(z) > d(y), 'mais de tudo tem de dar mais dano');
    assert.ok(Math.abs(d(x) - d(y)) > 1);
  } finally { a.desliga(); b.desliga(); f.fecha(); rmSync(pasta, { recursive: true, force: true }); }
});
test('runa também entra na conta de quanto cada linha pesa', async () => {
  abreGemas(dados);
  const pasta = mkdtempSync(path.join(tmpdir(), 'forja-')), a = new Ajudante('ajudante/target/release/forja-ajudante.exe', '--motor', dados, path.join(pasta, 'log'), 60_000);
  const f = new Forja({ dados, usuario: pasta, documentos: pasta, versao: 'teste' }, a, a);
  try {
    await f.importa(BUILD);
    const raw = (await f.atual('Weapon 1')).raw!, l = await f.linhas('Weapon 1', raw);
    const deRuna = raw.split('\n').filter((x) => x.includes('{rune}')).map((x) => x.replace(/\{[^}]*\}/g, '').trim()), runas = l.filter((x) => deRuna.includes(x.t));
    console.log(l.map((x) => `${x.t}: ${(x.v.dps ?? 0).toFixed(1)}%`).join(' | '));
    assert.ok(runas.length && runas.some((x) => (x.v.dps ?? 0) > 0.5));
  } finally { a.desliga(); f.fecha(); rmSync(pasta, { recursive: true, force: true }); }
});
