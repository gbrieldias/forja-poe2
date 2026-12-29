// O que trocar primeiro: lê o momento da pessoa, escolhe os pesos e põe as peças em ordem.
// Cada número vem de uma conta inteira do Path of Building. Só os pesos são critério da Forja, e a tela diz quais são e por quê.
// Nada aqui depende de classe, habilidade ou build.
import { rotulo } from './constantes';
import { buildFarm, gargalo, relogioCurto } from './farm';
import { medida, MEDIDAS, nomeObjetivo, PERDA, PROPRIO } from './objetivos';
import type { EstadoMapas, Medida, Medidas, MinimosResist, Momento, Objetivo, OrdemTroca, PecaOrdem, RunaOrdem } from './tipos';

/** Todas as peças são medidas com o mesmo esforço: dois prefixos e dois sufixos, no menor valor do melhor tier até este nível. */
export const ESFORCO: [number, number] = [2, 2], NIVEL_ATRIBUTO = 75;
/** Ganho a partir do qual vale mandar alguém gastar. Runa custa menos, então pede menos; encaixe vazio, menos ainda. */
export const VALE_PECA = 3, VALE_RUNA = 1, VALE_TROCAR_RUNA = 2;
const FIM_DE_JOGO = 65, CAOS_BAIXO = 30;
const N = (x: number): string => Math.round(x).toLocaleString('pt-BR');

export interface DadosMomento { ficha: Record<string, number>; nivel: number; objetivo: Objetivo; minimos: MinimosResist; /** nulo quando a build não é a da pessoa */ mapas: EstadoMapas | null; /** a pessoa pediu a ordem pelo objetivo da build, e não pelo momento */ fixo?: boolean }
/** O que pesa mais agora. O objetivo da build só vale quando a pessoa pede: ele costuma ser escolhido uma vez e esquecido. */
export function momento(d: DadosMomento): Momento {
  if (d.fixo) return { id: 'escolhido', nome: nomeObjetivo(d.objetivo), objetivo: d.objetivo, motivos: ['É o objetivo que você escolheu para esta build. O momento não entra na conta.'] };
  const pesos: Medidas = { dps: 1, ehp: 1 }, motivos: string[] = [], b = buildFarm(d.ficha), m = d.nivel >= FIM_DE_JOGO ? d.mapas : null, g = m ? gargalo(m.lista, b, m.farm.raridade) : null;
  let id: Momento['id'] = 'equilibrio', nome = 'Dano e defesa por igual';
  if (g?.id === 'defesa') { id = 'defesa'; nome = 'Defesa primeiro'; pesos.ehp = 2; pesos.golpe = 0.5; motivos.push(`Você morreu em ${g.mortes} dos últimos ${g.n} mapas de nível 78 ou mais: a defesa vale o dobro do dano.`); }
  else if (g?.id === 'dano') { id = 'dano'; nome = 'Dano primeiro'; pesos.dps = 2; motivos.push(`Quase sem mortes, mas metade dos seus últimos ${g.n} mapas de nível 78 ou mais passou de ${relogioCurto(g.tempo)}: o dano vale o dobro da defesa.`); }
  else if (g?.id === 'raridade') { id = 'raridade'; nome = 'Raridade, sem perder força'; pesos.raridade = 0.75; motivos.push(`Dano e defesa dão conta dos seus mapas. Falta raridade: ${N(b.raridade)}% de ${m!.farm.raridade}%, a meta do Fubgun para farmar.`); }
  else if (g) motivos.push('Seus últimos mapas foram rápidos e quase sem mortes: dano e defesa valem o mesmo.');
  else motivos.push(m ? 'Ainda não há 5 mapas de nível 78 ou mais no registro: dano e defesa valem o mesmo.' : 'Dano e defesa valem o mesmo.');
  if (m && pesos.raridade == null && b.raridade > 0 && b.raridade < m.farm.raridade) { pesos.raridade = 0.25; motivos.push(`A raridade que você já tem (${N(b.raridade)}%) entra na conta, para nenhuma troca jogar ela fora sem compensar.`); }
  for (const [k, c, q, min] of [['fogo', 'FireResist', 'fogo', d.minimos.fire], ['frio', 'ColdResist', 'frio', d.minimos.cold], ['raio', 'LightningResist', 'raio', d.minimos.lightning]] as const)
    if (min != null && (d.ficha[c] ?? 0) < min) { pesos[k] = 0.5; motivos.push(`Resistência a ${q} em ${N(d.ficha[c] ?? 0)}%, abaixo de ${min}%: subir ela conta pontos.`); }
  if (m && b.caos < CAOS_BAIXO && b.golpe.caos > 0 && b.golpe.caos * 2 < b.golpe.elemental) { pesos.caos = 0.25; motivos.push(`Caos é um ponto fraco: resistência em ${N(b.caos)}%, e um golpe de ${N(b.golpe.caos)} já mata, contra ${N(b.golpe.elemental)} de elemental.`); }
  return { id, nome, objetivo: { id: PROPRIO, pesos, minimos: d.objetivo.minimos }, motivos };
}

/** Faz falta para qualquer um, mesmo quando não pesa na conta: quem perde precisa saber. */
const SEMPRE = new Set<Medida>(['movimento', 'raridade']);
const caiu = (v: Medidas, o: Objetivo): typeof MEDIDAS => MEDIDAS.filter((m) => ((o.pesos[m.id] ?? 0) > 0 || SEMPRE.has(m.id)) && (v[m.id] ?? 0) <= -PERDA);
/** Trocar um lado pelo outro só compensa quando o ganho é pelo menos metade do que se perde: +4 no total não paga −17% de dano. */
export const compensa = (ganho: number, v: Medidas, o: Objetivo): boolean => ganho >= Math.max(VALE_PECA, ...caiu(v, o).filter((m) => (o.pesos[m.id] ?? 0) > 0).map((m) => -v[m.id]! / 2));
/** O que a troca tira daquilo que pesa agora. */
export const perdas = (v: Medidas, o: Objetivo): string[] => caiu(v, o).map((m) => `${m.nome} ${sinal(m.id, v[m.id]!)}`);
/** `+12%`, ou `+12 pontos` quando a medida já é uma porcentagem. */
export function sinal(id: Medida, x: number): string { const n = `${x > 0 ? '+' : '−'}${Math.abs(x).toLocaleString('pt-BR', { maximumFractionDigits: Math.abs(x) < 10 ? 1 : 0 })}`; return medida(id).escala === 'pontos' ? `${n} ${Math.abs(x) === 1 ? 'ponto' : 'pontos'}` : `${n}%`; }

/** Vale trocar primeiro o que dá mais pelo mesmo esforço. A que só soma vem antes da que tira de um lado para pôr no outro, e o que quebra a build vai para o fim. */
export function poeEmOrdem(l: PecaOrdem[]): PecaOrdem[] { return [...l].sort((a, b) => Number(b.vale) - Number(a.vale) || Number(!!a.quebra) - Number(!!b.quebra) || Number(!!a.perde.length) - Number(!!b.perde.length) || b.ganho - a.ganho); }
/** Encaixe vazio primeiro: não se perde nada para encher. */
export function runasEmOrdem(l: RunaOrdem[]): RunaOrdem[] { return l.filter((r) => r.ganho >= (r.sai ? VALE_TROCAR_RUNA : VALE_RUNA)).sort((a, b) => Number(!!a.sai) - Number(!!b.sai) || b.ganho - a.ganho); }

/** `Weapon 2` diz pouco para quem usa arco: ali é a aljava. */
export const lugarDe = (slot: string, categoria = ''): string => (/quiver/i.test(categoria) ? 'Aljava' : rotulo(slot));
const E = (l: string[]): string => l.length < 2 ? (l[0] ?? '') : l.slice(0, -1).join(', ') + ' e ' + l.at(-1);
export const dizRuna = (r: RunaOrdem): string => r.sai ? `${r.pt || r.nome} no lugar de ${r.saiPt || r.sai} (${r.lugar})` : `${r.pt || r.nome} no encaixe vazio (${r.lugar})`;
/** O resumo em um passo, para O que fazer agora e o quadro do jogo. Nulo quando nada vale a troca. */
export function dizTroca(o: OrdemTroca | null): { titulo: string; porque: string; faz: string[] } | null {
  if (!o) return null;
  const l = o.pecas.filter((p) => p.vale), p = l[0], r = o.runas[0];
  if (!p && !r) return null;
  const runa = r ? `${dizRuna(r)}.` : '';
  if (!p) return { titulo: `Troque uma runa: ${r.lugar}`, porque: 'Nenhuma peça nova compensa agora.', faz: [runa] };
  return { titulo: `Troque primeiro: ${p.lugar}`, porque: `${o.momento.nome}. É a peça que mais melhora a sua build pelo mesmo esforço.`,
    faz: [`Procure uma rara com ${E(p.linhas)}.`, ...(runa ? [`Antes, que sai mais barato: ${runa}`] : []), ...(p.perde.length ? [`Em troca, perde: ${E(p.perde)}.`] : []), ...(l.length > 1 ? [`Na sequência: ${E(l.slice(1, 4).map((x) => x.lugar))}.`] : [])] };
}
