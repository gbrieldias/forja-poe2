// Trabalhador de ferramentas/matriz.mjs: recebe os nomes das builds e escreve uma linha de JSON por build.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Compras } from '../shared/tipos';
import { mercado } from '../main/src/prices/mercado';
import { melhores } from '../main/src/trade/busca';
import { gunzipSync } from 'node:zlib';
import { Forja } from '../main/src/builds/forja';
import { decodifica } from '../main/src/pob/build-xml';
import { Ajudante } from '../main/src/pob/ajudante';
import { abreGemas } from '../main/src/pob/gemas';
import { abreAtributos } from '../main/src/trade/atributos';
import { abreCategorias } from '../main/src/trade/categorias';
import { OBJETIVOS, pontos } from '../shared/objetivos';
import type { Conta } from '../shared/tipos';

const dados = path.resolve('dados'), builds = JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>;
abreGemas(dados); abreAtributos(dados); abreCategorias(dados);
/** Só para o relatório: que tipo de build é, pelos números do Path of Building. */
function estilo(c: Conta, skill: string): string[] {
  const s = Object.values(c.tipos).reduce((a, b) => a + b, 0), l = Object.entries(c.tipos).filter(([, v]) => v > s * 0.25).map(([k]) => ({ Physical: 'físico', Fire: 'fogo', Cold: 'frio', Lightning: 'raio', Chaos: 'caos' })[k] ?? k);
  if (c.lacaio) l.push('lacaio');
  if (/Totem/.test(skill)) l.push('totem');
  if (c.modo === 'dot' || (c.of['TotalDotDPS'] ?? 0) > c.dps * 0.3) l.push('dano contínuo');
  for (const [k, n] of [['BleedDPS', 'sangramento'], ['PoisonDPS', 'veneno'], ['IgniteDPS', 'ignição']]) if ((c.of[k] ?? 0) > c.dps * 0.05) l.push(n);
  l.push((c.of['CritChance'] ?? 0) > 25 ? 'crítico' : 'sem crítico');
  if ((c.ficha['EnergyShield'] ?? 0) > (c.ficha['Life'] ?? 0)) l.push('escudo de energia');
  return l;
}
/** "b33-sem" é a mesma build sem nenhuma gema: o caso de quem só dá suporte ou acabou de criar o personagem. */
const texto = (id: string): string => (id.endsWith('-sem') ? decodifica(builds[id.slice(0, -4)]).replace(/<Skill\b[^>]*\/>|<Skill\b[\s\S]*?<\/Skill>/g, '') : builds[id]);
/** Uma consulta por processo: a liga com preços hoje. */
const liga = mercado('').then((m) => m.liga);
async function uma(id: string): Promise<void> {
  const pasta = mkdtempSync(path.join(tmpdir(), 'forja-m-')), a = new Ajudante('ajudante/target/release/forja-ajudante.exe', '--motor', dados, path.join(pasta, 'log'), 60_000);
  const f = new Forja({ dados, usuario: pasta, documentos: pasta, versao: 'matriz' }, a, a), erros: string[] = [];
  const quer = (ok: unknown, t: string) => { if (!ok) erros.push(t); };
  const o = { id, quem: '', skill: '', estilo: [] as string[], dps: 0, pecas: 0, atributos: 0, raras: 0, unicos: 0, rage: 0, resist: 0, semResist: 0, salta: 0, objetivos: 0, erros };
  try {
    const p = new Promise<void>((ok) => { const v = () => { const e = f.estado(); if (!e.calculando && (e.resumo || e.erro)) { f.off('muda', v); ok(); } }; f.on('muda', v); });
    await f.importa(texto(id)); await p;
    const e = f.estado(), r = e.resumo;
    if (!r?.conta) throw new Error(e.erro || 'sem conta');
    const nome = r.skills.find((s) => s.id === r.usar)?.pt ?? 'sem habilidade de dano';
    Object.assign(o, { quem: r.asc || r.classe, skill: nome, estilo: estilo(r.conta, r.usar ?? ''), dps: Math.round(r.conta.dps) });
    const nivel = r.nivel ?? 90, uteis = new Set<string>(), temArma = Object.keys(r.pecas).some((k) => k.startsWith('Weapon')); let armas = 0;
    for (const [slot, x] of Object.entries(r.pecas)) {
      if (/Set 3|Flask|Charm/.test(slot)) continue;
      o.pecas++;
      const at = await f.atual(slot);
      const c = await f.compara({ raw: at.raw!, slots: [slot] });
      quer(c.op.length === 1 && Object.keys(c.op[0].veredito.medidas).length === 0, `${slot}: a própria peça mudou ${JSON.stringify(c.op[0]?.veredito.medidas)}`);
      const pr = await f.preco(at.raw!);
      quer(pr.item && (pr.item.categoria || pr.porBase), `${slot}: sem categoria no site (${x.base})`);
      quer(pr.numeros.length || pr.props.length || pr.linhas.length, `${slot}: nada para procurar`);
      if (x.rar !== 'UNIQUE') { const k = await f.craft(at.raw!); quer(k.usados.Prefix <= k.limite.Prefix && k.usados.Suffix <= k.limite.Suffix, `${slot}: ${k.usados.Prefix}/${k.limite.Prefix} prefixos e ${k.usados.Suffix}/${k.limite.Suffix} sufixos (${x.linhas.map((l) => l.t).join(' | ')})`); }
      // o conjunto de armas que não está em uso não muda a conta desta habilidade
      const l = await f.rende(slot, nivel); o.atributos += l.length;
      if (slot.startsWith('Weapon')) armas = Math.max(armas, l.length);
      else quer(l.length > 3, `${slot}: só ${l.length} atributos mudam alguma coisa`);
      for (const y of l) for (const [m, v] of Object.entries(y.v)) quer(Number.isFinite(v), `${slot}: ${y.t} ${m} ${v}`);
      for (const ob of OBJETIVOS) if (l.some((y) => pontos(y.v, { ...ob, minimos: {} }) > 0.1)) {
        uteis.add(ob.id);
        const pd = { slot, categoria: pr.item!.categoria!, teto: 0, moeda: 'divine', nivel: Math.min(100, nivel), objetivo: { id: ob.id, pesos: ob.pesos, minimos: {} }, liga: 'Standard', ilvl_min: 0, sem_corrompido: true, exige: [], fora: [], ganho: 3 };
        // a busca completa monta e calcula uma peça; nos outros objetivos basta conferir os pesos
        const k = await (async () => (ob.id === 'equilibrio' ? f.busca(pd) : { link: melhores(pd, l) }))().catch((x: Error) => { if (!/objetivo/.test(x.message)) erros.push(`${slot} ${ob.id}: ${x.message}`); return null; });
        if (k) { const q = JSON.parse(gunzipSync(Buffer.from(k.link.split('/').pop()!, 'base64url')).toString()) as { stats: { filters: { value: { weight: number } }[] }[] }; quer(q.stats[0].filters.length && q.stats[0].filters.every((z) => z.value.weight > 0), `${slot} ${ob.id}: peso inválido`); }
      }
    }
    for (const slot of Object.keys(r.pecas).filter((k) => /^(Weapon 1|Helmet|Ring 1|Belt)$/.test(k))) {
      const k = await f.rara({ slot, nivel, ganho: 3, exige: [], fora: [] });
      if (!k) continue;
      const n = (t: string) => k.linhas.filter((y) => y.tipo === t).length;
      quer(Number.isFinite(k.ganho) && Number.isFinite(k.empate) && n('Prefix') <= 3 && n('Suffix') <= 3, `${slot}: rara sugerida inválida, ${k.ganho} ${k.empate}`);
      const nao = k.c.item.naoLidas.filter((y) => k.linhas.some((z) => z.t.includes(y)));
      quer(nao.length === 0 && k.c.item.linhas.length >= k.linhas.length, `${slot}: o Path of Building não leu a rara sugerida (${nao.join('; ')})`);
      o.raras++;
      // o que a Forja sugere não pode derrubar resistência, a não ser que nem o melhor tier dê conta, e aí ela mesma reprova
      const [x, y] = [k.c.antes.ficha, k.c.op[0].novo.ficha], cai = ['FireResist', 'ColdResist', 'LightningResist'].filter((z) => (y[z] ?? 0) < Math.min(75, x[z] ?? 0));
      quer(cai.length === 0 || k.c.op[0].veredito.selo === 'Minimo' || k.c.op[0].veredito.selo === 'Incompativel', `${slot}: rara sugerida derruba ${cai.join(', ')}`);
      if (k.resist.length) o.resist += k.resist.length;
      if (cai.length) o.semResist++;
    }
    f.mudaAjustes({ liga: await liga });
    const slotU = r.pecas.Helmet ? 'Helmet' : Object.keys(r.pecas)[0];
    if (slotU) {
      const us = await (f as unknown as { compras(a: object): Promise<Compras> }).compras({ slot: slotU, teto: 0, moeda: 'divine', nivel: Math.min(100, nivel) });
      o.unicos = us.testados;
      quer(us.testados > 5, `${slotU}: só ${us.testados} únicos calculados`);
      for (const y of us.itens) quer(y.media.divine > 0 && y.c.op[0].veredito.pontos >= 0.1 && !y.c.op[0].veredito.quebra.length, `${slotU}: ${y.c.item.nome} não devia estar na lista`);
    }
    // a Rage que dá o DPS lido tem que ser achada de volta, sem e com ela
    const g = r.estados?.find((y) => y.id === 'rage'), alvo = r.skills.find((y) => y.id === r.usar);
    if (g && alvo && r.conta.jogo?.comRage && r.conta.jogo.comRage > r.conta.jogo.semRage! * 1.02) {
      const le = async (dps: number) => f.identifica([{ nome: '', en: alvo.gema, suporte: false, certeza: 3, valores: { dps, nivel: alvo.nivel }, suportes: [] }]);
      const fim = () => new Promise<void>((ok) => { const v = () => { if (!f.estado().calculando) { f.off('muda', v); ok(); } }; f.on('muda', v); v(); });
      const era = g.atual, exato = r.conta.modo === 'dps';
      const cheia = await le(r.conta.jogo.comRage); await fim();
      if (!exato) quer(cheia == null, 'Rage identificada numa habilidade sem DPS na tela'); else {
      quer(cheia?.rage === g.max && f.estado().resumo?.estados?.find((y) => y.id === 'rage')?.atual === g.max, `Rage cheia lida como ${cheia?.rage} de ${g.max}`);
      const meio = await le((r.conta.jogo.comRage + r.conta.jogo.semRage!) / 2); await fim();
      quer(meio && (meio.rage == null || Math.abs(meio.conta! / meio.lido - 1) <= 0.015), `Rage pela metade lida como ${meio?.rage} de ${g.max}`);
      if (meio?.rage == null) o.salta = 1;
      const longe = await le(r.conta.jogo.comRage * 1.4); quer(longe && longe.rage == null, 'número que a Rage não explica virou Rage');
      const volta = await le(r.conta.jogo.semRage!); await fim(); quer(volta?.rage === 0, `sem Rage lida como ${volta?.rage}`); }
      if (f.estado().resumo?.estados?.find((y) => y.id === 'rage')?.atual !== era) { f.ajusta({ combate: { rage: era } }); await fim(); }
      o.rage = g.max;
    }
    o.objetivos = uteis.size;
    quer(!temArma || armas > 3 || !r.conta.dps, 'nenhum dos conjuntos de armas muda a conta');
    // quem já está no limite das três resistências não ganha com mais; quem tem Chaos Inoculation não ganha com vida
    for (const ob of ['equilibrio', 'sobrevivencia', ...((r.conta.ficha['Life'] ?? 0) > 1 ? ['vida'] : []), ...(r.conta.dps > 0 ? ['dano'] : [])]) quer(uteis.has(ob), `nenhum atributo melhora o objetivo ${ob}`);
    // busca de itens: raridade em anel e amuleto, movimento na bota
    if (Object.keys(r.pecas).some((k) => /^(Ring|Amulet)/.test(k))) quer(uteis.has('raridade'), 'nenhum atributo aumenta a raridade de itens');
    if (r.pecas.Boots) quer(uteis.has('movimento'), 'nenhum atributo aumenta o movimento');
    const ps = await f.passos();
    quer(ps.length > 8, `só ${ps.length} aumentos mudam a conta`);
    if (r.conta.dps > 0) quer(ps.some((y) => (y.v.dps ?? 0) > 0), 'nenhum aumento comum sobe o dano');
    const fim = await new Promise<number>((ok) => { const v = () => { const z = f.estado(); if (!z.calculando) { f.off('muda', v); ok(z.resumo?.conta?.dps ?? -1); } }; f.on('muda', v); f.ajusta({ cenario: 'build' }); });
    quer(Math.abs(fim - r.conta.dps) <= r.conta.dps * 1e-9, `medir mudou a build: ${r.conta.dps} e ${fim}`);
  } catch (e) { erros.push((e as Error).message); }
  a.desliga(); f.fecha(); rmSync(pasta, { recursive: true, force: true });
  console.log(JSON.stringify(o));
}
void (async () => { for (const id of process.argv.slice(2)) await uma(id); process.exit(0); })();
