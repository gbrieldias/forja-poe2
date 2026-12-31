// Melhorar equipamento no modo padrão: o "Trade for these items" e o "Find best" do Path of Building. Aqui só há nomes e formatos.
// Toda conta e toda decisão da pesquisa é do código original, em dados/pob (ver docs/POB_TRADE_PARITY.md).
import { rotulo } from './constantes';
import type { MinimosResist } from './tipos';
import { RESISTENCIAS } from './veredito';

export interface PecaTrader { nome: string; base: string; rar: string; raw: string; corrompido: boolean; nomePt?: string; basePt?: string }
/** Uma linha da janela Trader. `serve`: o Path of Building gera pesquisa para este espaço. */
export interface LinhaTrader { linha: number; nome: string; slot: string; unico: boolean; serve: boolean; peca?: PecaTrader }
export interface Metrica { stat: string; label: string; /** quanto menor, melhor */ menor: boolean }
export interface PesoTrader { stat: string; label: string; peso: number }
export interface ModTrader { id: string; t: string; pt?: string; min?: number }
export type EscolhaTrader = 'runas' | 'anoint' | 'joia' | 'tipoJoia' | 'moeda';
export type NumeroTrader = 'preco' | 'nivel' | 'ward' | 'encaixes';
/** O que a pessoa pôs em Opções de pesquisa. As escolhas são a posição na lista, a partir de 1, como no original. */
export type ValoresTrader = { corrompidos?: boolean; espelhados?: boolean; exige?: ModTrader[]; bloqueia?: ModTrader[] } & Partial<Record<EscolhaTrader | NumeroTrader, number>>;
/** O que a janela original mostra para este espaço: só aparece o que existe aqui. */
export interface OpcoesTrader {
  marcas: Partial<Record<'corrompidos' | 'espelhados', { v: boolean; liga: boolean }>>;
  escolhas: Partial<Record<EscolhaTrader, { v: number; l: string[] }>>;
  numeros: Partial<Record<NumeroTrader, string>>;
  mods?: ModTrader[]; maxMods?: number;
}
export type OrdemTrader = 'StatValue' | 'StatValuePrice' | 'Price' | 'Weight';
export interface EstadoTrader {
  versao: string; liga: string; build: string; habilidade: string; linhas: LinhaTrader[]; metricas: Metrica[]; pesos: PesoTrader[];
  /** 1 a 5, na ordem de VENDAS */ venda: number; paginas: number; ordem: OrdemTrader;
  valores: Record<number, ValoresTrader>; resultados: ResultadoTrader[];
  /** a proteção das resistências: não existe no original, e desligada não muda nada */ resist: boolean; minimos: MinimosResist;
}
export interface AchadoTrader { id: string; /** a peça como entrou na conta: com a qualidade e as runas que as opções mandam */ raw: string; /** como está à venda */ anuncio: string; nome: string; base: string; rar: string; nomePt?: string; basePt?: string; /** a nota do original (WeightedRatioOutputs) */ nota: number; pct: number | null; detalhes: { stat: string; label: string; pct: number; peso: number }[]; preco: [number, string, string] | null; /** resistências, atributos e Espírito da build com esta peça */ ficha: FichaTrader }
export type FichaTrader = Record<string, number>;
/** Total de uma resistência que o anúncio precisa somar. */
export interface SomaTrader { id: string; min: number }
export interface ResultadoTrader {
  linha: number; url: string; /** quantos o site achou */ total: number | null; /** quantos vieram da página */ lidos: number; /** os que não cabem no espaço ou o Path of Building não lê */ fora: number;
  itens: AchadoTrader[]; /** posições em `itens`; falta quando não há cotação */ ordem: Partial<Record<OrdemTrader, number[]>>;
  /** a página não veio dos maiores pontos para os menores */ semOrdem: boolean;
  /** o original repetiria a pesquisa com outro mínimo de pontos */ ajuste: '' | 'poucos' | 'muitos';
  /** a build como está hoje */ antes: FichaTrader; /** o que a proteção das resistências pediu ao site */ somas: SomaTrader[]; /** os mínimos usados na pesquisa; vazio sem a proteção */ trava: string;
  /** a proteção mudou depois da pesquisa */ travaVelha?: boolean;
  /** a build ou os pesos mudaram depois da conta */ velho?: boolean;
}
/** O que fica guardado em cada personagem. */
export interface GuardaTrader { resist?: boolean; pesos?: { stat: string; peso: number }[]; venda?: number; paginas?: number; ordem?: OrdemTrader; comum?: Omit<ValoresTrader, 'exige' | 'bloqueia'>; mods?: Record<string, Pick<ValoresTrader, 'exige' | 'bloqueia'>> }

/** O padrão de "Stat Weight Multipliers" (TradeQuery.lua, initStatSortSelectionList). */
export const PESOS_PADRAO = [{ stat: 'FullDPS', peso: 1 }, { stat: 'TotalEHP', peso: 0.5 }];
export const VENDAS = ['Compra imediata', 'Compra imediata e pessoalmente', 'Pessoalmente (online na liga)', 'Pessoalmente (online)', 'Qualquer (inclui offline)'];
export const ORDENS: [OrdemTrader, string][] = [['StatValue', 'Maior ganho'], ['StatValuePrice', 'Ganho por preço'], ['Price', 'Menor preço'], ['Weight', 'Ordem do site']];

const somaDe = (id: string): string => `pseudo.pseudo_total_${id}_resistance`;
/** As resistências que a peça derruba abaixo do mínimo. A que já está abaixo não pode cair mais. */
export function derruba(antes: FichaTrader, com: FichaTrader, m: MinimosResist): { nome: string; de: number; para: number }[] {
  return RESISTENCIAS.flatMap(([k, nome, id]) => { const min = m[id], de = antes[k] ?? 0, para = com[k] ?? 0; return min != null && para < de && para < min ? [{ nome, de, para }] : []; });
}
/** O que o anúncio precisa somar de cada resistência. É um piso para o site: quem decide é a conta de cada peça. `sem` e `com`: ver `lisa` em mercado.lua. */
export function somasResist(antes: FichaTrader, sem: FichaTrader, com: FichaTrader, m: MinimosResist): SomaTrader[] {
  return RESISTENCIAS.flatMap(([k, , id]) => {
    const min = m[id]; if (min == null) return [];
    const chega = ((com[`${k}Total`] ?? 0) - (sem[`${k}Total`] ?? 0)) / 20, falta = Math.min(min, antes[k] ?? 0) - (sem[`${k}Total`] ?? 0);
    // sem efeito nenhum no personagem, o número escrito na peça não serve de piso
    const n = chega > 0 ? Math.ceil(falta / chega - 1e-6) : 0;
    return n > 0 ? [{ id: somaDe(id), min: n }] : [];
  });
}
/** "fogo 23%, raio 10%" */
export const dizSomas = (l: SomaTrader[]): string => l.map((s) => `${RESISTENCIAS.find(([, , id]) => somaDe(id) === s.id)?.[1] ?? s.id} ${s.min}%`).join(', ');
/** Atributo ou Espírito que passa a faltar com a peça. */
export function passaAFaltar(antes: FichaTrader, com: FichaTrader): string[] {
  const l = ([['Str', 'Força'], ['Dex', 'Destreza'], ['Int', 'Inteligência']] as const).flatMap(([k, nome]) => { const f = (x: FichaTrader) => (x[`Req${k}`] ?? 0) - (x[k] ?? 0); return f(com) > 0 && f(com) > f(antes) ? [`Falta ${Math.ceil(f(com))} de ${nome}`] : []; });
  const e = com['SpiritUnreserved'] ?? 0; return e < 0 && e < (antes['SpiritUnreserved'] ?? 0) ? [...l, `Falta ${Math.ceil(-e)} de Espírito`] : l;
}

const FRASES: Record<string, string> = {
  FullDPS: 'DPS total', CombinedDPS: 'DPS combinado', TotalDPS: 'DPS de acerto', WithImpaleDPS: 'DPS de acerto com Impale', AverageDamage: 'Dano médio por acerto', Speed: 'Velocidade de ataque e conjuração', TotalDot: 'DPS contínuo', BleedDPS: 'DPS de sangramento', IgniteDPS: 'DPS de incendiar', PoisonDPS: 'DPS de veneno',
  Life: 'Vida', LifeRegen: 'Regeneração de vida', LifeLeechRateTotal: 'Roubo de vida', Armour: 'Armadura', Evasion: 'Evasão', EnergyShield: 'Escudo de energia', EnergyShieldRecoveryCap: 'Escudo de energia recuperável', EnergyShieldRegen: 'Regeneração de escudo de energia', EnergyShieldLeechRateTotal: 'Roubo de escudo de energia',
  Mana: 'Mana', ManaRegen: 'Regeneração de mana', ManaLeechRateTotal: 'Roubo de mana', Ward: 'Proteção rúnica', Spirit: 'Espírito', Str: 'Força', Dex: 'Destreza', Int: 'Inteligência', TotalAttr: 'Atributos somados',
  MeleeAvoidChance: 'Chance de evitar golpes corpo a corpo', SpellAvoidChance: 'Chance de evitar magias', ProjectileAvoidChance: 'Chance de evitar projéteis', TotalEHP: 'Vida efetiva (EHP)', SecondMinimalMaximumHitTaken: 'Maior golpe suportado',
  PhysicalMaximumHitTaken: 'Maior golpe físico suportado', LightningMaximumHitTaken: 'Maior golpe de raio suportado', ColdMaximumHitTaken: 'Maior golpe de frio suportado', FireMaximumHitTaken: 'Maior golpe de fogo suportado', ChaosMaximumHitTaken: 'Maior golpe de caos suportado',
  PhysicalTakenHit: 'Dano físico recebido', LightningTakenHit: 'Dano de raio recebido', ColdTakenHit: 'Dano de frio recebido', FireTakenHit: 'Dano de fogo recebido', ChaosTakenHit: 'Dano de caos recebido',
  CritChance: 'Chance de crítico', CritMultiplier: 'Multiplicador de crítico', BleedChance: 'Chance de sangramento', FreezeChance: 'Chance de congelar', IgniteChance: 'Chance de incendiar', ShockChance: 'Chance de eletrizar', EffectiveMovementSpeedMod: 'Velocidade de movimento', LightRadiusMod: 'Raio de luz',
  BlockChance: 'Chance de bloqueio', SpellBlockChance: 'Chance de bloquear magias', SpellSuppressionChance: 'Chance de suprimir magias', EffectiveLootRarityMod: 'Raridade de itens encontrados',
};
/** O nome da métrica em português. A que o Path of Building acrescentar aparece com o nome dele. */
export function metricaPt(stat: string, label: string): string { const m = stat.startsWith('Minion') ? FRASES[stat.slice(6)] : undefined; return m ? `Lacaios: ${m[0].toLowerCase() === 'd' && m.startsWith('DPS') ? m : m[0].toLowerCase() + m.slice(1)}` : (FRASES[stat] ?? label); }
const OPCOES: Record<string, string> = { 'Copy Current': 'Copiar atuais', Keep: 'Manter', Remove: 'Remover', Base: 'Comum', Radius: 'Com raio', 'Exalted Orb Equivalent': 'Equiv. em Exalted Orb' };
/** Nomes de moeda ficam em inglês. */
export const opcaoPt = (t: string): string => OPCOES[t] ?? t.replace(/^Socket\b ?/, 'Encaixe ').trim();
export const lugarTrader = (l: Pick<LinhaTrader, 'nome' | 'unico' | 'slot'>): string => (l.unico ? l.nome : /^Socket\b/.test(l.nome) ? l.nome.replace(/^Socket\b ?/, 'Jewel ').trim() : rotulo(l.slot));
