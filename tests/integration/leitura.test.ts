// O que o jogo mostra tem de voltar igual depois da leitura: nível, DPS e gema. Personagens públicos, refeitos no modelo da própria Forja.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Forja } from '../../main/src/builds/forja';
import { Ajudante } from '../../main/src/pob/ajudante';
import { decodifica } from '../../main/src/pob/build-xml';
import { abreGemas } from '../../main/src/pob/gemas';
import type { Personagem } from '../../shared/tipos';
import { paraJogo } from '../personagem';

const dados = path.resolve('dados'), builds = JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>;
const DA_NIVEL = /to Level of all/i, perto = (a: number, b: number) => Math.abs(a / b - 1) < 0.002;
/** Todas com FORJA_LEITURA=todas, ou uma lista: FORJA_LEITURA=b13,b14. */
const quais = process.env['FORJA_LEITURA'] === 'todas' ? Object.keys(builds) : (process.env['FORJA_LEITURA'] ?? 'b13').split(',');
test('a leitura do painel devolve o DPS do jogo, com as peças e antes delas', async () => {
  abreGemas(dados);
  const dir = mkdtempSync(path.join(tmpdir(), 'forja-')), a = new Ajudante('ajudante/target/release/forja-ajudante.exe', '--motor', dados, path.join(dir, 'log'), 60_000), f = new Forja({ dados, usuario: dir, documentos: dir, versao: 'teste' }, a, a), erros: string[] = [];
  let feitas = 0;
  try {
    for (const k of quais) {
      const j0 = paraJogo(decodifica(builds[k]));
      await f.criaMao({ nome: k, classe: j0.classe, asc: j0.asc, nivel: j0.nivel });
      const poe = async (m: (j: Personagem) => void) => { const j = structuredClone(j0); m(j); Object.assign(f.perfil!, { jogo: j, skills: [], tela: {}, combate: undefined }); f['refaz'](f.perfil!); await f.calcula(); };
      const ve = (en: string) => { const s = f.estado().resumo?.skills.find((x) => x.gema === en); return { nivel: s?.nivel ?? 0, dps: s?.jogo ?? 0 }; }, gema = (en: string) => f.perfil!.jogo!.skills.find((x) => x.en === en)!;
      await poe(() => undefined);
      const r = f.estado().resumo, en = r?.skills.find((x) => x.id === r.usar)?.gema ?? '', s = j0.skills.find((x) => x.en === en && !x.dada), era = ve(en);
      if (!s || !era.dps) { console.log(k, 'sem DPS no painel', en || r?.avisoSkill); continue; }
      feitas++;
      // a gema que ativa outra: o jogo mostra na linha o nível dela, e não o da habilidade de dentro
      if (s.dentro?.length) {
        const fora = async (): Promise<number> => { const p = s.parte; await poe((j) => { delete j.skills.find((x) => x.en === en)!.parte; }); const n = ve(en).nivel; await poe(() => undefined); return p ? n : era.nivel; }, n = await fora();
        await f.aplicaSkills([{ nome: en, en, suporte: false, certeza: 3, valores: { nivel: n }, suportes: s.suportes.slice() }]);
        if (gema(en).nivel !== s.nivel || !perto(ve(en).dps, era.dps)) erros.push(`${k} ${en}: gema de fora ${s.nivel} virou ${gema(en).nivel}, DPS ${Math.round(era.dps)} virou ${Math.round(ve(en).dps)}`);
        console.log(k, en, 'ativa outra,', n, Math.round(era.dps)); continue;
      }
      const le = (nivel = era.nivel, dps = era.dps) => f.aplicaSkills([{ nome: en, en, suporte: false, certeza: 3, valores: { nivel, dps }, suportes: s.suportes.slice() }]);
      const confere = (caso: string) => { const x = ve(en); if (x.nivel !== era.nivel || !perto(x.dps, era.dps)) erros.push(`${k} ${en}, ${caso}: jogo ${era.nivel}/${Math.round(era.dps)}, Forja ${x.nivel}/${Math.round(x.dps)}`); };
      await le(); confere('com as peças'); if (gema(en).nivel !== s.nivel) erros.push(`${k} ${en}: gema ${s.nivel} virou ${gema(en).nivel}`);
      await le(); confere('lida duas vezes');
      if (Object.values(j0.pecas).some((p) => DA_NIVEL.test(p.raw))) {
        await poe((j) => { for (const p of Object.values(j.pecas)) p.raw = p.raw.split('\n').filter((l) => !DA_NIVEL.test(l)).join('\n'); });
        const falta = ve(en).nivel < era.nivel;
        await le(); confere('antes das peças que dão nível');
        if (falta && gema(en).total) { f.perfil!.jogo!.pecas = structuredClone(j0.pecas); f['refaz'](f.perfil!); await f.calcula(); await f.calcula(); confere('depois que as peças entraram'); if (gema(en).nivel !== s.nivel) erros.push(`${k} ${en}: depois das peças, gema ${s.nivel} virou ${gema(en).nivel}`); }
      }
      // o jogo mostra o triplo da conta: nada é inventado, e o aviso fica até fechar
      await poe(() => undefined); await le(era.nivel, era.dps * 3); await f.calcula();
      const t = f.perfil!.tela?.[en]; if (!t?.longe || !perto(ve(en).dps, era.dps)) erros.push(`${k} ${en}: longe demais sem aviso, ${JSON.stringify(t)}`);
      console.log(k, en, era.nivel, Math.round(era.dps));
    }
    assert.ok(feitas > 0 || quais.length < 3); assert.deepEqual(erros, []);
  } finally { a.desliga(); f.fecha(); rmSync(dir, { recursive: true, force: true }); }
});
