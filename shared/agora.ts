// O que fazer agora: junta o que a Forja já sabe (registro do jogo, Rota, Atlas, contas da build e guia) numa ordem só.
// A ordem do endgame é a do Fubgun na 1.0, e o Maxroll concorda com o começo: missão da Fortress, Conquerors of the Atlas uma vez,
// Atlas cheio, uma liga, Masters por último. As fontes estão em dados/mapas/rota.json. O que é conta ou sugestão da Forja é dito como tal.
// Nada aqui depende de classe, habilidade ou build.
import type { EstadoMapas, MapaFeito, ParadaRota } from './tipos';

export interface PassoAgora {
  id: 'registro' | 'campanha' | 'mapa' | 'resist' | 'mortes' | 'tier' | 'parada' | 'conq' | 'encher' | 'liga' | 'mestres' | 'atlas' | 'guia';
  titulo: string; porque: string;
  /** como fazer, uma coisa por linha */
  faz: string[];
  /** a tela que ajuda, e o nome do botão */
  vai: [rota: string, texto: string] | null;
  /** parada que o registro não vê: a pessoa marca */
  marca?: string;
}
export interface DadosAgora {
  mapas: EstadoMapas | null;
  nivel: number;
  /** resistências abaixo do mínimo; nulo quando a build não é a da pessoa ou está incompleta: número pela metade não vira conselho */
  resist: { nome: string; tem: number; min: number }[] | null;
  /** o que mais falta para chegar no guia escolhido */
  guia: string;
  /** quanto custam hoje as duas chaves do Arbiter of Divinity, já escrito; vazio sem preço */
  entrada?: string;
}
export interface Etapa { id: 'missao' | 'conq' | 'atlas' | 'liga' | 'mestres'; nome: string; tem: number; de: number; estado: 'feita' | 'agora' | 'depois' }

/** Quantos dos últimos mapas contam, e com quantas mortes a Forja sugere baixar o tier. */
export const ULTIMOS = 5, MORTES = 2;
const TOPO = 15;
/**
 * O maior tier que um mapa deste nível pode ter tido. O registro do jogo só mostra o nível da área: sem bônus ele é 64 + tier, e o T15 abre no 79.
 * Irradiated e corrupção somam nível sem mudar a Waystone (um T15 irradiado abre no 80), então o tier de verdade pode ser menor, nunca maior.
 */
export const tierMaximo = (nivel: number): number => Math.max(0, nivel - 64);
/** O nível de área em que a pessoa está morrendo: `n` dos últimos mapas dele tiveram morte. Nulo quando há poucos mapas ou poucas mortes. */
export function morrendo(l: MapaFeito[]): { nivel: number; n: number } | null {
  const fora = l.filter((m) => !m.dentro), nivel = fora.at(-1)?.nivel ?? 0, v = fora.filter((m) => m.nivel === nivel).slice(-ULTIMOS), n = v.filter((m) => m.mortes).length;
  return v.length === ULTIMOS && n >= MORTES && nivel > 65 ? { nivel, n } : null;
}
/** Até que tier os mapas terminados podem ter ido. Para em T15: acima dele só há corrupção. */
export const teto = (l: MapaFeito[]): number => Math.min(TOPO, l.reduce((s, m) => (m.vale ? Math.max(s, tierMaximo(m.nivel)) : s), 0));
/** Segundos de um mapa ao outro, com hideout: a metade dos últimos doze. Pausa longa e mapa sem par não entram. Nulo com menos de quatro. */
export function ciclo(l: MapaFeito[]): number | null {
  const v = l.slice(1).flatMap((m, i) => { const d = m.t - l[i].t; return l[i].vale && d >= 60 && d <= 1500 ? [d] : []; }).slice(-12).sort((a, b) => a - b);
  return v.length < 4 ? null : v[v.length >> 1];
}
const nome = (x: { nome: string; pt: string }): string => (x.pt && x.pt !== x.nome ? `${x.nome} (${x.pt})` : x.nome);
const E = (l: string[]): string => l.length < 2 ? (l[0] ?? '') : l.slice(0, -1).join(', ') + ' e ' + l.at(-1);
const tempo = (s: number): string => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.round(m / 60)} h`; };

/** Em que ponto do endgame a pessoa está. */
export function etapas(m: EstadoMapas): Etapa[] {
  const mao = (id: string): ParadaRota | undefined => m.rota.paradas.find((p) => p.id === id), missao = m.rota.paradas.filter((p) => !p.mao), pr = m.atlas.principal;
  const l = ligaDe(m), e: Omit<Etapa, 'estado'>[] = [{ id: 'missao', nome: 'Missão da Fortress', tem: missao.filter((p) => p.feita).length, de: missao.length }];
  if (mao('conq')) e.push({ id: 'conq', nome: 'Conquerors, uma vez', tem: +mao('conq')!.feita, de: 1 });
  e.push({ id: 'atlas', nome: 'Encher o Atlas', tem: Math.min(pr.tem, pr.de), de: pr.de }, { id: 'liga', nome: l?.nome ?? 'Uma liga', tem: l?.tem ?? 0, de: l?.de ?? 1 });
  if (mao('mestres')) e.push({ id: 'mestres', nome: 'Masters', tem: +mao('mestres')!.feita, de: 1 });
  const i = e.findIndex((x) => x.tem < x.de);
  return e.map((x, k) => ({ ...x, estado: x.tem >= x.de ? 'feita' : k === i ? 'agora' : 'depois' }));
}
/** A liga que a Rota recomenda, ou a que a pessoa mais adiantou. Nenhuma das duas: ela escolhe. */
function ligaDe(m: EstadoMapas): EstadoMapas['rota']['ligas'][number] | undefined {
  const l = m.rota.ligas, falta = l.filter((x) => x.tem < x.de);
  return falta.find((x) => x.nome === m.atlas.liga.nome) ?? falta.filter((x) => x.tem).sort((a, b) => b.tem - a.tem)[0] ?? l.filter((x) => x.tem >= x.de && x.de)[0];
}

export function agora(d: DadosAgora): PassoAgora[] {
  const m = d.mapas;
  if (!m) return [];
  if (!m.ligado) return [{ id: 'registro', titulo: 'Ligue a leitura do registro do jogo', porque: 'É dele que saem os mapas, as mortes e os pontos do Atlas.', faz: [m.texto === 'desligado' ? 'Fica em Ajustes. A Forja só lê o arquivo que o próprio jogo grava.' : m.texto], vai: ['ajustes', 'Abrir Ajustes'] }];
  const passos: PassoAgora[] = [], r = m.rota, l = m.lista, aqui = l.find((x) => x.dentro), parada = r.paradas.find((p) => p.id === r.proxima), alto = teto(l), et = etapas(m);
  const falta = (id: Etapa['id']): boolean => et.some((x) => x.id === id && x.tem < x.de), mo = morrendo(l), naParada = !!aqui && !!parada && aqui.parada === parada.id, lg = ligaDe(m);
  const doryani = alto > 1 ? 'Doryani vende Waystones por ouro, até um tier abaixo da mais alta que você terminou. O estoque renova quando você sobe de nível.' : 'Doryani vende Waystone T1 por ouro.';
  if (!l.length && d.nivel < 65 && !r.paradas.some((p) => p.feita)) {
    passos.push({ id: 'campanha', titulo: 'Termine a campanha', porque: 'O Atlas abre depois dela.', faz: ['Guarde as Waystones que caírem: três iguais no Reforging Bench viram uma do tier seguinte, e você começa os mapas mais alto.'], vai: null });
    return guia(passos, d);
  }
  if (aqui && !naParada) {
    const torre = /^MapPrecursorTower|^MapUniqueInitialTower/.test(aqui.id), conhecidos = l.filter((x) => x.id === aqui.id && x.vale), f: string[] = [];
    if (torre) f.push('Suba direto, mate o chefe e ative o Precursor Beacon. Torre dentro da Fortress dá 2 pontos do Atlas.');
    else if (falta('missao') || falta('atlas')) f.push('Vá direto ao chefe, sem limpar o mapa inteiro. No caminho, pegue os Shrines: eles deixam você mais forte.', 'Tem um Precursor Relay no fim? Ative: é 1 ponto do Atlas.');
    else if (lg) f.push(`Faça primeiro ${lg.nome}, se o mapa tiver. O chefe fica por último.`);
    if (falta('missao')) f.push('Mecânica de liga: faça uma de cada tipo só na primeira vez, porque abre a missão dela. As outras rendem mais com o Atlas cheio.');
    if (aqui.mortes) f.push(aqui.nivel > 65 ? 'Você já morreu aqui. Se acontecer de novo, saia e use uma Waystone de um tier abaixo.' : 'Você já morreu aqui. Olhe as resistências antes de voltar.');
    passos.push({ id: 'mapa', titulo: `Termine ${nome(aqui)}`, porque: conhecidos.length ? `Você já fez este mapa ${conhecidos.length === 1 ? 'uma vez' : conhecidos.length + ' vezes'}, em ${tempo(conhecidos.reduce((s, x) => s + x.tempo, 0) / conhecidos.length)} na média.` : '', faz: f, vai: null });
  }
  if (naParada) passos.push({ id: 'parada', titulo: `Você está na parada: ${nome(parada!)}`, porque: parada!.texto, faz: riscos(parada!, l), vai: ['rota', 'Ver a Rota'] });
  if (d.resist?.length) passos.push({ id: 'resist', titulo: `Suba a resistência a ${E(d.resist.map((x) => x.nome))}`, porque: `Está abaixo do mínimo que você marcou: ${E(d.resist.map((x) => `${x.nome} ${Math.round(x.tem)}% de ${x.min}%`))}.`, faz: ['Troque a peça que menos rende por uma com essa resistência.'], vai: ['melhorar', 'Melhorar uma peça'] });
  // nos dois Arbiters a tentativa é livre: morrer nos mapas não é motivo para adiar
  if (mo && !(parada && !parada.tier)) passos.push({ id: 'mortes', titulo: 'Use Waystones de um tier abaixo por alguns mapas', porque: `Você morreu em ${mo.n} dos últimos ${ULTIMOS} mapas de nível ${mo.nivel}.`, faz: ['Sugestão da Forja, pelas mortes do registro. Volte quando parar de morrer.'], vai: ['tempos', 'Ver os mapas'] });
  if (parada && !naParada) {
    if (parada.tier > alto) passos.push({ id: 'tier', titulo: `Suba a Waystone até T${parada.tier}`, porque: alto ? `${nome(parada)} pede T${parada.tier}. O mapa de nível mais alto que você terminou foi, no máximo, T${alto}.` : `${nome(parada)} pede T${parada.tier}.`, faz: ['Só o Powerful Map Boss solta Waystone um tier acima. Ponha nele a sua mais alta, e escolha o caminho que passa por mais deles.', `${doryani} Três iguais no Reforging Bench viram uma do tier seguinte.`, 'Achou uma mais alta barata para comprar, e aguenta? Também vale.'], vai: ['tempos', 'Ver os mapas'] });
    passos.push({ id: 'parada', titulo: `Próxima parada: ${nome(parada)}`, porque: parada.texto, faz: [parada.tier ? `Precisa de Waystone T${parada.tier} ou maior.` : 'Não precisa de Waystone, e a tentativa é livre: abriu, entre.', ...riscos(parada, l), ...(parada.tier > alto ? [] : [`Até lá, o caminho com menos mapas.${alto >= TOPO ? ' Os de passagem podem ir com as Waystones que o Doryani vende por ouro.' : ' Com dois caminhos iguais, o que tem mais Powerful Map Bosses.'}`])], vai: ['rota', 'Ver a Rota'] });
  } else if (!parada) {
    const conq = r.paradas.find((p) => p.id === 'conq'), mestres = r.paradas.find((p) => p.id === 'mestres'), pr = m.atlas.principal, n = pr.de - pr.tem, c = ciclo(l);
    if (conq && !conq.feita) passos.push({ id: 'conq', titulo: 'Faça Conquerors of the Atlas uma vez', porque: 'Dá raridade permanente em todos os mapas: 1% por castelo da sua facção. Vem antes de investir em Tablets.', faz: ['Escolha a facção no Last Bastion, perto do começo do Atlas. Conquiste três castelos e vença o chefe vampiro.', 'Nos mapas de passagem da guerra, use Waystone T1: gasta bem menos War Supplies. Nos que dão War Supplies, use T15.', 'Acabaram os War Supplies? Siga com o próximo passo e volte depois.'], vai: null, marca: 'conq' });
    if (n > 0) passos.push({ id: 'encher', titulo: `Encha o Atlas: ${n === 1 ? 'falta 1 ponto' : `faltam ${n} pontos`}`, porque: `O registro viu ${pr.tem} de ${pr.de} pontos gastos.${c ? ` No seu ritmo, ${tempo(c)} por mapa com o hideout, são até ${n} mapas e ${tempo(c * n)}. É uma estimativa: torres e chefe encurtam.` : ''}`, faz: ['Mapa com ícone dentro da Fortress: 1 ponto. Ative o Precursor Relay no fim.', 'Precursor Tower dentro da Fortress: 2 pontos.', `Arbiter of Divinity de novo: 3 pontos por vitória. As chaves saem dos Halls de fora da Fortress ou da Currency Exchange${d.entrada ? `, e as duas custam ${d.entrada} hoje` : ''}.`, 'Pule o mapa com modificador que a sua build não aguenta: sobram outros.'], vai: ['atlas', 'Ver o Atlas'] });
    if (falta('liga')) {
      if (lg && lg.tem < lg.de) passos.push({ id: 'liga', titulo: `${n > 0 ? 'Depois, junte' : 'Junte'} os pontos de ${lg.nome}`, porque: `Nesta árvore você tem ${lg.tem} de ${lg.de}.`, faz: [lg.texto, ...m.atlas.rumo.filter((x) => x.liga === lg.nome).slice(0, 1).map((x) => `Ganhou ponto? O próximo é ${nome(x)}. A ordem inteira está no Atlas.`)], vai: ['atlas', 'Ver o Atlas'] });
      else passos.push({ id: 'liga', titulo: n > 0 ? 'Depois, escolha uma liga' : 'Escolha uma liga para farmar', porque: 'Uma só: cada liga tem a árvore dela, e os pontos se somam no mesmo farm.', faz: ['Mais fáceis no começo: Abyss, Expedition e Ritual. Breach pede um pouco mais de prática.', 'Deixe para depois: Delirium, que é difícil, e Temple, que é complicado.'], vai: ['rota', 'Ver as ligas'] });
    }
    if (mestres && !mestres.feita) passos.push({ id: 'mestres', titulo: 'Por último, os Masters of the Atlas', porque: 'São os que mais demoram e os que menos mudam os seus mapas.', faz: ['Comece pela Hilda, que é a mais rápida: três chefes que ela marca no mapa.', 'Doryani: três Corrupted Nexus e o chefe. Jado: os mapas de anomalia, a partir do Sealed Vault.'], vai: null, marca: 'mestres' });
  }
  const a = m.atlas.rumo.find((x) => x.lado === 1 && x.aberto);
  if (a) passos.push({ id: 'atlas', titulo: `Ponto do Atlas: ${nome(a)}`, porque: [a.porque, a.opcao && `Escolha: ${a.opcao}`].filter(Boolean).join('. ') + '.', faz: [`O registro não mostra se você tem ponto livre. Se tiver, é este${a.nos.length > 1 ? `, a ${a.nos.length} pontos: comece por ${a.clica}` : ''}.`], vai: ['atlas', 'Ver o Atlas'] });
  return guia(passos, d);
}
/** O que pode dar errado na parada, com os números da própria pessoa. */
function riscos(p: ParadaRota, l: MapaFeito[]): string[] {
  if (p.tier < TOPO) return [];
  const v = l.filter((m) => !m.dentro && tierMaximo(m.nivel) >= TOPO).slice(-10), n = v.filter((m) => m.mortes).length;
  return ['Sugestão da Forja: use uma T15 sem modificador. O prêmio da missão é fixo, e modificador só aumenta o risco.', ...(v.length < 5 ? [] : [n ? `Nos seus últimos ${v.length} mapas de nível 79 ou mais, você morreu em ${n}. Aqui, uma morte perde a tentativa.` : `Você fez os últimos ${v.length} mapas de nível 79 ou mais sem morrer: bom sinal.`])];
}
function guia(passos: PassoAgora[], d: DadosAgora): PassoAgora[] {
  if (d.guia) passos.push({ id: 'guia', titulo: d.guia, porque: 'É o que mais falta para a sua build chegar no guia que você segue.', faz: [], vai: ['diferencas', 'Ver as diferenças'] });
  return passos;
}
