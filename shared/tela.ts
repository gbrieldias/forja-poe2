// O DPS que o painel do jogo mostra é o ponto de partida: a conta diz quanto cada troca muda, e a mudança entra em cima dele.
import type { Conta, DpsTela, Resumo } from './tipos';

/** Longe demais, o que está errado é a build ou a leitura. Esticar a conta até lá esconderia o problema. */
const LONGE = 1.5;
export const fatorTela = (jogo: number, conta: number): number | null => { const f = jogo / conta; return conta > 0 && f >= 1 / LONGE && f <= LONGE ? f : null; };
/** A habilidade do identificador que o motor usa: "Ice Shot#1". */
export const gemaDoId = (id: string): string => id.replace(/#\d+$/, '');
export function naTela(c: Conta, f?: number): Conta {
  if (!f || !c.jogo) return c;
  const { semRage, comRage } = c.jogo;
  return { ...c, jogo: { ...c.jogo, dps: c.jogo.dps * f, ...(semRage != null ? { semRage: semRage * f } : {}), ...(comRage != null ? { comRage: comRage * f } : {}), fator: f } };
}
export function resumoNaTela<T extends Resumo>(r: T, tela: Record<string, DpsTela> = {}): T {
  if (!Object.keys(tela).length) return r;
  return { ...r, conta: r.conta && naTela(r.conta, tela[gemaDoId(r.usar ?? '')]?.fator), skills: r.skills.map((s) => (s.jogo && tela[s.gema] ? { ...s, jogo: s.jogo * tela[s.gema].fator } : s)) };
}
