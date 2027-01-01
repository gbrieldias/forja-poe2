// "O que vale mais a pena farmar agora?" Até três respostas, cada uma com o motivo e com o que falta saber.
// As notas daqui são critério da Forja, para ordenar. Não são previsão de ganho e nunca vão à tela como número.
import type { BuildFarm } from './farm';
import { contaRenda, type Sessao } from './rendimento';
import type { GuiaFarm, NivelFarm } from './tipos';
import type { GuiaPassos } from './jornada';
import { MECANICAS, type Mecanica } from './atlas-rota';

export type Orcamento = '' | 'pouco' | 'medio' | 'alto';
export type Prioridade = '' | 'lucro' | 'constancia' | 'facil' | 'rapido';
export interface PrefFarm { orcamento: Orcamento; dificuldade: 0 | 1 | 2 | 3; prioridade: Prioridade; favoritas: string[]; evitar: string[]; /** tipos de dica desligados */ calar: TomDica[] }
export const PREF: PrefFarm = { orcamento: '', dificuldade: 0, prioridade: '', favoritas: [], evitar: [], calar: [] };
export interface BuildConselho extends BuildFarm { dps: number; /** velocidade de movimento, 1 é a base */ passo: number; vida: number }
export interface VistaAtlas { quando: number; mapas: number; conta: Partial<Record<Mecanica, number>> }
export interface EntradaConselho {
  farms: GuiaFarm[]; passos: Record<string, GuiaPassos>; atual: string; pref: PrefFarm;
  /** nulo quando a build não é a da pessoa ou está incompleta */ build: BuildConselho | null;
  /** pontos do Atlas principal e de cada liga */ atlas: { tem: number; de: number; ligas: Record<string, number>; missao: boolean };
  vista: VistaAtlas | null; sessoes: Sessao[]; agora: number;
  /** o que segura a build nos últimos mapas, pelo registro */ gargalo: 'defesa' | 'dano' | 'raridade' | 'nada' | null;
}
export type Papel = 'build' | 'barata' | 'atlas';
export const PAPEL: Record<Papel, string> = { build: 'Melhor para a sua build', barata: 'Alternativa econômica', atlas: 'Oportunidade no Atlas' };
export interface Conselho { papel: Papel; farm: string; nome: string; nivel: NivelFarm; porque: string[]; atencao: string; atual: boolean }

/** O que cada farm pede, tirado do próprio guia (campos "precisa" e "antes" de farms.json). `raridade`: a que a versão cara usa. */
const PEDE: Record<string, { liga: string; defesa: number; dano: number; pressa: number; alvo: number; raridade: number; atlasCheio: boolean; sorte: number; mec: Mecanica }> = {
  Expedition: { liga: 'Expedition', defesa: 3, dano: 2, pressa: 1, alvo: 1, raridade: 100, atlasCheio: false, sorte: 2, mec: 'expedition' },
  Ritual: { liga: 'Ritual', defesa: 2, dano: 1, pressa: 1, alvo: 1, raridade: 0, atlasCheio: false, sorte: 2, mec: 'ritual' },
  Breach: { liga: 'Breach', defesa: 2, dano: 2, pressa: 2, alvo: 1, raridade: 0, atlasCheio: false, sorte: 1, mec: 'breach' },
  Abyss: { liga: 'Abyss', defesa: 1, dano: 1, pressa: 1, alvo: 1, raridade: 0, atlasCheio: false, sorte: 2, mec: 'abyss' },
  Delirium: { liga: 'Delirium', defesa: 2, dano: 3, pressa: 3, alvo: 2, raridade: 100, atlasCheio: true, sorte: 3, mec: 'delirium' },
  Temple: { liga: 'Temple', defesa: 1, dano: 1, pressa: 2, alvo: 1, raridade: 0, atlasCheio: false, sorte: 2, mec: 'incursion' },
  Chefes: { liga: '', defesa: 1, dano: 2, pressa: 2, alvo: 3, raridade: 0, atlasCheio: false, sorte: 2, mec: 'chefe' },
};
/** Critério da Forja: a vista do Atlas envelhece, porque a pessoa conclui mapas. */
export const VISTA_VALE = 60 * 60;
const CUSTO: Record<Orcamento, NivelFarm> = { '': 'barato', pouco: 'barato', medio: 'eficiente', alto: 'melhor' };

interface Nota { f: GuiaFarm; n: number; porque: string[]; atencao: string; cabe: boolean }
function nota(f: GuiaFarm, e: EntradaConselho): Nota {
  const p = PEDE[f.id], g = e.passos[f.id], porque: string[] = [], b = e.build;
  let n = 0, atencao = '', cabe = true;
  if (!p) return { f, n: -99, porque, atencao, cabe: false };
  // defesa: o maior golpe elemental aguentado, com a resistência a caos como segundo sinal
  if (b) {
    const firme = b.golpe.elemental >= 9000 ? 3 : b.golpe.elemental >= 5500 ? 2 : 1, falta = p.defesa - firme;
    if (falta > 0) { n -= falta * 2; atencao = 'Este farm bate forte. Suba a defesa ou comece com Waystones mais fáceis.'; if (falta > 1) cabe = false; } else if (p.defesa >= 2) { n += 1; porque.push('A sua defesa acompanha o que este farm pede.'); }
    if (p.pressa >= 2) { if (b.passo >= 1.25) { n += p.pressa - 1; porque.push(`A sua build é rápida: ${Math.round((b.passo - 1) * 100)}% a mais de velocidade de movimento.`); } else { n -= p.pressa - 1; if (p.pressa === 3) atencao ||= 'Pede velocidade, e a sua build ainda é lenta para isto.'; } }
    if (p.raridade === 0 && b.raridade < 40) { n += 1; porque.push('Não depende de raridade, e a sua build tem pouca.'); }
    if (p.raridade > 0 && b.raridade >= p.raridade) { n += 1.5; porque.push(`Aproveita os seus ${Math.round(b.raridade)}% de raridade.`); }
  }
  if (e.gargalo === 'defesa') { n -= p.defesa; if (p.defesa === 1) porque.push('Você morreu em mapas recentes, e este é um dos farms mais seguros.'); }
  if (e.gargalo === 'dano') n -= p.dano + (p.pressa > 2 ? 1 : 0);
  const pontos = p.liga ? (e.atlas.ligas[p.liga] ?? 0) : 0;
  if (pontos) { n += Math.min(3, 1 + pontos / 6); porque.push(`Você já tem ${pontos} ${pontos === 1 ? 'ponto' : 'pontos'} na árvore de ${p.liga === 'Temple' ? 'Vaal Temple' : p.liga}.`); }
  if (p.atlasCheio && e.atlas.tem < e.atlas.de) { n -= 2.5; atencao ||= `Rende com o Atlas completo, e o seu está em ${e.atlas.tem} de ${e.atlas.de}.`; }
  if (e.atlas.missao && g?.dificuldade === 1) { n += 1; porque.push('Dá para fazer enquanto você ainda abre o Atlas.'); }
  // a experiência da própria pessoa vale mais que a dos outros
  const minhas = e.sessoes.filter((s) => s.farm === f.id), c = minhas.length ? contaRenda(minhas) : null;
  if (c?.porHora != null && c.amostra !== 'pouca') { n += c.semRaros.lucro > 0 ? 2 : -2; porque.unshift(`No seu histórico: ${c.mapas} mapas, com ${c.semRaros.lucro > 0 ? 'lucro' : 'prejuízo'} mesmo sem contar prêmios raros.`); }
  const q = e.pref;
  if (q.dificuldade && g && g.dificuldade > q.dificuldade) { n -= 3; cabe = false; }
  if (q.prioridade === 'constancia') n += 2 - p.sorte;
  if (q.prioridade === 'facil' && g) n += 2 * (2 - g.dificuldade);
  if (q.prioridade === 'rapido') n += p.pressa - 1.5;
  if (q.prioridade === 'lucro' && f.niveis.some((v) => /^\d/.test(v.rende))) n += 1;
  if (q.favoritas.includes(f.id)) { n += 2.5; porque.push('Está entre as suas favoritas.'); }
  if (q.evitar.includes(f.id)) { n = -99; cabe = false; }
  if (f.id === e.atual) n += 0.5;
  return { f, n, porque, atencao, cabe };
}
const versao = (f: GuiaFarm, id: NivelFarm): NivelFarm => f.niveis.find((v) => v.id === id)?.id ?? f.niveis[0].id;

/** No máximo três, sem repetir farm. Empate fica com a ordem dos guias, para a resposta não pular de um lado para o outro. */
export function aconselha(e: EntradaConselho): Conselho[] {
  const notas = e.farms.map((f) => nota(f, e)).filter((x) => x.n > -50).sort((a, b) => b.n - a.n), o: Conselho[] = [], usados = new Set<string>();
  const poe = (papel: Papel, x: Nota, nivel: NivelFarm, porque: string[]): void => { usados.add(x.f.id); o.push({ papel, farm: x.f.id, nome: x.f.nome, nivel: versao(x.f, nivel), porque: [...new Set(porque)].slice(0, 3), atencao: x.atencao, atual: x.f.id === e.atual }); };
  const melhor = notas.find((x) => x.cabe) ?? notas[0];
  if (melhor && (e.build || melhor.porque.length)) poe('build', melhor, CUSTO[e.pref.orcamento], melhor.porque.length ? melhor.porque : [melhor.f.alvo + '.']);
  const barata = notas.find((x) => !usados.has(x.f.id) && x.cabe && (e.passos[x.f.id]?.dificuldade ?? 3) < 3 && x.f.niveis.some((v) => v.id === 'barato'));
  if (barata) poe('barata', barata, 'barato', [`Para começar: ${barata.f.niveis[0].custo.replace(/\.$/, '')}.`, ...barata.porque]);
  if (e.vista && e.agora - e.vista.quando < VISTA_VALE) {
    const v = e.vista.conta, l = notas.filter((x) => !usados.has(x.f.id) && !e.pref.evitar.includes(x.f.id)).map((x) => ({ x, q: v[PEDE[x.f.id].mec] ?? 0 })).filter((y) => y.q >= 3).sort((a, b) => b.q - a.q);
    if (l[0]) poe('atlas', l[0].x, 'barato', [`Há ${l[0].q} mapas com ${MECANICAS[PEDE[l[0].x.f.id].mec]} na última leitura do seu Atlas.`, ...l[0].x.porque]);
  }
  return o;
}
/** O que falta para o conselho ser melhor, dito uma vez. */
export function faltaSaber(e: Pick<EntradaConselho, 'build' | 'vista' | 'agora'>): string[] {
  return [!e.build && 'Sem a sua build completa, a Forja não sabe o que ela aguenta.', !(e.vista && e.agora - e.vista.quando < VISTA_VALE) && 'Leia o Atlas pela Navegação para ver oportunidades perto de você.'].filter((x): x is string => !!x);
}

export type TomDica = 'importante' | 'recomendacao' | 'oportunidade' | 'informacao';
export const TONS: Record<TomDica, string> = { importante: 'Importante', recomendacao: 'Recomendação', oportunidade: 'Oportunidade', informacao: 'Informação' };
export interface Dica { chave: string; tom: TomDica; texto: string }
/** Dicas do momento, da mais grave para a mais leve. Cada uma some quando a pessoa dispensa, e cada tipo pode ser desligado. */
export function dicas(e: EntradaConselho & { validade: string; semTablet?: boolean }, vistas: ReadonlySet<string>): Dica[] {
  const o: Dica[] = [], f = e.farms.find((x) => x.id === e.atual), p = f && PEDE[f.id];
  if (f && p && e.gargalo === 'defesa' && p.defesa >= 2) o.push({ chave: `defesa|${f.id}`, tom: 'importante', texto: `Você morreu em pelo menos dois dos últimos mapas. Baixe os modificadores da Waystone antes de seguir com ${f.nome}.` });
  if (f && p && e.gargalo === 'dano' && p.pressa >= 2) o.push({ chave: `dano|${f.id}`, tom: 'recomendacao', texto: `Seus mapas passam de 6 minutos, e ${f.nome} rende pela velocidade. Um Tier abaixo pode dar mais por hora.` });
  if (e.vista && e.agora - e.vista.quando < VISTA_VALE && f && p) {
    const meus = e.vista.conta[p.mec] ?? 0, [m, q] = (Object.entries(e.vista.conta) as [Mecanica, number][]).filter(([k]) => k !== 'outro' && k !== p.mec && Object.values(PEDE).some((x) => x.mec === k)).sort((a, b) => b[1] - a[1])[0] ?? [];
    if (m && q! >= 5 && q! >= meus * 2) o.push({ chave: `perto|${m}|${Math.round(e.vista.quando)}`, tom: 'oportunidade', texto: `Na última leitura do Atlas há ${q} mapas com ${MECANICAS[m]}, contra ${meus} com ${MECANICAS[p.mec]}.` });
  }
  if (e.validade) o.push({ chave: `velho|${e.validade}`, tom: 'informacao', texto: e.validade });
  return o.filter((d) => !vistas.has(d.chave) && !e.pref.calar.includes(d.tom));
}

export type VereditoWs = 'recomendada' | 'atencao' | 'nao';
/** O que cada farm quer ver no lado bom da Waystone, pelas versões do guia. */
const QUER: Record<string, { re: RegExp; diz: string }[]> = {
  Expedition: [{ re: /Effectiveness|Efic[aá]cia/i, diz: 'Effectiveness' }], Ritual: [{ re: /Pack Size|tamanho d[eo] grupo/i, diz: 'Pack Size' }],
  Breach: [{ re: /Effectiveness|Efic[aá]cia/i, diz: 'Effectiveness' }, { re: /Rarity of Items|raridade de itens/i, diz: 'raridade de item' }], Abyss: [{ re: /Effectiveness|Efic[aá]cia/i, diz: 'Effectiveness' }, { re: /Rarity of Items|raridade de itens/i, diz: 'raridade de item' }],
  Delirium: [{ re: /Monster Rarity|Rare Monsters|Monstros Raros/i, diz: 'Monster Rarity' }], Temple: [], Chefes: [{ re: /Waystones? (?:found|Drop)|Waystones? encontradas/i, diz: 'Waystone Drop Chance' }],
};
/** A Waystone para a estratégia em andamento. O perigo vem da conta com a build; aqui só se junta o que o guia procura. `linhas`: quantas ela tem ao todo. */
export function waystoneParaFarm(selo: 'pode' | 'confira' | 'cuidado' | 'perigo', premios: string[], linhas: number, farm: { id: string; nome: string } | null): { v: VereditoWs; t: string; linhas: string[] } {
  const v: VereditoWs = selo === 'perigo' ? 'nao' : selo === 'pode' ? 'recomendada' : 'atencao', o: string[] = [];
  if (farm) {
    const q = QUER[farm.id] ?? [], tem = q.filter((x) => premios.some((p) => x.re.test(p))).map((x) => x.diz), falta = q.filter((x) => !tem.includes(x.diz)).map((x) => x.diz);
    if (tem.length) o.push(`Tem o que ${farm.nome} procura: ${tem.join(' e ')}.`);
    if (falta.length) o.push(`Para ${farm.nome}, procure ${tem.length ? 'também ' : ''}${falta.join(' e ')}.`);
  }
  if (linhas < 6) o.push('Tem menos de 6 modificadores: cabem menos Tablets.');
  return { v, t: v === 'nao' ? 'Não recomendada' : v === 'recomendada' ? 'Recomendada' : 'Atenção', linhas: o };
}
