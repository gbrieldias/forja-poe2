// Transforma as contas em conselho. Nada aqui usa IA nem sorteio: a mesma build com as mesmas peças dá sempre a mesma frase, e cada frase sai de um número da conta.
import { rotulo } from './constantes';
import { casas, medida } from './objetivos';
import type { AnaliseSlot, Comparacao, Conta, Medida, Objetivo, Regua, Selo } from './tipos';

/** O que se compara entre peças à venda. `dano` e `vida`: variação em %. `divine` nulo: sem preço. `troca`: o que ela piora do que foi pedido. */
export interface Oferta { id: string; slot: string; nome: string; ganho: number; dano: number; vida: number; divine: number | null; troca: string; selo: Selo; quebra: string[]; perde: string[]; reserva: boolean; velho: boolean; unico: boolean }
export type Classe = 'forja' | 'dano' | 'defesa' | 'custo' | 'equilibrio' | 'economica' | 'significativo' | 'marginal' | 'condicionado' | 'situacional' | 'incompativel' | 'downgrade' | 'equivalente';
export const CLASSES: Record<Classe, { nome: string; diz: string }> = {
  forja: { nome: 'Recomendada', diz: 'A que mais compensa: o maior ganho, ou quase o mesmo ganho por bem menos.' },
  dano: { nome: 'Mais dano', diz: 'A que mais aumenta o dano, entre as que melhoram a build.' }, defesa: { nome: 'Mais defesa', diz: 'A que mais aumenta a vida efetiva, entre as que melhoram a build.' },
  custo: { nome: 'Melhor custo-benefício', diz: 'O maior ganho por Divine Orb gasto.' }, equilibrio: { nome: 'Equilíbrio', diz: 'A que mais aumenta o lado que menos ganha: dano e defesa sobem juntos.' }, economica: { nome: 'Mais barata', diz: 'O menor preço entre as que dão o ganho mínimo pedido.' },
  significativo: { nome: 'Melhora bastante', diz: '' }, marginal: { nome: 'Melhora pouco', diz: '' }, condicionado: { nome: 'Condicionada', diz: 'Melhora, desde que você resolva o que ela desliga ou aceite o que ela piora.' },
  situacional: { nome: 'Situacional', diz: 'É do conjunto de armas que esta habilidade não usa: só ajuda se você trocar de conjunto.' }, incompativel: { nome: 'Não funciona', diz: '' }, downgrade: { nome: 'Piora', diz: '' }, equivalente: { nome: 'Equivalente', diz: '' },
};
const n = (v: number, c = 0): string => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: c }).format(v);
const pct = (v: number): string => `${v > 0 ? '+' : v < 0 ? '−' : ''}${n(Math.abs(v), 1)}%`;
/** O que ela é sozinha, sem olhar para as outras. */
export function classe(k: Oferta, regua: Regua): Classe {
  if (k.selo === 'Incompativel') return 'incompativel';
  if (k.ganho <= -regua.marginal) return 'downgrade';
  if (k.quebra.length || ((k.troca || k.perde.length) && k.ganho >= regua.marginal)) return 'condicionado';
  if (k.reserva && k.ganho >= regua.marginal) return 'situacional';
  return k.ganho >= regua.upgrade ? 'significativo' : k.ganho >= regua.marginal ? 'marginal' : 'equivalente';
}
/** Dá para comprar e usar sem abrir mão de nada do que foi pedido. */
const serve = (k: Oferta, regua: Regua): boolean => classe(k, regua) === 'significativo' && !k.velho;
/** Quanto do maior ganho uma peça bem mais barata precisa dar para passar na frente. */
export const QUASE = 0.85, METADE = 0.5;
/** A de maior ganho, a não ser que outra dê quase o mesmo por no máximo metade do preço. */
export function melhorOferta(l: Oferta[], regua: Regua): Oferta | null {
  const b = l.filter((k) => serve(k, regua)); if (!b.length) return null;
  const topo = b.reduce((a, k) => (k.ganho > a.ganho || (k.ganho === a.ganho && (k.divine ?? Infinity) < (a.divine ?? Infinity)) ? k : a));
  const d = topo.divine; if (d == null || d <= 0) return topo;
  return b.filter((k) => k.divine != null && k.divine <= d * METADE && k.ganho >= topo.ganho * QUASE).reduce((a, k) => (a === topo || k.ganho > a.ganho ? k : a), topo);
}
/** Quem ninguém supera ao mesmo tempo em dano, defesa e preço. As outras são sempre uma compra pior do que alguma destas. */
export function fronteira(l: Oferta[]): Set<string> {
  const c = (k: Oferta) => k.divine ?? Infinity, v = l.filter((k) => !k.velho && k.selo !== 'Incompativel' && !k.quebra.length);
  return new Set(v.filter((a) => (a.dano > 0 || a.vida > 0) && !v.some((b) => b !== a && b.dano >= a.dano && b.vida >= a.vida && c(b) <= c(a) && (b.dano > a.dano || b.vida > a.vida || c(b) < c(a)))).map((k) => k.id));
}
/** O destaque de cada peça na lista. Cada uma leva um só, o mais importante. */
export function destaques(l: Oferta[], regua: Regua, minimo: number): Record<string, Classe> {
  const r: Record<string, Classe> = {}, b = l.filter((k) => serve(k, regua)), poe = (c: Classe, f: (k: Oferta) => number | null) => { let m: Oferta | null = null, x = 0; for (const k of b) { const v = f(k); if (v != null && v > 0 && (!m || v > x)) { m = k; x = v; } } if (m && !r[m.id]) r[m.id] = c; };
  const f = melhorOferta(l, regua); if (f) r[f.id] = 'forja';
  poe('dano', (k) => k.dano); poe('defesa', (k) => k.vida); poe('custo', (k) => (k.divine ? k.ganho / k.divine : null)); poe('equilibrio', (k) => Math.min(k.dano, k.vida)); poe('economica', (k) => (k.divine && k.ganho >= minimo ? 1 / k.divine : null));
  return r;
}

export interface Conselho { tipo: 'compra' | 'condicionado' | 'procura' | 'nada'; titulo: string; texto: string; /** a peça de que fala */ id?: string; /** o ganho citado é estimativa, sem anúncio */ estimado: boolean }
const preco = (k: Oferta): string => (k.divine == null ? 'sem preço informado' : k.divine >= 1 ? `por ${n(k.divine, 1)} Divine Orb` : 'por menos de 1 Divine Orb');
const lados = (k: Oferta): string => [Math.abs(k.dano) >= 0.1 ? `${pct(k.dano)} de dano` : 'o mesmo dano', Math.abs(k.vida) >= 0.1 ? `${pct(k.vida)} de vida efetiva` : 'a mesma vida efetiva'].join(' e ');
const onde = (s: string): string => rotulo(s).toLowerCase();
/** O que fazer num espaço. `outro`: onde mais vale gastar, quando se sabe. */
export function aconselha(a: AnaliseSlot | null, l: Oferta[], p: { ganho: number; teto: string; regua: Regua; outro?: Prioridade | null }): Conselho | null {
  const b = melhorOferta(l, p.regua);
  if (b && b.ganho >= p.ganho) {
    const topo = l.filter((k) => serve(k, p.regua)).reduce((x, k) => (k.ganho > x.ganho ? k : x), b), vezes = b.divine && topo.divine ? topo.divine / b.divine : 0;
    return { tipo: 'compra', id: b.id, estimado: false, titulo: topo !== b ? `Excelente custo-benefício: ${b.nome}` : `Compre ${b.nome}`,
      texto: `Dá ${lados(b)} ${preco(b)}${b.unico ? ', no preço médio da liga' : ''}. ${topo !== b ? `A mais forte, ${topo.nome}, chega a ${pct(topo.ganho)} no objetivo contra ${pct(b.ganho)} desta, mas custa ${n(vezes, 1)} vezes mais.` : 'Nenhuma outra peça calculada aqui ganha mais sem piorar o que você pediu.'}` };
  }
  const c = l.filter((k) => !k.velho && classe(k, p.regua) === 'condicionado' && k.ganho >= p.ganho).sort((x, y) => y.ganho - x.ganho)[0];
  if (c && !(a && a.viavel && a.viavel.ganho >= p.ganho && !a.viavel.quebra.length)) return { tipo: 'condicionado', id: c.id, estimado: false, titulo: `Upgrade condicionado: ${c.nome}`, texto: `Dá ${lados(c)} ${preco(c)}, mas não entra direto. ${c.quebra[0] ?? (c.perde.length ? `Desliga ${c.perde.join(', ')}` : `Piora ${c.troca}`)}. Resolva isso em outra peça antes de comprar.` };
  if (!a) return null;
  const alto = Math.max(a.melhor?.ganho ?? -Infinity, a.topo ?? -Infinity, a.planos.reduce((m, x) => Math.max(m, x.geral), -Infinity));
  const vai = p.outro && p.outro.slot !== a.slot ? ` O dinheiro rende mais em ${onde(p.outro.slot)}: ${p.outro.confirmado ? pct(p.outro.confirmado.ganho) : `até ${pct(p.outro.ate)}, estimado`}.` : '';
  if (alto < p.ganho) return { tipo: 'nada', estimado: true, titulo: 'Não há melhora significativa aqui', texto: `${alto > 0 ? `Nem a melhor rara que o jogo permite passa de ${pct(alto)}` : 'Nem a melhor rara que o jogo permite supera a sua'}, e nenhuma peça calculada chega ao ganho de ${n(p.ganho, 1)}% que você pediu${p.teto}.${vai}` };
  const f = a.viavel, bom = a.melhor && a.melhor.ganho >= p.ganho ? a.melhor : null, l2 = (f && f.ganho >= p.ganho ? f : bom ?? f)?.linhas.slice(0, 3).map((x) => x.pt || x.t) ?? [];
  return { tipo: 'procura', estimado: true, titulo: f && f.ganho >= p.ganho ? `Vale procurar uma rara: ${onde(a.slot)}` : `Só vale por uma rara quase perfeita: ${onde(a.slot)}`,
    texto: `${f && f.ganho >= p.ganho ? `Com atributos de tier médio ela já daria ${pct(f.ganho)}, e com os melhores chegaria a ${pct(alto)}.` : `Uma rara de tier médio não supera a sua. Com os melhores atributos e valores, o ganho chega a ${pct(alto)}.`} ${l2.length ? `O que mais conta: ${l2.join('; ')}.` : ''} São estimativas: o preço só aparece com os anúncios.${f && f.ganho >= p.ganho ? '' : vai}` };
}

/** Onde vale gastar. `confirmado`: uma peça com preço, calculada. `de` e `ate`: a rara de tier médio e a melhor possível, sem preço. */
export interface Prioridade { slot: string; confirmado: Oferta | null; de: number; ate: number; vale: boolean; porque: string }
/** Primeiro o que já dá o ganho pedido: a peça com preço ou, sem ela, a rara de tier médio, que é a que dá para achar. Depois o que só uma rara quase perfeita melhora, pela melhor possível. */
const certo = (p: Prioridade, ganho: number): number => { const v = Math.max(p.confirmado?.ganho ?? -Infinity, p.de); return v >= ganho ? v : -Infinity; };
export function primeiro(l: { a: AnaliseSlot; ofertas: Oferta[] }[], ganho: number, regua: Regua): Prioridade[] {
  return l.map(({ a, ofertas }): Prioridade => {
    const c = melhorOferta(ofertas, regua), quebra = a.viavel?.quebra.length ? -Infinity : 0, de = Math.max(-Infinity, (a.viavel?.ganho ?? -Infinity) + quebra), ate = Math.max(a.melhor?.quebra.length ? -Infinity : a.melhor?.ganho ?? -Infinity, a.melhor?.quebra.length ? -Infinity : a.topo ?? -Infinity), forte = [...a.minhas].sort((x, y) => y.ganho - x.ganho)[0], fracas = a.minhas.filter((x) => x.ganho < 0.1).length;
    const porque = ate < ganho && !c ? (a.melhor ? (ate > 0 ? 'Nem a melhor rara possível chega ao ganho mínimo que você pediu.' : 'A peça em uso já é melhor do que qualquer rara possível.') : 'Nenhum atributo sorteado aqui ajuda.') : fracas ? `${fracas === 1 ? '1 atributo' : `${fracas} atributos`} da peça em uso não ${fracas === 1 ? 'rende' : 'rendem'} nada no seu objetivo.` : forte ? `O mais forte dela hoje é ${forte.pt || forte.t}.` : 'A peça em uso não tem atributo que renda no seu objetivo.';
    return { slot: a.slot, confirmado: c && c.ganho >= ganho ? c : null, de, ate, vale: !!(c && c.ganho >= ganho) || ate >= ganho, porque };
  }).sort((x, y) => Number(y.vale) - Number(x.vale) || (certo(x, ganho) === certo(y, ganho) ? 0 : certo(y, ganho) - certo(x, ganho)) || y.ate - x.ate);
}

/** Por que esta peça: cada linha é uma conta que a pessoa consegue conferir na comparação. */
export function porques(c: Comparacao, o: Objetivo, a: AnaliseSlot | null): { bom: string[]; ruim: string[] } {
  const op = c.op[0], v = op.veredito, bom: string[] = [], ruim: string[] = [], le = (k: Medida, x: Conta) => casas(medida(k), medida(k).le(x));
  for (const k of (Object.keys(o.pesos) as Medida[]).filter((x) => (o.pesos[x] ?? 0) > 0 && x !== 'outras')) { const d = v.medidas[k] ?? 0; if (Math.abs(d) >= 0.1) (d > 0 ? bom : ruim).push(`${medida(k).nome} ${d > 0 ? 'sobe' : 'cai'} de ${le(k, c.antes)} para ${le(k, op.novo)}${medida(k).escala === 'rel' ? ` (${pct(d)})` : ''}.`); }
  const atuais = new Set(op.atual?.linhas.map((x) => x.t.replace(/\d+(\.\d+)?/g, '#')) ?? []), novas = c.item.linhas.filter((x) => x.k !== 'runa' && !atuais.has(x.t.replace(/\d+(\.\d+)?/g, '#')));
  if (a) {
    const M = new Map(a.mods.map((m) => [m.t.replace(/\d+(\.\d+)?/g, '#'), m])), fortes = novas.flatMap((x) => { const m = M.get(x.t.replace(/\d+(\.\d+)?/g, '#')); return m && (m.papel === 'prioritario' || m.papel === 'desejavel' || m.papel === 'obrigatorio') ? [x.pt || x.t] : []; });
    if (fortes.length) bom.push(`Traz o que a sua não tem e rende nesta build: ${fortes.slice(0, 3).join('; ')}.`);
    for (const e of a.exige.filter((x) => x.falta > 0)) if (!v.quebra.length) bom.push(`Cobre ${e.nome.toLowerCase()}, que ficaria faltando ${n(e.falta)}${e.un} sem a peça de hoje.`);
    const fica = new Set(c.item.linhas.map((x) => x.t.replace(/\d+(\.\d+)?/g, '#'))), perde = a.minhas.filter((x) => x.ganho >= 0.5 && !fica.has(x.t.replace(/\d+(\.\d+)?/g, '#'))), nada = a.minhas.filter((x) => Math.abs(x.ganho) < 0.1 && !fica.has(x.t.replace(/\d+(\.\d+)?/g, '#')));
    if (perde.length) ruim.push(`Você deixa de ter ${perde.slice(0, 3).map((x) => `${x.pt || x.t} (${pct(x.ganho)} hoje)`).join('; ')}. Isso já está descontado.`);
    if (nada.length) bom.push(`O que sai e não rendia nada no seu objetivo: ${nada.slice(0, 3).map((x) => x.pt || x.t).join('; ')}.`);
  }
  ruim.push(...v.quebra.map((x) => `${x}.`), ...v.alertas.map((x) => `${x}.`));
  return { bom, ruim };
}

// ---------- as três do Conselheiro ----------
/** Uma troca que vale fazer agora. `id` nulo: ainda não há peça escolhida, só espaço para uma rara melhor. `de` e `ate`: a faixa estimada dela. */
export interface Indicacao { slot: string; id: string | null; bem: string; mais: string; porque: string; aviso: string }
const LADOS = 0.5;
/** O que a peça mais aumenta, e o segundo lado quando ele também conta. */
function bens(k: Oferta): [string, string] {
  const l = [{ v: k.dano, t: 'de dano' }, { v: k.vida, t: 'de vida efetiva' }].filter((x) => x.v >= LADOS).sort((a, b) => b.v - a.v).map((x) => `${pct(x.v)} ${x.t}`);
  return [l[0] ?? `${pct(k.ganho)} no seu objetivo`, l[1] ?? ''];
}
const senao = (k: Oferta): string => k.quebra[0] ?? (k.perde.length ? `Desliga ${k.perde.join(', ')}` : k.troca ? `Piora ${k.troca}` : '');
/**
 * Até três trocas, nesta ordem: as do plano de compra recomendado, que já foram calculadas juntas e cabem no orçamento; depois, os espaços em que uma rara comum já daria o ganho pedido.
 * Espaço que só melhora com uma rara quase perfeita fica de fora, e lista vazia é resposta: nada é recomendado só para preencher.
 */
export function indica(plano: { oferta: Oferta; aviso: string }[], ordem: Prioridade[], ganho: number): Indicacao[] {
  const por = new Map(ordem.map((p) => [p.slot, p.porque])), l: Indicacao[] = [];
  const poe = (k: Oferta, aviso = '') => { const [bem, mais] = bens(k); l.push({ slot: k.slot, id: k.id, bem, mais, porque: por.get(k.slot) ?? '', aviso: aviso || senao(k) }); };
  for (const x of plano) poe(x.oferta, x.aviso);
  for (const p of ordem) {
    if (l.length >= 3) break;
    if (!p.vale || l.some((x) => x.slot === p.slot)) continue;
    if (!plano.length && p.confirmado) poe(p.confirmado);
    else if (p.de >= ganho) l.push({ slot: p.slot, id: null, bem: p.ate > p.de + LADOS ? `${pct(p.de)} a ${pct(p.ate)}` : pct(p.de), mais: 'ganho estimado com uma rara', porque: p.porque, aviso: '' });
  }
  return l.slice(0, 3);
}
