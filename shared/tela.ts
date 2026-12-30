// O DPS que o painel do jogo mostra é o ponto de partida: a conta diz quanto cada troca muda, e a mudança entra em cima dele.
import type { Conta, DpsTela, Resumo } from './tipos';

/** Longe demais, o que está errado é a build ou a leitura. Esticar a conta até lá esconderia o problema. */
const LONGE = 1.5;
export const fatorTela = (jogo: number, conta: number): number | null => { const f = jogo / conta; return conta > 0 && f >= 1 / LONGE && f <= LONGE ? f : null; };
/** O número que o painel do jogo escreveria: em geral é o DPS da conta; com Ambush, ou em habilidade que o jogo mostra por uso, é outro. */
export const doPainel = (s: { jogo?: number | null; painel?: number }): number => s.painel ?? s.jogo ?? 0;
/** O DPS com tudo o que a pessoa marcou, quando o painel do jogo escreve outro número. Sem diferença, não há segundo número para mostrar. */
export const naLuta = (j?: Conta['jogo']): number | null => (j?.painel && Math.abs(j.painel / j.dps - 1) > 0.001 ? j.dps : null);
/**
 * Cada conta nova confere de novo o que o jogo mostrou. Longe demais, o número fica marcado e a tela avisa enquanto durar;
 * quando a peça ou o suporte que faltava entra, a conta passa a partir do número do jogo. `fechou`: habilidades cujo nível lido
 * esperava uma peça que agora entrou. O ajuste medido sem ela contaria a peça duas vezes. O que foi medido antes da 0.19.0, com o Ambush
 * dentro da conta, é medido de novo uma vez.
 */
export function revisaTela(tela: Record<string, DpsTela>, skills: { gema: string; jogo?: number | null; painel?: number }[], fechou: string[] = []): Record<string, DpsTela> {
  return Object.fromEntries(Object.entries(tela).map(([en, t]) => {
    const s = skills.find((x) => x.gema === en && (x.jogo ?? 0) > 0), conta = s && doPainel(s), velho = s?.painel != null && !t.painel;
    if (!(t.longe || t.remede || velho || fechou.includes(en)) || !conta) return [en, t];
    const { longe: _, remede: __, ...era } = t, resto = s.painel != null ? { ...era, painel: true as const } : era, fator = fatorTela(t.dps, conta);
    return [en, fator ? { ...resto, fator } : { ...resto, fator: 1, longe: conta }];
  }));
}
/** A habilidade do identificador que o motor usa: "Ice Shot#1". */
export const gemaDoId = (id: string): string => id.replace(/#\d+$/, '');
export function naTela(c: Conta, f?: number): Conta {
  if (!f || !c.jogo) return c;
  const { semRage, comRage, luta, painel, noPainel } = c.jogo;
  return { ...c, jogo: { ...c.jogo, dps: c.jogo.dps * f, medio: c.jogo.medio * f, ...(painel != null ? { painel: painel * f } : {}), ...(noPainel ? { noPainel: { ...noPainel, medio: noPainel.medio * f } } : {}), ...(semRage != null ? { semRage: semRage * f } : {}), ...(comRage != null ? { comRage: comRage * f } : {}), ...(luta != null ? { luta: luta * f } : {}), fator: f } };
}
export function resumoNaTela<T extends Resumo>(r: T, tela: Record<string, DpsTela> = {}): T {
  if (!Object.keys(tela).length) return r;
  return { ...r, conta: r.conta && naTela(r.conta, tela[gemaDoId(r.usar ?? '')]?.fator), skills: r.skills.map((s) => (s.jogo && tela[s.gema] ? { ...s, jogo: s.jogo * tela[s.gema].fator, ...(s.painel != null ? { painel: s.painel * tela[s.gema].fator } : {}) } : s)) };
}
/** Dano ao longo do tempo não entra no DPS do painel do jogo: quem vive dele é julgado pela conta inteira. */
const DOT = 0.05;
/**
 * A comparação de peça julga o dano pelo número que a pessoa vê no jogo. Quem escolheu um inimigo quer saber contra ele, e aí vale a outra conta.
 * As contas entram juntas: ou todas usam o número do jogo, ou nenhuma.
 */
export function julgaPeloJogo(antes: Conta, novos: Conta[], cenario: string): boolean {
  if (cenario !== 'build' || !(antes.jogo && antes.jogo.dps > 0)) return false;
  return [antes, ...novos].every((c) => (c.jogo || c.dps <= 0) && (c.of['TotalDotDPS'] ?? 0) <= c.dps * DOT);
}
export const peloJogo = (c: Conta): Conta => ({ ...c, peloJogo: true, ...(c.jogo ? {} : { jogo: { dps: 0, medio: 0, velocidade: 0 } }) });
