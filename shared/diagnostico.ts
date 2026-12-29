// O que está fraco, faltando ou sobrando numa build. Só entra o que a conta prova: cada achado traz os números de onde saiu,
// e uma build sem problema mensurável recebe uma lista vazia, não um conselho genérico.
import { quebrado } from './desliga';
import { casas, medida } from './objetivos';
import type { Conta, Medidas, MinimosResist } from './tipos';
import { RESISTENCIAS } from './veredito';

export interface Achado { id: string; tipo: 'falha' | 'fraco' | 'sobra'; nome: string; prova: string;
  /** o que uma peça nova precisa trazer para resolver: o total que o site sabe exigir */
  pede?: { id: string; min: number }[];
  /** as medidas que resolvem, quando não há um total para exigir */
  foco?: Medidas }
const n = (v: number, c = 0): string => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: c }).format(v);
const GOLPES = [['PhysicalMaximumHitTaken', 'físico'], ['FireMaximumHitTaken', 'fogo'], ['ColdMaximumHitTaken', 'frio'], ['LightningMaximumHitTaken', 'raio'], ['ChaosMaximumHitTaken', 'caos']] as const;
/** Quanto o tipo mais fraco aguenta, perto do tipo do meio, para ser chamado de ponto fraco. */
const FRACO = 0.6;

export function diagnostica(c: Conta, alvo: MinimosResist): Achado[] {
  const l: Achado[] = [], f = (k: string) => c.ficha[k] ?? 0, o = (k: string) => c.of[k] ?? 0;
  for (const t of quebrado(c)) l.push({ id: 'desligado', tipo: 'falha', nome: 'Algo já está desligado', prova: t });
  if (c.desligada) l.push({ id: 'habilidade', tipo: 'falha', nome: 'A habilidade escolhida não funciona', prova: c.desligada });
  for (const [k, t, id] of RESISTENCIAS) {
    const min = alvo[id], v = f(k), total = f(`${k}Total`);
    if (min != null && v < min) l.push({ id: `resist:${id}`, tipo: 'fraco', nome: `Resistência a ${t} abaixo de ${min}%`, prova: `Está em ${n(v)}%. Cada golpe de ${t} tira ${n(((100 - v) / (100 - min) - 1) * 100)}% a mais do que tiraria com ${min}%.`, pede: [{ id: `pseudo_total_${id}_resistance`, min: Math.ceil(min - v) }] });
    else if (total - v >= 10) l.push({ id: `sobra:${id}`, tipo: 'sobra', nome: `Sobra resistência a ${t}`, prova: `As peças somam ${n(total)}% e o limite é ${n(v)}%. Dá para perder ${n(total - v)}% numa troca sem o número cair.` });
  }
  const g = GOLPES.map(([k, t]) => ({ t, v: f(k) })).filter((x) => x.v > 0).sort((a, b) => a.v - b.v), meio = g[Math.floor(g.length / 2)];
  if (g.length === GOLPES.length && g[0].v < meio.v * FRACO) l.push({ id: 'golpe', tipo: 'fraco', nome: `Pouca defesa contra golpe de ${g[0].t}`, prova: `O maior golpe de ${g[0].t} que você aguenta é ${n(g[0].v)}. O tipo do meio, ${meio.t}, chega a ${n(meio.v)}.`, foco: { golpe: 1, ...(g[0].t === 'caos' ? { caos: 0.5 } : {}) } });
  const gasta = o('ManaPerSecondCost') - f('ManaRegenRecovery');
  if (gasta > 0) l.push({ id: 'mana', tipo: 'fraco', nome: 'A mana não se sustenta sozinha', prova: `A habilidade gasta ${n(o('ManaPerSecondCost'), 1)} de mana por segundo e você recupera ${n(f('ManaRegenRecovery'), 1)}. ${f('ManaUnreserved') > 0 ? `Usando sem parar, a mana livre dura ${n(f('ManaUnreserved') / gasta, 1)} segundos. ` : ''}Frasco e leech não entram nesta conta.`, foco: { sustento: 1 } });
  const acerta = o('HitChance');
  if (c.dps > 0 && acerta > 0 && acerta < 95) l.push({ id: 'acerto', tipo: 'fraco', nome: 'Parte dos ataques erra', prova: `A chance de acertar é ${n(acerta, 1)}%. Acertando sempre, o dano por golpe subiria até ${n((100 / acerta - 1) * 100, 1)}%.`, foco: { dps: 1 } });
  const e = f('SpiritUnreserved');
  if (e >= 30) l.push({ id: 'espirito', tipo: 'sobra', nome: 'Espírito sem uso', prova: `Há ${n(e)} de Espírito livre. Mais Espírito numa peça não ajuda enquanto este não for usado.` });
  return l;
}
const PEDEM = [[/\bSpirit\b/i, (c: Conta) => c.ficha['SpiritUnreserved'] ?? 0], [/\bStrength\b/i, (c: Conta) => (c.ficha['Str'] ?? 0) - (c.ficha['ReqStr'] ?? 0)], [/\bDexterity\b/i, (c: Conta) => (c.ficha['Dex'] ?? 0) - (c.ficha['ReqDex'] ?? 0)], [/\bIntelligence\b/i, (c: Conta) => (c.ficha['Int'] ?? 0) - (c.ficha['ReqInt'] ?? 0)], [/\ball Attributes\b/i, (c: Conta) => Math.min(...['Str', 'Dex', 'Int'].map((k) => (c.ficha[k] ?? 0) - (c.ficha[`Req${k}`] ?? 0)))]] as const;
/** Uma linha da peça que não mexe em nenhuma medida. A que segura Espírito ou um atributo que algo pede não é sobra, mesmo sem mudar dano nem defesa. */
export function semEfeito(l: { t: string; v: Medidas }, c: Conta): boolean {
  if (Object.values(l.v).some((x) => Math.abs(x ?? 0) >= 0.05)) return false;
  const n = Math.max(0, ...(l.t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number)); return !PEDEM.some(([r, livre]) => r.test(l.t) && livre(c) < n);
}
/** O ponto fraco que uma peça pode resolver, o primeiro da lista. */
export const gargalo = (l: Achado[]): Achado | null => l.find((x) => x.tipo === 'fraco' && (x.pede || x.foco)) ?? null;
export const dizMedida = (id: keyof Medidas, c: Conta): string => { const m = medida(id); return `${m.nome} ${casas(m, m.le(c))}`; };
