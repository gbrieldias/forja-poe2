// O que fazer agora: junta o que a Forja já sabe (registro do jogo, Rota, Atlas, contas da build e guia) numa ordem só.
// A ordem do endgame é a do Fubgun na 1.0, e o Maxroll concorda com o começo: missão da Fortress, Conquerors of the Atlas uma vez,
// Atlas cheio, uma liga, Masters por último. As fontes estão em dados/mapas/rota.json. O que é conta ou sugestão da Forja é dito como tal.
// Nada aqui depende de classe, habilidade ou build.
import { custoDaParada, decisoes, dizTablet, faseFarm, gargalo, ligaFarm, planoLiga, relogioCurto, type BuildFarm } from './farm';
import type { EstadoMapas, MapaFeito, ParadaRota } from './tipos';
import { conta, junta as E } from './texto';

export interface PassoAgora {
  id: 'registro' | 'campanha' | 'mapa' | 'resist' | 'mortes' | 'tier' | 'parada' | 'conq' | 'encher' | 'build' | 'troca' | 'liga' | 'farm' | 'mestres' | 'atlas' | 'guia';
  titulo: string; porque: string;
  /** como fazer, uma coisa por linha */
  faz: string[];
  /** a tela que ajuda, e o nome do botão */
  vai: [rota: string, texto: string] | null;
  /** parada que o registro não vê: a pessoa marca */
  marca?: string;
  /** de que mapa, parada ou peça o passo fala: a marca vale só para este */
  vez?: string;
}
/** Um item da lista de uma etapa. `parada`: a marca é a mesma da Rota do Atlas; `ve`: a Forja já sabe pelo registro, e não há o que marcar. */
export interface ItemEtapa { chave: string; texto: string; nota: string; feito: boolean; parada?: string; ve?: boolean }
export interface DadosAgora {
  mapas: EstadoMapas | null;
  nivel: number;
  /** resistências abaixo do mínimo; nulo quando a build não é a da pessoa ou está incompleta: número pela metade não vira conselho */
  resist: { nome: string; tem: number; min: number }[] | null;
  /** o que mais falta para chegar no guia escolhido */
  guia: string;
  /** defesa e raridade pela conta; nulo quando a build não é a da pessoa ou está incompleta */
  build?: BuildFarm | null;
  /** o que trocar primeiro na build; nulo quando ainda não há conta, ou nada compensa */
  troca?: { titulo: string; porque: string; faz: string[] } | null;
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
const tempo = (s: number): string => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.round(m / 60)} h`; };

/** Como cada marca é guardada: pela primeira frase, sem os números. O tempo, o preço e a sugestão que vem depois mudam a cada mapa sem mudar o passo. */
export function chaveDe(passo: string, texto: string, vez = ''): string {
  return `${passo}${vez && '@' + vez}|${texto.split(/\. (?=\p{Lu})/u)[0].replace(/\.$/, '').replace(/\d[\d.,]*(?: ?(?:h|min|s)\b)?%?/g, '#').replace(/#(?: #)+/g, '#')}`.slice(0, 200);
}
/** O que fazer nas duas etapas que o registro não vê. */
const COMO = {
  conq: ['Escolha a facção no Last Bastion, perto do começo do Atlas. Conquiste três castelos e vença o chefe vampiro.', 'Nos mapas de passagem da guerra, use Waystone T1: gasta bem menos War Supplies. Nos que dão War Supplies, use T15.', 'Acabaram os War Supplies? Siga com o próximo passo e volte depois.'],
  mestres: ['Comece pela Hilda, que é a mais rápida: três chefes que ela marca no mapa.', 'Doryani: três Corrupted Nexus e o chefe.', 'Jado: os mapas de anomalia, a partir do Sealed Vault.'],
};
/** A lista de uma etapa, feita ou não: a pessoa pode voltar a qualquer uma para conferir. `passos`: os de agora, que já trazem o como fazer com os números dela. */
export function listaDaEtapa(m: EstadoMapas, id: Etapa['id'], passos: PassoAgora[]): { porque: string; itens: ItemEtapa[]; parada?: string; vai: [rota: string, texto: string] } {
  const marcados = new Set(m.marcados), p = (x: string) => m.rota.paradas.find((y) => y.id === x), dicas = (passo: string, l: string[]): ItemEtapa[] => l.map((texto) => { const chave = chaveDe(passo, texto); return { chave, texto, nota: '', feito: marcados.has(chave) }; });
  if (id === 'missao') return { porque: 'As paradas da missão, na ordem. A marca é a mesma da Rota do Atlas.', vai: ['rota', 'Ver a Rota'], itens: m.rota.paradas.filter((x) => !x.mao).map((x) => ({ chave: x.id, texto: nome(x), nota: x.texto, feito: x.feita, parada: x.id })) };
  if (id === 'conq' || id === 'mestres') return { porque: p(id)?.texto ?? '', parada: id, vai: ['rota', 'Ver a Rota'], itens: dicas(id, COMO[id]) };
  if (id === 'atlas') {
    const pr = m.atlas.principal, faz = passos.find((x) => x.id === 'encher')?.faz ?? comoEncher(m, ciclo(m.lista), teto(m.lista), '');
    return { porque: `O registro viu ${Math.min(pr.tem, pr.de)} de ${pr.de} pontos gastos.`, vai: ['atlas', 'Ver o Atlas'], itens: dicas('encher', faz) };
  }
  const l = ligaDe(m), n = l && m.atlas.nucleo[l.nome], falta = new Set(m.atlas.rumo.filter((x) => x.lado === 2 && x.liga === l?.nome).map((x) => x.nome));
  return { porque: l ? `Você tem ${l.tem} de ${l.de} pontos em ${l.nome}. ${l.texto}` : 'Escolha uma liga para farmar.', vai: ['atlas', 'Ver o Atlas'], itens: (n?.nomes ?? []).map((x) => ({ chave: 'liga|' + x, texto: x, nota: '', feito: !falta.has(x), ve: true })) };
}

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
/** A liga do farm; completa, a próxima que a pessoa mais adiantou. */
function ligaDe(m: EstadoMapas): EstadoMapas['rota']['ligas'][number] | undefined {
  const l = ligaFarm(m);
  return l && l.tem >= l.de ? (m.rota.ligas.filter((x) => x.tem && x.tem < x.de).sort((a, b) => b.tem - a.tem)[0] ?? l) : l;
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
    passos.push(noMapa(m, aqui, ciclo(l)));
  }
  if (naParada) passos.push({ id: 'parada', titulo: `Você está na parada: ${nome(parada!)}`, porque: parada!.texto, faz: riscos(parada!, l), vai: ['rota', 'Ver a Rota'], vez: parada!.id });
  if (d.resist?.length) passos.push({ id: 'resist', titulo: `Suba a resistência a ${E(d.resist.map((x) => x.nome))}`, porque: `Está abaixo do mínimo que você marcou: ${E(d.resist.map((x) => `${x.nome} ${Math.round(x.tem)}% de ${x.min}%`))}.`, faz: ['Troque a peça que menos rende por uma com essa resistência.'], vai: ['melhorar', 'Melhorar equipamento'], vez: d.resist.map((x) => x.nome).join() });
  // nos dois Arbiters a tentativa é livre: morrer nos mapas não é motivo para adiar
  if (mo && !(parada && !parada.tier)) passos.push({ id: 'mortes', titulo: 'Use Waystones de um tier abaixo por alguns mapas', porque: `Você morreu em ${mo.n} dos últimos ${ULTIMOS} mapas de nível ${mo.nivel}.`, faz: ['Sugestão da Forja, pelas mortes do registro. Volte quando parar de morrer.'], vai: ['tempos', 'Ver os mapas'], vez: `${mo.nivel}` });
  if (parada && !naParada) {
    if (parada.tier > alto) passos.push({ id: 'tier', titulo: `Suba a Waystone até T${parada.tier}`, porque: alto ? `${nome(parada)} pede T${parada.tier}. O mapa de nível mais alto que você terminou foi, no máximo, T${alto}.` : `${nome(parada)} pede T${parada.tier}.`, faz: ['Só o Powerful Map Boss solta Waystone um tier acima. Ponha nele a sua mais alta, e escolha o caminho que passa por mais deles.', `${doryani} Três iguais no Reforging Bench viram uma do tier seguinte.`, 'Achou uma mais alta barata para comprar, e aguenta? Também vale.'], vai: ['tempos', 'Ver os mapas'], vez: `${parada.tier}` });
    passos.push({ id: 'parada', titulo: `Próxima parada: ${nome(parada)}`, porque: parada.texto, faz: [parada.tier ? `Precisa de Waystone T${parada.tier} ou maior.` : 'Não precisa de Waystone, e a tentativa é livre: abriu, entre.', ...riscos(parada, l), ...(parada.tier > alto ? [] : [`Até lá, o caminho com menos mapas.${alto >= TOPO ? ' Os de passagem podem ir com as Waystones que o Doryani vende por ouro.' : ' Com dois caminhos iguais, o que tem mais Powerful Map Bosses.'}`])], vai: ['rota', 'Ver a Rota'], vez: parada.id });
  } else if (!parada) {
    const conq = r.paradas.find((p) => p.id === 'conq'), mestres = r.paradas.find((p) => p.id === 'mestres'), pr = m.atlas.principal, n = pr.de - pr.tem, c = ciclo(l);
    if (conq && !conq.feita) passos.push({ id: 'conq', titulo: 'Faça Conquerors of the Atlas uma vez', porque: 'Dá raridade permanente em todos os mapas: 1% por castelo da sua facção. Vem antes de investir em Tablets.', faz: COMO.conq, vai: null, marca: 'conq' });
    if (n > 0) passos.push({ id: 'encher', titulo: `Encha o Atlas: ${n === 1 ? 'falta 1 ponto' : `faltam ${n} pontos`}`, porque: `O registro viu ${pr.tem} de ${pr.de} pontos gastos.${c ? ` No seu ritmo, ${relogioCurto(c)} de um mapa ao outro, são até ${n} mapas e ${tempo(c * n)}. Torres e Arbiter encurtam.` : ''}`, faz: comoEncher(m, c, alto, d.entrada ?? ''), vai: ['atlas', 'Ver o Atlas'] });
    const seg = segura(l, d.build ?? null, m.farm.raridade);
    if (seg) passos.push(seg);
    if (d.troca) passos.push({ id: 'troca', ...d.troca, vai: ['melhorar', 'Ver a ordem inteira'], vez: d.troca.titulo });
    const x = m.escolha, fase = faseFarm(m);
    if (x && (fase === 'liga' || fase === 'farm')) passos.push({ id: 'farm', titulo: `Seu farm: ${x.guia.nome}, versão ${x.versao.nome.toLowerCase()}`, porque: x.versao.porque, faz: [`Waystone: ${x.versao.waystone}.`, `Onde: ${x.versao.onde}.`, ...x.versao.tablets.map((t) => dizTablet(t) + '.')], vai: ['farm', 'Ver o farm'], vez: x.guia.id });
    const pl = planoLiga(m);
    if (falta('liga') && lg && pl) passos.push({ id: 'liga', titulo: pl.falta ? `${n > 0 ? 'Depois do Atlas, abra' : 'Abra'} ${pl.nome}: rende a partir de ${conta(pl.falta, 'ponto', 'pontos')}` : `Farme ${pl.nome} e feche a árvore`, porque: `Você tem ${lg.tem} de ${lg.de} pontos nela.${pl.rende ? ` Rende ${pl.rende} Div por hora com build muito forte (${m.farm.rende['fonte']}).` : ''}`,
      faz: [...(pl.falta ? [`O mínimo, pela conta da Forja: ${E(pl.nomes)}.`] : []), lg.texto, ...(pl.nome === m.farm.comeco && !lg.tem && !m.escolha ? [`Expedition (${m.farm.rende['Expedition']}) e Ritual (${m.farm.rende['Ritual']}) rendem mais, mas pedem Logbooks, vários Tablets e uma build que não morre em T15 carregado. Uma liga só: os pontos se somam.`] : [])], vai: ['atlas', 'Ver o Atlas'], vez: pl.nome });
    if (mestres && !mestres.feita) passos.push({ id: 'mestres', titulo: 'Por último, os Masters of the Atlas', porque: 'São os que mais demoram e os que menos mudam os seus mapas.', faz: COMO.mestres, vai: null, marca: 'mestres' });
  }
  const rumo = m.atlas.rumo.filter((x) => x.lado === 1 && x.aberto), a = rumo[0];
  if (a) passos.push({ id: 'atlas', titulo: `Ponto do Atlas: ${nome(a)}`, porque: [a.porque, a.opcao && `Escolha: ${a.opcao}`].filter(Boolean).join('. ') + '.', faz: [`O registro não mostra se você tem ponto livre. Se tiver, é este${a.nos.length > 1 ? `, a ${a.nos.length} pontos: comece por ${a.clica}` : ''}.`, ...(rumo.length > 1 ? [`Na sequência: ${E(rumo.slice(1, 4).map(nome))}.`] : [])], vai: ['atlas', 'Ver o Atlas'], vez: a.nome });
  return guia(passos, d);
}
/** Dentro do mapa, só decisão: em que parar, o que passar reto e quando isso muda. Quem joga já sabe andar até o chefe. */
function noMapa(m: EstadoMapas, aqui: MapaFeito, c: number | null): PassoAgora {
  const f = faseFarm(m), ds = decisoes(m), tem = new Set(m.atlas.notaveis), pl = planoLiga(m), pr = m.atlas.principal, n = pr.de - pr.tem, faz = ds.filter((x) => x.v === 'faz'), passa = ds.filter((x) => x.v === 'passa' && x.id !== 'Outros'), rota = ds.filter((x) => x.v === 'caminho'), l: string[] = [];
  if (/^MapPrecursorTower|^MapUniqueInitialTower/.test(aqui.id)) l.push(`Dentro da Fortress, a torre vale 2 pontos.${tem.has('Spires of the Precursors') ? ' Faça antes dos mapas em volta: Spires of the Precursors põe Ancient Modifiers em 3 deles.' : ''}`);
  if (faz.length) l.push(`Pare em ${E(faz.map((x) => (x.curto ? `${x.nome} (${x.curto})` : x.nome)))}.`);
  if (passa.length) l.push(`Passe reto: ${E(passa.map((x) => x.nome))}.${c && f !== 'farm' ? ` Parar 3 min em cada mapa tira ${custoDaParada(c)} mapas por hora do seu ritmo.` : ''}`);
  if (f !== 'farm' && pl) l.push(f === 'liga' ? `${pl.falta === 1 ? 'Falta 1 ponto' : `Faltam ${pl.falta} pontos`} de ${pl.nome} para o farm render.` : `Muda com ${f === 'missao' ? 'a missão da Fortress feita e o Atlas cheio' : `o Atlas em ${pr.de}`}: aí entra ${pl.nome}${pl.falta ? `, a partir de ${conta(pl.falta, 'ponto', 'pontos')}` : ''}.`);
  if (m.escolha && (f === 'liga' || f === 'farm')) l.push(m.escolha.guia.noMapa);
  if (rota.length) l.push(`Só se estiver na rota: ${E(rota.map((x) => x.nome))}.`);
  if (aqui.mortes) l.push(aqui.nivel > 65 ? 'Você já morreu aqui. Se acontecer de novo, saia e use uma Waystone de um tier abaixo.' : 'Você já morreu aqui. Olhe as resistências antes de voltar.');
  const t = f === 'missao' ? 'missão primeiro' : f === 'encher' ? 'pontos primeiro' : `${pl?.nome ?? 'liga'} antes do chefe`;
  return { id: 'mapa', titulo: `${nome(aqui)}: ${t}`, porque: f === 'encher' ? `${n === 1 ? 'Falta 1 ponto' : `Faltam ${n} pontos`} do Atlas${c ? `, até ${tempo(c * n)} no seu ritmo` : ''}.` : f === 'missao' ? 'Cada parada da Fortress abre passivas do Atlas. Farmar antes disso rende menos no mesmo tempo.' : '', faz: l, vai: ['agora', 'Vale parar?'], vez: `${aqui.id}.${Math.round(aqui.t)}` };
}
/** De onde vêm os pontos mais rápidos, com as passivas e os tempos da própria pessoa. */
function comoEncher(m: EstadoMapas, c: number | null, alto: number, entrada: string): string[] {
  const tem = new Set(m.atlas.notaveis), l: string[] = [], v = m.lista.filter((x) => x.id === 'MapUberBoss_Divinity' && !x.dentro), u = v.at(-1), so = ["Overlord's Domain", "Overlord's Influence"].filter((x) => tem.has(x));
  if (u && c) { const t = u.tempo, melhor = t < 3 * c; l.push(`Arbiter of Divinity de novo dá 3 pontos. Você levou ${relogioCurto(t)}${u.mortes ? ` e morreu ${u.mortes === 1 ? 'uma vez' : u.mortes + ' vezes'}` : ''}; três mapas de ícone levam ${relogioCurto(3 * c)}. ${melhor ? `Compensa em tempo${entrada ? `, se ${entrada} de entrada couber` : ', fora o preço da entrada'}.` : 'Por enquanto, os mapas são mais rápidos.'}`); }
  else l.push(`Arbiter of Divinity de novo dá 3 pontos por vitória${entrada ? `. A entrada custa ${entrada} hoje` : ''}.`);
  l.push(`Torre dentro da Fortress dá 2 pontos, mapa com ícone dá 1.${tem.has('Spires of the Precursors') ? ' Torre primeiro: Spires of the Precursors põe Ancient Modifiers em 3 mapas em volta.' : ''}`);
  if (so.length) l.push(`Dois caminhos iguais? Vá no do Powerful Map Boss: ${E(so)} só ${so.length > 1 ? 'valem' : 'vale'} nele.`);
  if (alto >= TOPO) l.push('O ponto é fixo: use as T14 que o Doryani vende por ouro, com Orb of Alchemy, e guarde as T15 para o farm. Nelas, até 5 modificadores: com 6, uma morte perde o mapa.');
  return l;
}
/** O que segura a build nos mapas altos: o registro diz se é dano ou defesa, e a conta diz onde. */
function segura(l: MapaFeito[], b: BuildFarm | null, meta: number): PassoAgora | null {
  const g = gargalo(l, b, meta), N = (x: number): string => Math.round(x).toLocaleString('pt-BR');
  if (!g || g.id === 'nada') return null;
  const faz: string[] = [], base = `Nos seus últimos ${g.n} mapas de nível 78 ou mais, metade levou até ${relogioCurto(g.tempo)}${g.mortes ? `, com morte em ${g.mortes}` : ', sem nenhuma morte'}.`;
  if (b) {
    const [t, x] = b.golpe.caos < b.golpe.fisico ? ['caos', b.golpe.caos] as const : ['dano físico', b.golpe.fisico] as const;
    if (x > 0 && x * 2 < b.golpe.elemental) faz.push(`Seu ponto fraco é ${t}: aguenta um golpe de ${N(x)}, contra ${N(b.golpe.elemental)} de elemental.${t === 'caos' && b.caos >= 0 && b.caos < 30 ? ` Com 30% de resistência a caos, vai a ${N(x * (100 - b.caos) / 70)}.` : ''}`);
    if (b.sobra.length) faz.push(`Sobra resistência: ${E(b.sobra.map((y) => `${y.nome} ${y.n}%`))} acima do máximo. É o lugar de encaixar ${g.id === 'raridade' ? 'raridade' : g.id === 'defesa' ? 'vida ou resistência a caos' : 'dano'} sem perder defesa.`);
  }
  const titulo = g.id === 'defesa' ? 'O que segura o seu farm é a defesa' : g.id === 'dano' ? 'O que segura o seu farm é o dano' : `Dano e defesa dão conta. Falta raridade: ${Math.round(b!.raridade)}% de ${meta}%`;
  return { id: 'build', titulo, porque: base + (g.id === 'raridade' ? ` A meta de ${meta}% para farmar é do Fubgun.` : ' O critério é da Forja.'), faz, vai: ['melhorar', 'Melhorar equipamento'], vez: g.id };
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
