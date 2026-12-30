// Descobre o que melhora um espaço da build e transforma isso em pesquisas. A ordem: o que a build perde sem a peça, o que a nova precisa trazer,
// quanto cada atributo possível rende nesta build, a melhor peça que dá para montar, e só então o que pedir ao site.
// A peça em uso é a referência da comparação. Um atributo dela só entra numa pesquisa quando rende nesta build ou quando a pessoa pede para manter.
import { type EtapaAnalise, etapaDe, type Marco } from '../../../shared/andamento';
import { classifica, exigencias, falta, faltaToda, ganhoDe, lugarDe, mediaDe, REGRAS } from '../../../shared/otimiza';
import { diagnostica, gargalo } from '../../../shared/diagnostico';
import { pontos, variacoes } from '../../../shared/objetivos';
import type { AnaliseSlot, BaseMedida, Comparacao, Conta, Curva, Estrategia, Exigencia, FiltrosMelhora, LinhaBusca, Medidas, MinimosResist, Objetivo, PecaMontada, PlanoBusca } from '../../../shared/tipos';
import { idDeBusca, idsDeBusca } from '../trade/atributos';
import { procura, type Pedida } from '../trade/busca';
import { afina, type Lote } from './pontos';
import { type Otimizador, sorteia, sorteio, totalDe, valores, type Medida1, type Montada, type Pedido } from './otimizador';

/** Número com uma casa para o texto da tela: −4,6. */
const n1 = (v: number): string => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−');

export interface Fonte {
  motor: <T>(op: string, a: Record<string, unknown>) => Promise<T>;
  compara: (raw: string) => Promise<Comparacao>;
  traduz: (l: string[]) => Promise<string[]>;
  /** lança quando a build mudou ou a pessoa saiu */
  segue: () => void;
  diz: (m: Marco) => void;
}
export interface Entrada {
  slot: string; nivel: number; completa: boolean; base: string; categoria: string | null; usada: boolean; objetivo: Objetivo; filtros: FiltrosMelhora; resist: MinimosResist; liga: string;
  /** cotação das moedas na liga: o preço máximo vale em qualquer uma */
  cot?: Record<string, number>;
  /** as linhas da peça em uso como o site as procura, e as que a pessoa quer manter */
  linhas: LinhaBusca[]; mantem: LinhaBusca[];
  minhas: { t: string; pt: string; v: Medidas }[];
  /** o que a peça precisa trazer de sobra, para outra troca poder acontecer */
  mais?: Record<string, number>;
  /** mais atributos medidos em vários valores */ fundo?: boolean;
}
export interface BaseCrua { nome: string; pt: string; tipo: string; sub?: string; nivel: number; raw: string; categoria: string | null; ligada: boolean; muda: object }
interface VariasCru { antes: Conta; l: { erro?: string; muda: object; desligada?: string; nivel: number; suportes: number; arma?: number }[] }
type Avaliada = { c: Conta; arma: number } | null;
/** O peso de cada atributo. `g`: o ganho dele no valor medido. */
interface Peso { h: string; id: string; g: number; peso: number; t: string; pt: string; v: Medidas; especial: boolean }

const AMOSTRA = 36;
/** quantos atributos cabem numa consulta do site, com folga para o que é exigido */
const NO_SITE = 26;
const l1 = <T>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
export const junta = (antes: Conta, muda: object): Conta => { const m = muda as Partial<Conta>; return { ...antes, ...m, ficha: { ...antes.ficha, ...(Array.isArray(m.ficha) ? {} : m.ficha) }, of: { ...antes.of, ...(Array.isArray(m.of) ? {} : m.of) } }; };

/** Quanto cada atributo vale por unidade. Medido em mais de uma peça, vale a média: o primeiro ponto de uma defesa rende mais que o último, e a peça à venda está no meio. */
export function pesos(sondas: Medida1[][], o: Objetivo, fora: string[] = [], todos = false): Peso[] {
  const soma = new Map<string, Peso & { n: number }>();
  for (const s of sondas) {
    const nesta = new Map<string, Peso>();
    for (const m of s) {
      if (m.ids.length !== 1 || fora.includes(m.ids[0])) continue;
      const g = pontos(m.v, o), id = idDeBusca(m.ids[0], !!m.especial); if (!id) continue;
      if (g > (nesta.get(m.ids[0])?.g ?? (todos ? -Infinity : 0))) nesta.set(m.ids[0], { h: m.ids[0], id, g, peso: g / mediaDe(m.t), t: m.t, pt: m.pt, v: m.v, especial: !!m.especial });
    }
    for (const [h, x] of nesta) { const y = soma.get(h); if (y) { y.g += x.g; y.peso += x.peso; } else soma.set(h, { ...x, n: 0 }); }
  }
  return [...soma.values()].map(({ n: _, ...x }) => ({ ...x, g: x.g / sondas.length, peso: x.peso / sondas.length })).filter((x) => todos || x.g > 0.1).sort((a, b) => b.g - a.g).slice(0, todos ? undefined : NO_SITE);
}
/** O jeito da curva: reta, com retorno que cai, que para num limite, ou que salta num ponto. */
export function formaDe(l: { v: number; g: number }[]): Pick<Curva, 'tipo' | 'em'> {
  const p = [{ v: 0, g: 0 }, ...l.filter((x) => x.v > 0)], s = p.slice(1).map((x, i) => ({ v: x.v, de: p[i].v, i: (x.g - p[i].g) / Math.max(1e-9, x.v - p[i].v), d: x.g - p[i].g })), topo = p.at(-1)!.g, um = s[0]?.i ?? 0;
  for (let i = 1; i < s.length; i++) { const antes = p[i].g / Math.max(1e-9, p[i].v); if (s[i].d >= 1 && s[i].i > Math.max(antes, 0) * 3 && s[i].d > topo * 0.3) return { tipo: 'salta', em: s[i].v }; }
  if (um <= 0 || topo <= 0.1) return { tipo: 'reta' };
  const fim = s.findIndex((_, i) => i > 0 && s.slice(i).every((x) => x.i < um * 0.05)); if (fim > 0) return { tipo: 'para', em: s[fim].de };
  return { tipo: s.at(-1)!.i < um * 0.6 ? 'cai' : 'reta' };
}
/** Pontos que o site daria à peça. */
const soma = (p: Peso[], v: Record<string, number>): number => p.reduce((s, x) => s + x.peso * (v[x.h] ?? 0), 0);
/**
 * A partir de quantos pontos uma peça melhora a build. A soma do site é uma reta, e a conta de verdade não é: raras sorteadas, calculadas inteiras,
 * dizem onde a reta costuma passar pelo ganho pedido. Uma folga do tamanho do erro dela evita esconder peça boa.
 */
export function calibra(l: { s: number; g: number }[], ganho: number): { n: number; r: number; min: number } | null {
  const n = l.length; if (n < 8) return null;
  const ms = l.reduce((a, x) => a + x.s, 0) / n, mg = l.reduce((a, x) => a + x.g, 0) / n, sg = l.reduce((a, x) => a + (x.s - ms) * (x.g - mg), 0), ss = l.reduce((a, x) => a + (x.s - ms) ** 2, 0), gg = l.reduce((a, x) => a + (x.g - mg) ** 2, 0);
  if (ss < 1e-9 || gg < 1e-9 || sg <= 0) return null;
  const b = sg / ss, erro = Math.sqrt(l.reduce((a, x) => a + (x.g - mg - b * (x.s - ms)) ** 2, 0) / n);
  return { n, r: sg / Math.sqrt(ss * gg), min: Math.max(0.1, ms + (ganho - mg - erro) / b) };
}

export async function analisa(e: Entrada, f: Fonte, ot: Otimizador, antes: Conta): Promise<AnaliseSlot> {
  const diz = (id: EtapaAnalise): void => f.diz(etapaDe(id, e.completa));
  const t0 = Date.now(), n0 = ot.sondas, o = e.objetivo, filtro = e.filtros, lugar = lugarDe(filtro, e.slot), regras = filtro.regras ?? REGRAS;
  diz('sem');
  const s0 = await f.motor<{ antes: Conta; novo: Conta; perde: unknown }>('sem', { slot: e.slot });
  diz('bases');
  const cru = await f.motor<{ antes: Conta; l: BaseCrua[] }>('bases', { slot: e.slot, nivel: e.nivel }), nota = (c: Conta, x: Exigencia[]) => ({ falta: faltaToda(x, c), g: ganhoDe(antes, c, o) });
  const bases = l1<BaseCrua>(cru.l).filter((b) => b.ligada && b.categoria === e.categoria && (!regras.mesmaBase || b.nome === e.base)).map((b) => ({ ...b, c: junta(antes, b.muda) }));
  if (!bases.length) throw new Error(regras.mesmaBase ? 'A base da peça em uso não aceita atributos sorteados, então não existe rara nela. Desmarque "Manter a mesma base" para ver as outras.' : 'Nenhuma base deste espaço funciona com a habilidade escolhida.');
  // sem peça igual à em uso (um único de base própria, por exemplo), vale a melhor base lisa
  const ordem = [...bases].sort((a, b) => nota(b.c, []).g - nota(a.c, []).g || b.nivel - a.nivel), minha = bases.find((b) => b.nome === e.base) ?? ordem[0];
  const exigeEm = (c: Conta) => exigencias(antes, c, regras, e.resist, o, e.mais), exige = exigeEm(minha.c);
  diz('medir');
  const liso = await ot.sonda(e.slot, minha.raw), acha = (h: string) => liso.l.find((m) => m.ids.length === 1 && m.ids[0] === h);
  const fixos = e.mantem.filter((x) => !/^(implicit|enchant|rune|skill)/.test(x.ids[0] ?? '')).map((x) => { const m = acha(x.id); return { linhas: [x.t], tipo: m?.tipo ?? ('Suffix' as const), familia: m?.familia ?? x.id }; });
  const pedido = (b: { raw: string; c: Conta }, ob: Objetivo, mais: Partial<Pedido> = {}): Pedido => ({ slot: e.slot, base: b.raw, antes, o: ob, exige: b === minha ? exige : exigeEm(b.c), quer: lugar.exige, fora: lugar.fora, mantem: fixos, rapido: true, ...mais });
  /** O mesmo atributo do pior tier ao melhor, em cima da peça com o obrigatório coberto. */
  const mede = async (l: Medida1[], hs: string[], de: string): Promise<Curva[]> => {
    const ms = hs.flatMap((h) => l.find((x) => x.ids.length === 1 && x.ids[0] === h && !x.especial && x.tiers.length > 1 && !x.t.includes(' / ')) ?? []), textos = ms.map((x) => { const t = x.tiers, n = t.length, q = [t[n - 1].min, ...[0.75, 0.5, 0.25].map((k) => t[Math.round((n - 1) * k)].min), t[0].min, t[0].max]; return q.filter((y, i) => q.indexOf(y) === i); });
    const cs = await varias([de, ...textos.flat().map((x) => `${de}\n${x}`)]), zero = cs[0]; if (!zero) return [];
    const g0 = ganhoDe(antes, zero.c, o); let i = 1;
    return ms.flatMap((x, k) => { const p = textos[k].flatMap((t) => { const c = cs[i++]; return c ? [{ v: mediaDe(t), g: ganhoDe(antes, c.c, o) - g0 }] : []; }).sort((a, b) => a.v - b.v); return p.length > 2 ? [{ t: x.t, pt: x.t, ids: x.ids[0], pontos: p, ...formaDe(p) }] : []; });
  };
  const varias = async (l: string[]): Promise<Avaliada[]> => { f.segue(); const r = await f.motor<VariasCru>('varias', { slot: e.slot, l }); return l1<VariasCru['l'][number]>(r.l).map((x) => (x.erro ? null : { c: { ...junta(r.antes, x.muda), nivel: x.nivel, suportes: x.suportes, desligada: x.desligada }, arma: x.arma ?? 0 })); };
  diz('montar');
  const p0 = pedido(minha, o), m = await ot.monta(p0), coberta = await ot.sonda(e.slot, ot.coberta(m, p0, liso));
  // os mesmos atributos no tier do meio e com o valor mais alto: entre as duas estão as peças que existem
  const nivelDe = (x: Montada, qual: (t: { min: string; max: string }[], m: Medida1) => string) => x.usa.map((y) => ({ ...y, linhas: qual(y.m.tiers, y.m).split(' / ') }));
  // com valor mínimo pedido, o tier do meio não pode ficar abaixo dele: os tiers vêm do melhor para o pior
  const noMeio = (t: { min: string; max: string }[], x: Medida1): string => { const i = Math.floor(t.length / 2), q = x.ids.length === 1 ? lugar.exigeMin?.[x.ids[0]] : undefined; if (q == null || mediaDe(t[i].min) >= q) return t[i].min; return ([...t.slice(0, i)].reverse().find((y) => mediaDe(y.min) >= q) ?? t[0]).min; };
  const meio = nivelDe(m, noMeio), alto = nivelDe(m, (t) => t[0].max), cola = (b: string, l: { linhas: string[] }[]) => [b, ...fixos.flatMap((x) => x.linhas), ...l.flatMap((x) => x.linhas)].join('\n');
  const mostra = async (raw: string, l: { m: Medida1; linhas: string[] }[], b: { nome: string; pt: string }): Promise<PecaMontada> => {
    const c = await f.compara(raw), v = c.op[0].veredito;
    return { linhas: [...fixos.map((x) => ({ t: x.linhas[0], pt: '', tipo: x.tipo, ids: [] as string[] })), ...l.map((x) => ({ t: x.linhas.join(' / '), pt: '', tipo: x.m.tipo, ids: x.m.ids }))], base: b.nome, basePt: b.pt, ganho: v.pontos, v: v.medidas, quebra: v.quebra, alertas: v.alertas, raw };
  };
  const melhor = m.usa.length || fixos.length ? await mostra(m.raw, m.usa, minha) : null, viavel = melhor ? await mostra(cola(minha.raw, meio), meio, minha) : null, noTopo = melhor ? (await varias([cola(minha.raw, alto)]))[0] : null;
  const topo = noTopo ? ganhoDe(antes, noTopo.c, o) : -Infinity;

  // ---- raras sorteadas: a régua entre os pontos do site e a conta de verdade
  diz('conferir');
  const r = sorteio(20), linhasDe = sorteia(liso.l, AMOSTRA, r, 3), provas = [...linhasDe.map((l) => [minha.raw, ...l].join('\n')), ...(melhor ? [m.raw, cola(minha.raw, meio)] : [])], contas = await varias(provas), vs = provas.map((x) => valores(x, liso.l));
  const regua = (p: Peso[], ob: Objetivo, ganho: number) => calibra(contas.flatMap((x, i) => (x ? [{ s: soma(p, vs[i]), g: ganhoDe(antes, x.c, ob) }] : [])), ganho);
  // as raras que ficariam no topo da pesquisa acertam os pesos: é nelas que os atributos aparecem juntos
  diz('pesos');
  const pede = exige.filter((x) => x.busca && x.falta > 0), muitas = sorteia(liso.l, 12_000, sorteio(41)).map((l) => [minha.raw, ...l].join('\n')).filter((t) => pede.every((x) => totalDe(t, x.busca!) >= x.falta)).slice(0, 3000), feitas = new Map<number, Conta | null>();
  const lote: Lote = { valores: muitas.map((x) => valores(x, liso.l)), calcula: async (i) => { const n = i.filter((k) => !feitas.has(k)); if (n.length) (await varias(n.map((k) => muitas[k]))).forEach((x, k) => feitas.set(n[k], x && !x.c.desligada && faltaToda(exige, x.c) < 1e-6 ? x.c : null)); return i.map((k) => feitas.get(k)!); } };
  const acerta = async (sondas: Medida1[][], ob: Objetivo): Promise<Peso[]> => {
    const l = pesos(sondas, ob, lugar.fora, true).map((x) => ({ ...x, em: mediaDe(x.t) })).filter((x) => x.em > 0); if (!l.length) return [];
    const r1 = await afina(l.map((x) => ({ h: x.h, em: x.em, g: x.peso * x.em })), lote, (c) => ganhoDe(antes, c, ob), NO_SITE);
    return l.map(({ em, ...x }, i) => ({ ...x, g: r1.g[i], peso: r1.g[i] / em })).filter((x) => x.g > 0.1).sort((a, b) => b.g - a.g);
  };
  const cheia = e.completa ? await ot.cheia(p0, m) : null, w = await acerta(cheia ? [coberta.l, cheia] : [coberta.l], o), prova = regua(w, o, filtro.ganho);

  // ---- pesquisas
  const planos: PlanoBusca[] = [], deixadas: AnaliseSlot['deixadas'] = [], vistos = new Map<string, string>();
  // o mínimo e a sobra da mesma resistência viram um filtro só, o maior
  const totais = (ex: Exigencia[][]) => (ex[0] ?? []).flatMap((x, i) => { const min = Math.ceil(Math.min(...ex.map((l) => l[i].falta))); return x.busca && min > 0 ? [{ id: x.busca, min, nome: x.nome, un: x.un }] : []; }).filter((x, i, l) => !l.some((y, j) => y.id === x.id && (y.min > x.min || (y.min === x.min && j < i))));
  const deTodas = totais(bases.map((b) => exigeEm(b.c)));
  const comum: Omit<Pedida, 'pesos' | 'min' | 'arma' | 'totais' | 'grupos'> = {
    liga: e.liga, categoria: e.categoria ?? '', nivel: e.nivel, ilvl: lugar.ilvl, semCorrompido: lugar.semCorrompido, teto: filtro.teto, moeda: filtro.moeda, cot: e.cot, ...(regras.mesmaBase ? { base: e.base } : {}),
    exige: [...lugar.exige.flatMap((h) => { const ids = idsDeBusca(h), min = lugar.exigeMin?.[h]; return ids.length ? [{ ids, ...(min != null ? { min } : {}) }] : []; }), ...e.mantem.map((x) => ({ ids: x.ids }))],
  };
  /** nem a melhor peça com o que a pessoa pediu chega ao ganho mínimo: exigir os pontos dele não traria anúncio nenhum */
  const pedeDemais = lugar.exige.length > 0 && topo < filtro.ganho;
  const pts = new Map(liso.l.map((x) => [x.ids.join(), x.pt || x.t]));
  /** o dano da própria arma multiplica o resto, e a soma do site não vê a base: entre as raras sorteadas que melhoram, a de menor DPS dá o piso */
  const armaMin = (p: Peso[], ob: Objetivo): number => {
    if (!p.slice(0, 6).some((x) => /^\d+% increased Physical Damage$|^Adds .+ Damage$/i.test(x.t))) return 0;
    const boas = contas.flatMap((x) => (x && x.arma > 0 && ganhoDe(antes, x.c, ob) >= filtro.ganho ? [x.arma] : []));
    return boas.length ? Math.floor(Math.min(...boas) * 0.9) : 0;
  };
  const poe = (id: Estrategia, nome: string, porque: string, ob: Objetivo, p: Peso[], ganho: number, geral: number, v: Medidas, mais: Partial<Pick<Pedida, 'base' | 'grupos' | 'totais' | 'exige'>> & { min?: number; textos?: string[] } = {}) => {
    if (!e.categoria) return;
    if (!p.length && !comum.exige.length && !mais.exige?.length && !mais.grupos?.length) { deixadas.push({ nome, porque: 'Nenhum atributo possível aqui mexe no que ela procura.' }); return; }
    const { textos = [], min, ...q } = mais, tot = q.totais ?? deTodas.map(({ id: i, min: k }) => ({ id: i, min: k })), pd: Pedida = { ...comum, ...q, pesos: p.map((x) => ({ id: x.id, peso: x.peso })), min: min ?? (pedeDemais ? 0.1 : regua(p, ob, filtro.ganho)?.min ?? 0.1), arma: armaMin(p, ob), totais: tot, exige: [...comum.exige, ...(q.exige ?? [])], grupos: q.grupos ?? [] };
    // duas estratégias que pedem os mesmos atributos na mesma ordem são a mesma pesquisa
    const chave = JSON.stringify([p.slice(0, 8).map((x) => x.id), pd.totais, pd.exige, pd.grupos, pd.base]), igual = vistos.get(chave);
    if (igual) { deixadas.push({ nome, porque: `Pediria o mesmo que "${igual}".` }); return; }
    vistos.set(chave, nome);
    const { link, usados } = procura(pd);
    planos.push({
      id, nome, porque, link, ganho, geral, v, ...(pd.base ? { base: pd.base } : {}), pesos: p.slice(0, usados).map((x) => ({ ids: x.h, pt: x.pt || x.t, peso: x.peso })),
      filtros: [...deTodas.filter((x) => tot.some((y) => y.id === x.id)).map((x) => `${x.nome}: pelo menos ${x.min}${x.un}, porque a build ficaria sem isso`), ...lugar.exige.map((h) => `${pts.get(h) ?? 'Atributo pedido'}: obrigatório${lugar.exigeMin?.[h] != null ? `, a partir de ${n1(lugar.exigeMin[h])}` : ''}, você pediu`), ...e.mantem.map((x) => `${x.pt || x.t}: mantido, você pediu`), ...textos,
        ...(usados ? [`Soma de pontos a partir de ${n1(pd.min)}, com ${usados} atributos`] : []), ...(pd.arma ? [`DPS da arma a partir de ${pd.arma}`] : []), ...(pd.base ? [`Só ${bases.find((b) => b.nome === pd.base)?.pt ?? pd.base}`] : []), `Para o nível ${e.nivel}`, ...(filtro.teto > 0 ? [`Até ${filtro.teto} ${filtro.moeda}`] : []), ...(lugar.semCorrompido ? ['Sem corrompidos'] : [])],
    });
  };
  const ganhoM = melhor?.ganho ?? 0, util = topo >= filtro.ganho;
  if (util || comum.exige.length) poe('forja', 'Recomendada pela Forja', 'Cada atributo pesa o que rende nesta build, para o objetivo escolhido.', o, w, ganhoM, ganhoM, melhor?.v ?? {});
  else deixadas.push({ nome: 'Recomendada pela Forja', porque: `Nem uma rara com os melhores atributos e o valor mais alto de cada um chega a ${filtro.ganho}% de ganho.` });
  const liga: AnaliseSlot['bases'] = [{ nome: minha.nome, pt: minha.pt, sub: minha.sub ?? '', nivel: minha.nivel, liso: ganhoDe(antes, minha.c, o), ganho: ganhoM, minha: minha.nome === e.base }];
  let curvas: AnaliseSlot['curvas'], sinergias: AnaliseSlot['sinergias'] = [], semRestricao: number | null = null;
  if (e.completa) {
    // D: a menor peça que já resolve. Menos atributos exigidos, mais anúncios e preço menor
    if (melhor && util) {
      const pre = meio.map((_, i) => meio.slice(0, i + 1)), cs = await varias(pre.map((l) => cola(minha.raw, l))), i = cs.findIndex((x) => x && faltaToda(exige, x.c) < 1e-6 && !x.c.desligada && ganhoDe(antes, x.c, o) >= filtro.ganho);
      const usa = i < 0 ? [] : pre[i], l = usa.flatMap((x) => { const id = x.m.ids.length === 1 ? idDeBusca(x.m.ids[0]) : ''; return id ? [{ ids: [id], min: Math.floor(mediaDe(x.linhas[0])), t: x.linhas[0], h: x.m.ids[0] }] : []; });
      if (l.length && l.length < 6) poe('custo', 'Mais barata que já resolve', `Só ${l.length === 1 ? 'o atributo que já dá' : `os ${l.length} atributos que já dão`} o ganho pedido, com valores do meio. O site mostra as mais baratas primeiro.`, o, w, ganhoDe(antes, cs[i]!.c, o), ganhoDe(antes, cs[i]!.c, o), variacoes(antes, cs[i]!.c), { exige: l.filter((x) => !lugar.exige.includes(x.h)).map(({ ids, min }) => ({ ids, min })), min: 0.1, textos: l.filter((x) => !lugar.exige.includes(x.h)).map((x) => `${pts.get(x.h) ?? x.t}: a partir de ${x.min}`) });
      else deixadas.push({ nome: 'Mais barata que já resolve', porque: 'Com valores do meio, a peça só passa do ganho pedido com todos os atributos.' });
    }
    // A e B: um lado só. Quem avalia o resto é a conta da peça inteira, quando o anúncio chega
    diz('lados');
    for (const [id, nome, porque, pz] of [['ofensiva', 'Mais dano', 'Só o dano conta pontos.', { dps: 1 }], ['defensiva', 'Mais defesa', 'Só a vida efetiva e o maior golpe contam pontos.', { ehp: 1, golpe: 1 }]] as const) {
      const ob: Objetivo = { id, pesos: pz, minimos: {} };
      if (id === 'ofensiva' && !(antes.dps > 0)) { deixadas.push({ nome, porque: 'Esta build não tem habilidade de dano na conta.' }); continue; }
      const x = await ot.monta(pedido(minha, ob));
      if (x.ganho < filtro.ganho) { deixadas.push({ nome, porque: `A melhor rara possível muda ${n1(x.ganho)}% nisso.` }); continue; }
      poe(id, nome, porque, ob, await acerta([(await ot.sonda(e.slot, ot.coberta(x, pedido(minha, ob), liso))).l], ob), x.ganho, ganhoDe(antes, x.c, o), variacoes(antes, x.c));
    }
    // C: os dois lados na mesma peça
    if (util) {
      const lado = (ks: (keyof Medidas)[]) => w.filter((x) => !x.especial && ks.some((k) => (x.v[k] ?? 0) > 0.3)).slice(0, 8).map((x) => ({ id: x.id })), a = lado(['dps']), d = lado(['ehp', 'golpe']);
      if (a.length && d.length) poe('equilibrio', 'Dano e defesa juntos', 'Exige pelo menos um atributo bom de cada lado, para a soma não vir toda de um só.', o, w, ganhoM, ganhoM, melhor?.v ?? {}, { grupos: [{ min: 1, l: a }, { min: 1, l: d }], textos: ['Pelo menos um atributo que aumenta o dano', 'Pelo menos um atributo que aumenta a defesa'] });
      else deixadas.push({ nome: 'Dano e defesa juntos', porque: a.length ? 'Nenhum atributo daqui aumenta a defesa.' : 'Nenhum atributo daqui aumenta o dano.' });
    }
    // E: outras bases. De armadura, uma por tipo de defesa; de arma e joia, as que rendem mais lisas
    if (!regras.mesmaBase) {
      diz('outras');
      const ja = new Set([minha.sub ? minha.sub : minha.nome]), outras: typeof bases = [];
      for (const b of ordem) { const k = b.sub ? b.sub : b.nome; if (ja.has(k) || outras.length >= 2) continue; ja.add(k); outras.push(b); }
      let boa: { b: (typeof bases)[number]; x: Montada; pd: Pedido } | null = null;
      for (const b of outras) { const pd = pedido(b, o), x = await ot.monta(pd); liga.push({ nome: b.nome, pt: b.pt, sub: b.sub ?? '', nivel: b.nivel, liso: ganhoDe(antes, b.c, o), ganho: x.falta > 1e-6 ? null : x.ganho, minha: b.nome === e.base }); if (x.falta < 1e-6 && x.ganho > Math.max(ganhoM + 0.5, filtro.ganho) && x.ganho > (boa?.x.ganho ?? -Infinity)) boa = { b, x, pd }; }
      if (boa) { const { b, x, pd } = boa, sl = await ot.sonda(e.slot, b.raw); poe('base', `Outra base: ${b.pt}`, `Na melhor peça possível, esta base rende mais que ${minha.pt}.`, o, pesos([(await ot.sonda(e.slot, ot.coberta(x, pd, sl))).l], o, lugar.fora), x.ganho, x.ganho, variacoes(antes, x.c), { base: b.nome, totais: totais([pd.exige]) }); }
      else deixadas.push({ nome: 'Outra base', porque: outras.length ? `Nenhuma rende mais que ${minha.pt} na melhor peça possível.` : 'Não há outra base que sirva.' });
    }
    // G: pares que rendem juntos mais do que a soma
    diz('juntos');
    const mexe = (x: Medida1) => Math.max(0, ...Object.values(x.v).map((y) => Math.abs(y ?? 0))), sin = await ot.sinergias(p0, ot.coberta(m, p0, liso), mexe); sinergias = sin.l;
    if (sin.par && sinergias[0]) {
      const [a, b] = sin.par, ids = [a, b].map((x) => (x.ids.length === 1 ? idDeBusca(x.ids[0], !!x.especial) : '')), junto = sinergias.find((x) => x.a === a.t && x.b === b.t);
      if (ids.every(Boolean) && junto && util) poe('sinergia', 'Combinação que se multiplica', `Os dois juntos rendem ${n1(junto.junto)}%. Separados, somariam ${n1(junto.soA + junto.soB)}%.`, o, w, ganhoM, ganhoM, melhor?.v ?? {}, { exige: ids.map((x) => ({ ids: [x] })), textos: [a, b].map((x) => `${x.pt || x.t}: obrigatório, faz parte da combinação`) });
      else deixadas.push({ nome: 'Combinação que se multiplica', porque: 'O melhor par inclui um atributo que o site não procura sozinho.' });
    } else deixadas.push({ nome: 'Combinação que se multiplica', porque: 'Nenhum par rende bem mais junto do que separado.' });
    // H: o ponto fraco que o diagnóstico achou
    const fraco = gargalo(diagnostica(antes, e.resist));
    if (!fraco) deixadas.push({ nome: 'Corrigir o ponto fraco', porque: 'A conta não achou ponto fraco que uma peça resolva.' });
    else if (fraco.pede) {
      const cabe = fraco.pede.every((x) => { const t = exige.find((y) => y.busca === x.id); return (t?.falta ?? 0) + x.min <= 90; });
      if (ganhoM <= 0) deixadas.push({ nome: 'Corrigir o ponto fraco', porque: `${fraco.nome}: dá para corrigir aqui, mas a melhor rara possível ainda perde ${n1(Math.abs(ganhoM))}% no resto.` });
      else if (cabe) poe('gargalo', 'Corrigir o ponto fraco', fraco.nome + '.', o, w, ganhoM, ganhoM, melhor?.v ?? {}, { min: 0.1, totais: [...deTodas.filter((x) => !fraco.pede!.some((y) => y.id === x.id)).map(({ id, min }) => ({ id, min })), ...fraco.pede.map((x) => ({ id: x.id, min: x.min + (deTodas.find((y) => y.id === x.id)?.min ?? 0) }))], textos: fraco.pede.map((x) => `O que falta de resistência, mais o que a peça em uso já segura: ${x.min + (deTodas.find((y) => y.id === x.id)?.min ?? 0)}%`) });
      else deixadas.push({ nome: 'Corrigir o ponto fraco', porque: `${fraco.nome}: uma peça só não cobre tudo.` });
    } else if (fraco.foco) {
      const ob: Objetivo = { id: 'gargalo', pesos: fraco.foco, minimos: {} }, x = await ot.monta(pedido(minha, ob));
      if (x.ganho >= 1 && ganhoDe(antes, x.c, o) > 0) poe('gargalo', 'Corrigir o ponto fraco', fraco.nome + '.', ob, pesos([(await ot.sonda(e.slot, ot.coberta(x, pedido(minha, ob), liso))).l], ob, lugar.fora), x.ganho, ganhoDe(antes, x.c, o), variacoes(antes, x.c));
      else deixadas.push({ nome: 'Corrigir o ponto fraco', porque: `${fraco.nome}: ${x.ganho >= 1 ? `uma rara aqui ajudaria nisso, mas perderia ${n1(Math.abs(ganhoDe(antes, x.c, o)))}% no resto.` : 'nenhuma rara deste espaço muda isso.'}` });
    }
    // I: complemento, e nunca a principal
    const iguais = e.linhas.flatMap((x) => { const t = x.ids[0]; return t && !/^(implicit|enchant|rune|skill)/.test(t) ? [{ id: t }] : []; });
    if (iguais.length >= 3 && util) poe('parecida', 'Parecida com a sua', 'Peças com quase os mesmos atributos da que você usa. Serve de comparação: as outras pesquisas não olham para isso.', o, w, ganhoM, ganhoM, melhor?.v ?? {}, { grupos: [{ min: iguais.length - 1, l: iguais }], textos: [`${iguais.length - 1} dos ${iguais.length} atributos da peça em uso`] });
    if (exige.some((x) => x.falta > 0)) {
      diz('restricoes');
      const solto = { ...pedido(minha, o), exige: [], quer: [], mantem: [] }, x = await ot.monta(solto); semRestricao = x.ganho;
      // a peça que não segura a resistência só serve junto com outra que a reponha: quem junta as duas é o Conselheiro
      if (x.ganho >= filtro.ganho && x.ganho - ganhoM >= 2) poe('livre', 'Para trocar junto com outra peça', 'Não exige o que a sua peça segura. Sozinha ela seria reprovada: o Conselheiro procura outra troca que reponha o que faltar.', o, pesos([liso.l, await ot.cheia(solto, x)], o, lugar.fora), x.ganho, x.ganho, variacoes(antes, x.c), { totais: [] });
      else deixadas.push({ nome: 'Para trocar junto com outra peça', porque: 'Deixar as resistências para outra peça quase não aumentaria o ganho aqui.' });
    }
    diz('valores');
    curvas = await mede(coberta.l, w.slice(0, e.fundo ? 12 : 6).map((x) => x.h), ot.coberta(m, p0, liso));
  }

  // ---- o que mostrar
  const cobre = (x: { ids: string[]; familia: string }) => { const y = liso.l.find((z) => z.familia === x.familia && z.ids.join() === x.ids.join()); return !!y && exige.some((q) => q.falta > 0 && falta(q, y.c) < falta(q, liso.antes) - 1e-6); };
  const tenho = new Set(e.linhas.map((x) => x.id)), mods = classifica(liso.l, cheia ?? coberta.l, o, exige, cobre, (x) => x.ids.every((h) => tenho.has(h)));
  const nomes = [...new Set([...[melhor, viavel].flatMap((x) => x?.linhas.map((y) => y.t) ?? []), ...sinergias.flatMap((x) => [x.a, x.b]), ...mods.slice(0, 40).flatMap((x) => [x.de, x.ate]), ...(curvas ?? []).map((x) => x.t)])], partes = [...new Set(nomes.flatMap((x) => x.split(' / ')))], trad = new Map((await f.traduz(partes)).map((x, i) => [partes[i], x])), pt = (t: string) => t.split(' / ').map((x) => trad.get(x) ?? x).join(' / ');
  for (const x of [melhor, viavel]) for (const y of x?.linhas ?? []) y.pt = pt(y.t);
  for (const x of sinergias) { x.a = pt(x.a); x.b = pt(x.b); }
  for (const x of curvas ?? []) x.pt = pt(x.t);
  for (const x of mods.slice(0, 40)) { x.de = pt(x.de); x.ate = pt(x.ate); }
  return {
    slot: e.slot, completa: e.completa, nivel: e.nivel, base: minha.nome, basePt: minha.pt, usada: e.usada, antes, sem: s0.novo, perdeSem: l1<string>(s0.perde), vSem: variacoes(s0.antes, s0.novo), exige, mods, sinergias,
    minhas: e.minhas.map((x) => ({ ...x, ganho: pontos(x.v, o) })).sort((a, b) => b.ganho - a.ganho), melhor, viavel, semRestricao, ...(curvas ? { curvas } : {}), bases: liga as BaseMedida[], planos, deixadas, prova, topo: melhor ? topo : null, contas: contas.length + feitas.size + (ot.sondas - n0) * liso.l.length + bases.length, ms: Date.now() - t0,
  };
}
