// Quanto um farm rendeu para a própria pessoa. Só entra o que ela registra: a Forja não vê o que cai no chão e não adivinha.
export interface ItemRenda { nome: string; qt: number; /** valor de cada um em Divine Orbs, na hora do registro */ cada: number; /** prêmio raro, que sozinho muda a média */ raro?: boolean }
export interface Sessao { id: string; farm: string; personagem: string; liga: string; de: number; ate: number | null; /** segundos parados antes de fechar */ mapas: number; minutos: number; gastos: ItemRenda[]; ganhos: ItemRenda[] }
export interface ContaRenda { sessoes: number; mapas: number; horas: number; gasto: number; ganho: number; lucro: number; porHora: number | null; porMapa: number | null; /** sem os prêmios raros */ semRaros: { lucro: number; porHora: number | null; porMapa: number | null }; temRaro: boolean; amostra: 'pouca' | 'media' | 'boa' }
/** Critério da Forja: com menos mapas que isto, um prêmio só decide a média. */
export const AMOSTRA = { media: 20, boa: 60 };
const soma = (l: ItemRenda[]): number => l.reduce((s, x) => s + x.qt * x.cada, 0);
export function contaRenda(l: Sessao[]): ContaRenda {
  const mapas = l.reduce((s, x) => s + x.mapas, 0), horas = l.reduce((s, x) => s + x.minutos, 0) / 60, gasto = l.reduce((s, x) => s + soma(x.gastos), 0), ganho = l.reduce((s, x) => s + soma(x.ganhos), 0), raros = l.reduce((s, x) => s + soma(x.ganhos.filter((g) => g.raro)), 0);
  const por = (v: number, n: number): number | null => (n > 0 ? v / n : null), lucro = ganho - gasto;
  return { sessoes: l.length, mapas, horas, gasto, ganho, lucro, porHora: por(lucro, horas), porMapa: por(lucro, mapas), semRaros: { lucro: lucro - raros, porHora: por(lucro - raros, horas), porMapa: por(lucro - raros, mapas) }, temRaro: raros > 0, amostra: mapas >= AMOSTRA.boa ? 'boa' : mapas >= AMOSTRA.media ? 'media' : 'pouca' };
}
export const DIZ_AMOSTRA: Record<ContaRenda['amostra'], string> = {
  pouca: `Menos de ${AMOSTRA.media} mapas: a média ainda pode mudar bastante.`, media: `De ${AMOSTRA.media} a ${AMOSTRA.boa - 1} mapas: já dá uma ideia, com variação.`, boa: `${AMOSTRA.boa} mapas ou mais: serve para comparar com outros farms seus.`,
};
/** Por estratégia, do maior lucro por hora para o menor. Quem não tem tempo registrado vai para o fim. */
export function porFarm(l: Sessao[]): { farm: string; c: ContaRenda }[] {
  return [...new Set(l.map((x) => x.farm))].map((farm) => ({ farm, c: contaRenda(l.filter((x) => x.farm === farm)) })).sort((a, b) => (b.c.porHora ?? -Infinity) - (a.c.porHora ?? -Infinity) || a.farm.localeCompare(b.farm));
}
