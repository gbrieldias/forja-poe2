// O que dá para melhorar numa build e como duas contas do Path of Building são comparadas.
// Nenhum número nasce aqui: cada medida lê um valor já calculado pelo Path of Building ou, no Ambush, pelo motor da Forja (docs/CALCULATIONS.md). Medida nova entra só nesta lista.
import type { Conta, Medida, Objetivo } from './tipos';

type Numeros = Pick<Conta, 'dps' | 'ficha' | 'of' | 'ambush' | 'jogo' | 'peloJogo'> & { outras?: Record<string, number> };
export interface DefMedida {
  id: Medida; nome: string; grupo: 'Dano' | 'Defesa' | 'Resistências' | 'Recursos e atributos' | 'Exploração';
  le: (c: Numeros) => number;
  /** 'rel': a variação é em % do valor de agora. 'pontos': o valor já é uma porcentagem, então vale a diferença. */
  escala: 'rel' | 'pontos';
  /** Piso do divisor: sem ele, sair de 0 ou de quase nada daria uma porcentagem sem sentido. */
  piso?: number; casas?: number; unidade?: string; nota?: string;
}
const f = (k: string) => (c: Numeros): number => c.ficha[k] ?? 0;
const o = (k: string) => (c: Numeros): number => c.of[k] ?? 0;
export const MEDIDAS: DefMedida[] = [
  { id: 'dps', nome: 'Dano por segundo', grupo: 'Dano', le: (c) => (c.peloJogo && c.jogo ? c.jogo.dps : c.dps), escala: 'rel' },
  { id: 'medio', nome: 'Dano médio por uso', grupo: 'Dano', le: o('AverageDamage'), escala: 'rel' },
  { id: 'rajada', nome: 'Dano da rajada', grupo: 'Dano', le: o('AverageBurstDamage'), escala: 'rel', nota: 'Só existe em habilidades que o Path of Building calcula em rajada.' },
  { id: 'ambush', nome: 'Ambush completo', grupo: 'Dano', le: (c) => c.ambush?.total ?? 0, escala: 'rel', nota: 'O golpe em Ambush, o Corrupted Blood que ele deixa e a explosão do Engulf, somados. Só existe com o Ambush ligado na conta.' },
  { id: 'continuo', nome: 'Dano ao longo do tempo', grupo: 'Dano', le: o('TotalDotDPS'), escala: 'rel', nota: 'Sangramento, veneno, ignição e áreas de dano.' },
  { id: 'outras', nome: 'Dano das outras habilidades', grupo: 'Dano', le: (c) => Object.values(c.outras ?? {}).reduce((a, b) => a + b, 0), escala: 'rel', nota: 'Média da variação nas outras habilidades de dano da build.' },
  { id: 'velocidade', nome: 'Ataques ou conjurações por segundo', grupo: 'Dano', le: o('Speed'), escala: 'rel', casas: 2 },
  { id: 'critico', nome: 'Chance de crítico', grupo: 'Dano', le: o('CritChance'), escala: 'pontos', casas: 1, unidade: '%' },
  { id: 'multcritico', nome: 'Multiplicador de crítico', grupo: 'Dano', le: o('CritMultiplier'), escala: 'rel', casas: 2, unidade: 'x' },
  { id: 'ehp', nome: 'Vida efetiva (EHP)', grupo: 'Defesa', le: f('TotalEHP'), escala: 'rel', nota: 'Quanto dano o personagem aguenta com todas as defesas somadas.' },
  { id: 'golpe', nome: 'Maior golpe suportado', grupo: 'Defesa', le: f('SecondMinimalMaximumHitTaken'), escala: 'rel', nota: 'O maior golpe que não mata, como o Path of Building resume os tipos de dano.' },
  { id: 'vida', nome: 'Vida', grupo: 'Defesa', le: f('Life'), escala: 'rel', piso: 100 },
  { id: 'escudo', nome: 'Escudo de energia', grupo: 'Defesa', le: f('EnergyShield'), escala: 'rel', piso: 100 },
  { id: 'armadura', nome: 'Armadura', grupo: 'Defesa', le: f('Armour'), escala: 'rel', piso: 100 },
  { id: 'evasao', nome: 'Evasão', grupo: 'Defesa', le: f('Evasion'), escala: 'rel', piso: 100 },
  { id: 'bloqueio', nome: 'Chance de bloqueio', grupo: 'Defesa', le: f('BlockChance'), escala: 'pontos', unidade: '%' },
  { id: 'fogo', nome: 'Resistência a fogo', grupo: 'Resistências', le: f('FireResist'), escala: 'pontos', unidade: '%' },
  { id: 'frio', nome: 'Resistência a frio', grupo: 'Resistências', le: f('ColdResist'), escala: 'pontos', unidade: '%' },
  { id: 'raio', nome: 'Resistência a raio', grupo: 'Resistências', le: f('LightningResist'), escala: 'pontos', unidade: '%' },
  { id: 'caos', nome: 'Resistência a caos', grupo: 'Resistências', le: f('ChaosResist'), escala: 'pontos', unidade: '%' },
  { id: 'mana', nome: 'Mana', grupo: 'Recursos e atributos', le: f('Mana'), escala: 'rel', piso: 100 },
  { id: 'sustento', nome: 'Saldo de mana por segundo', grupo: 'Recursos e atributos', le: (c) => (c.ficha['ManaRegenRecovery'] ?? 0) - (c.of['ManaPerSecondCost'] ?? 0), escala: 'rel', piso: 20, casas: 1, nota: 'Regeneração de mana menos o que a habilidade gasta.' },
  { id: 'regenera', nome: 'Regeneração de vida por segundo', grupo: 'Recursos e atributos', le: f('LifeRegenRecovery'), escala: 'rel', piso: 20, casas: 1 },
  { id: 'espirito', nome: 'Espírito', grupo: 'Recursos e atributos', le: f('Spirit'), escala: 'rel', piso: 100 },
  { id: 'forca', nome: 'Força', grupo: 'Recursos e atributos', le: f('Str'), escala: 'rel', piso: 50 },
  { id: 'destreza', nome: 'Destreza', grupo: 'Recursos e atributos', le: f('Dex'), escala: 'rel', piso: 50 },
  { id: 'inteligencia', nome: 'Inteligência', grupo: 'Recursos e atributos', le: f('Int'), escala: 'rel', piso: 50 },
  { id: 'movimento', nome: 'Velocidade de movimento', grupo: 'Exploração', le: (c) => ((c.ficha['EffectiveMovementSpeedMod'] ?? 1) - 1) * 100, escala: 'pontos', unidade: '%' },
  { id: 'raridade', nome: 'Raridade de itens', grupo: 'Exploração', le: (c) => ((c.ficha['EffectiveLootRarityMod'] ?? 1) - 1) * 100, escala: 'pontos', unidade: '%' },
];
export const medida = (id: Medida): DefMedida => MEDIDAS.find((m) => m.id === id)!;
/** Medidas em que faz sentido exigir um mínimo. */
export const COM_MINIMO = MEDIDAS.filter((m) => m.id !== 'outras');

/** Pontos de partida. Nenhum vale mais que o outro. O do Ambush só aparece na lista de quem tem uma habilidade que o usa. */
export const OBJETIVOS: { id: string; nome: string; pesos: Partial<Record<Medida, number>> }[] = [
  // metade dano, metade defesa; a defesa se divide entre aguentar muitos golpes e aguentar um só
  { id: 'forja', nome: 'Recomendado pela Forja', pesos: { dps: 1, ehp: 0.5, golpe: 0.5 } },
  { id: 'equilibrio', nome: 'Equilíbrio entre dano e defesa', pesos: { dps: 1, ehp: 1 } },
  { id: 'dano', nome: 'Mais dano por segundo', pesos: { dps: 1 } },
  { id: 'medio', nome: 'Mais dano por uso', pesos: { medio: 1 } },
  { id: 'rajada', nome: 'Mais dano na rajada', pesos: { rajada: 1 } },
  { id: 'ambush', nome: 'Mais dano no Ambush completo', pesos: { ambush: 1 } },
  { id: 'continuo', nome: 'Mais dano ao longo do tempo', pesos: { continuo: 1 } },
  { id: 'sustentado', nome: 'Dano que a mana sustenta', pesos: { dps: 1, sustento: 0.5 } },
  { id: 'todas', nome: 'Dano de todas as habilidades', pesos: { dps: 1, outras: 1 } },
  { id: 'velocidade', nome: 'Atacar ou conjurar mais rápido', pesos: { velocidade: 1 } },
  { id: 'sobrevivencia', nome: 'Sobrevivência', pesos: { ehp: 1, golpe: 1 } },
  { id: 'golpe', nome: 'Aguentar o maior golpe', pesos: { golpe: 1 } },
  { id: 'vida', nome: 'Mais vida', pesos: { vida: 1 } },
  { id: 'escudo', nome: 'Mais escudo de energia', pesos: { escudo: 1 } },
  { id: 'armadura', nome: 'Mais armadura', pesos: { armadura: 1 } },
  { id: 'evasao', nome: 'Mais evasão', pesos: { evasao: 1 } },
  { id: 'resistencias', nome: 'Resistências', pesos: { fogo: 1, frio: 1, raio: 1, caos: 1 } },
  { id: 'recursos', nome: 'Mana e regeneração', pesos: { sustento: 1, mana: 1, regenera: 1 } },
  { id: 'movimento', nome: 'Andar mais rápido', pesos: { movimento: 1 } },
  { id: 'mapas', nome: 'Limpar mapas', pesos: { dps: 1, velocidade: 0.5, movimento: 1 } },
  { id: 'raridade', nome: 'Achar mais itens', pesos: { raridade: 1 } },
];
export const PROPRIO = 'proprio';
export const OBJETIVO: Objetivo = { id: 'forja', pesos: { dps: 1, ehp: 0.5, golpe: 0.5 }, minimos: {} };
export const nomeObjetivo = (x: Objetivo): string => OBJETIVOS.find((p) => p.id === x.id)?.nome ?? 'Objetivo próprio';

/** Quanto a medida mudou, em % ou em pontos de porcentagem. */
export function variacao(m: DefMedida, a: Numeros, n: Numeros): number {
  if (m.id === 'outras') {
    const v = Object.entries(a.outras ?? {}).filter(([, x]) => x > 0).map(([k, x]) => ((n.outras?.[k] ?? x) / x - 1) * 100);
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0;
  }
  const x = m.le(a), d = m.le(n) - x;
  if (Math.abs(d) < 1e-9) return 0;
  if (m.escala === 'pontos') return d;
  const por = Math.max(Math.abs(x), m.piso ?? 0);
  return por > 0 ? (d / por) * 100 : 100;
}
/** Só as medidas que mudaram. */
export function variacoes(a: Numeros, n: Numeros): Partial<Record<Medida, number>> {
  const r: Partial<Record<Medida, number>> = {};
  for (const m of MEDIDAS) { const v = variacao(m, a, n); if (Math.abs(v) >= 0.005) r[m.id] = Math.round(v * 1000) / 1000; }
  return r;
}
/** Média das variações, com o peso que a pessoa deu a cada uma. */
export function pontos(v: Partial<Record<Medida, number>>, x: Objetivo): number {
  const p = Object.entries(x.pesos) as [Medida, number][], s = p.reduce((t, [, w]) => t + Math.abs(w), 0);
  return s ? p.reduce((t, [k, w]) => t + (v[k] ?? 0) * w, 0) / s : 0;
}
/** A partir de quanto uma perda deixa de ser detalhe, na mesma unidade da variação. */
export const PERDA = 5;
/** O que a pessoa quer melhorar e que esta mudança piora de verdade: a média pode subir e ainda assim ser uma troca, não uma melhora. */
export const sacrifica = (v: Partial<Record<Medida, number>>, x: Objetivo): DefMedida[] => MEDIDAS.filter((m) => (x.pesos[m.id] ?? 0) > 0 && (v[m.id] ?? 0) <= -PERDA);
/** O dano contra o inimigo pode subir enquanto o número da tela do jogo cai muito. Quem pediu dano precisa saber disso antes de comprar. */
export const caiNaTela = (antes: number, depois: number, x: Objetivo): number => { const p = antes > 0 ? (depois / antes - 1) * 100 : 0; return (x.pesos.dps ?? 0) > 0 && p <= -PERDA ? p : 0; };
export const medidasDe = (x: Objetivo): DefMedida[] => MEDIDAS.filter((m) => x.pesos[m.id]);
/** O objetivo olha para o dano da habilidade principal ou das outras? */
export const pedeDano = (x: Objetivo): boolean => medidasDe(x).some((m) => m.grupo === 'Dano');
export const casas = (m: DefMedida, v: number): string => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: m.casas ?? 0, minimumFractionDigits: 0 }).format(v) + (m.unidade ?? '');
