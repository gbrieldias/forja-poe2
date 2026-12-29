// A busca de "Melhorar uma peça" como era até a 0.11.1, guardada só para os testes compararem com a de agora na mesma build.
// Ela mede cada atributo por cima da peça em uso: o que a peça já tem rende menos, e um único cuja base não sorteia atributos não rende nada.
import { pontos, sacrifica } from '../../shared/objetivos';
import type { Comparacao, LinhaBusca, Objetivo, Rende } from '../../shared/tipos';
import { minimosResist, RESISTENCIAS } from '../../shared/veredito';
import { link } from '../../main/src/trade/busca';

const LIMITE = 200;
interface FaltaResist { id: string; nome: string; min: number }
export interface Alvo { c: Comparacao; linhas: { t: string; pt: string; tipo: 'Prefix' | 'Suffix' }[]; ganho: number; empate: number; resist: FaltaResist[] }
export interface PedidoBusca { slot: string; categoria: string; teto: number; moeda: string; nivel: number; objetivo: Objetivo; liga: string; ilvl_min: number; sem_corrompido: boolean; exige: string[]; fora: string[]; ganho: number }
const media = (t: string): number => { const v = (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 1; };
/**
 * Pontos que empatam com a peça em uso. A soma dos atributos dela não serve: a base, as runas e os atributos que se multiplicam ficam de fora.
 * Então uma peça é montada e calculada inteira; os pontos dela menos o ganho de verdade dão o empate.
 */
const empate = (l: { t: string; min: string; g: number }[], ganhoReal: number): number => l.reduce((s, x) => s + (x.g * media(x.min)) / media(x.t), 0) - ganhoReal;
/** Três algarismos, e não casas fixas: o peso de cada ponto de armadura ou precisão é pequeno e viraria zero. */
const peso = (g: number, t: string): number => Number((g / media(t)).toPrecision(3));
/**
 * Busca que soma pontos: cada atributo pesa o que rende, por unidade, no objetivo escolhido e nesta build. Só exige o que foi marcado como obrigatório, e o que a pessoa quis manter da peça em uso (`mantem`, com os tipos em que cada linha existe no site).
 * `emUso`: quantos pontos uma peça nova precisa só para empatar com a que está em uso (ver `empate`); `arma`: DPS mínimo da arma. Sem isso o site mostraria peças que pioram a build.
 * `resist`: o que a peça tem que trazer para nenhuma resistência cair abaixo do mínimo.
 */
function melhores(p: PedidoBusca, l: Rende[], emUso: number | null = null, arma = 0, resist: FaltaResist[] = [], mantem: string[][] = []): string {
  // modificador híbrido tem vários ids e não dá para repartir o ganho entre eles
  const vistos = new Set<string>(), v = l.filter((x) => x.ids.length === 1 && !p.fora.includes(x.ids[0])).map((x) => ({ x, g: pontos(x.v, p.objetivo) })).filter((y) => y.g > 0.1).sort((a, b) => b.g - a.g)
    .filter((y) => !vistos.has(y.x.ids[0]) && vistos.add(y.x.ids[0])).slice(0, 20);
  if (!v.length && !p.exige.length && !mantem.length) throw new Error('Nenhum atributo desta peça melhora o objetivo escolhido. Troque o objetivo ou marque um atributo como obrigatório.');
  const filters: Record<string, { filters: Record<string, unknown> }> = {
    type_filters: { filters: { category: { option: p.categoria }, rarity: { option: 'nonunique' }, ...(p.ilvl_min > 0 ? { ilvl: { min: p.ilvl_min } } : {}) } },
    req_filters: { filters: { lvl: { max: p.nivel } } }, trade_filters: { filters: p.teto > 0 ? { price: { max: p.teto, option: p.moeda } } : {} },
    ...(arma > 0 ? { equipment_filters: { filters: { dps: { min: arma } } } } : {}),
    ...(p.sem_corrompido ? { misc_filters: { filters: { corrupted: { option: 'false' } } } } : {}),
  };
  // o site recusa consulta grande demais: quem cede primeiro são os outros tipos das linhas mantidas, e depois os atributos que menos rendem
  const livre = LIMITE - 62 - 3 * Object.values(filters).reduce((n, g) => n + Object.keys(g.filters).length, 0) - 4 * (resist.length + p.exige.length + 2), ids = mantem.map((x) => [...x]);
  const custo = () => ids.reduce((n, x) => n + 4 * x.length + (x.length > 1 ? 4 : 0), 0);
  for (let i = ids.length - 1; i >= 0 && custo() > livre - 4 * Math.min(v.length, 8); i--) ids[i] = ids[i].slice(0, 1);
  if (mantem.length) v.splice(Math.max(1, Math.floor((livre - custo()) / 4)));
  const stats: unknown[] = v.length ? [{ type: 'weight', value: { min: Math.round((emUso == null ? Math.max(p.ganho, v[0].g) : Math.max(0.1, emUso + p.ganho)) * 10) / 10 }, filters: v.map(({ x, g }) => ({ id: `explicit.stat_${x.ids[0]}`, disabled: false, value: { weight: peso(g, x.t) } })) }] : [];
  if (resist.length) stats.push({ type: 'and', filters: resist.map((r) => ({ id: `pseudo.pseudo_total_${r.id}_resistance`, value: { min: r.min }, disabled: false })) });
  if (p.exige.length) stats.push({ type: 'and', filters: p.exige.map((i) => ({ id: `explicit.stat_${i}`, value: {}, disabled: false })) });
  const so = ids.filter((x) => x.length === 1);
  if (so.length) stats.push({ type: 'and', filters: so.map(([id]) => ({ id, value: {}, disabled: false })) });
  for (const x of ids) if (x.length > 1) stats.push({ type: 'count', value: { min: 1 }, filters: x.map((id) => ({ id, value: {}, disabled: false })) });
  return link(p.liga, { status: { option: 'securable' }, stats, filters });
}

  /**
   * A menor rara que já melhora a build: monta com os atributos que mais rendem, de dois até seis, e calcula cada uma inteira.
   * Os valores são os menores do melhor tier que o nível permite. Se nem com seis melhora, devolve essa mesma, com o ganho negativo à vista.
   * A resistência que a peça em uso segura vem antes de tudo: é o que falta quando o lugar fica com uma peça lisa.
   */
export async function raraAntiga(f: any, a: { slot: string; nivel: number; ganho: number; exige: string[]; fora: string[] }, o: Objetivo): Promise<Alvo | null> {
    const vz = f.agora(), lisa = (await f.pergunta('lisa', { slot: a.slot }, vz)).raw, vistos = new Set<string>(), mantem: LinhaBusca[] = await f.mantidas(a.slot);
    // o implícito já vem com a base
    const ficam = mantem.filter((x) => !/^(implicit|enchant)/.test(x.ids[0]));
    const testa = async (linhas: string[]): Promise<Comparacao> => f.julgada(await f.pergunta('comparar', { ...(await f.alvo(1, vz)), raw: [lisa, ...ficam.map((x) => x.t), ...linhas].join('\n'), slots: [a.slot] }, vz), o);
    const todos = (await f.rendeTudo(a.slot, a.nivel, undefined, vz)) as Rende[], nua = await testa([]), depois = nua.op[0]?.novo.ficha, resist: FaltaResist[] = [], segura: { x: Rende; g: number; min: string }[] = [];
    if (!depois) return null;
    // cada linha mantida ocupa um lugar da peça e pontua na busca como qualquer outra; a que só existe em peças especiais não está na lista, e conta como sufixo
    const presas = ficam.map((x) => { const y = todos.find((t) => t.ids.length === 1 && t.ids[0] === x.id); if (y) vistos.add(y.familia); return { x, y, tipo: y?.tipo ?? 'Suffix' as const, g: y && !a.fora.includes(x.id) ? pontos(y.v, o) : 0 }; });
    const cabeP = Math.max(0, 3 - presas.filter((y) => y.tipo === 'Prefix').length), cabeS = Math.max(0, 3 - presas.filter((y) => y.tipo === 'Suffix').length);
    const minimos = minimosResist(f.aj.regua, f.perfil?.filtros?.resist);
    for (const [k, nome, id] of RESISTENCIAS) {
      if (minimos[id] == null) continue;
      const min = Math.ceil(Math.min(minimos[id], nua.antes.ficha[k] ?? 0) - (depois[k] ?? 0));
      if (min <= 0) continue;
      resist.push({ id, nome, min });
      const x = todos.find((y) => new RegExp(`^\\+\\d+% to ${id} Resistance$`, 'i').test(y.t));
      // nunca promete mais do que uma rolagem média do melhor tier dá
      if (x && !vistos.has(x.familia)) { segura.push({ x, g: pontos(x.v, o), min: x.t.replace(/\d+/, (v) => String(Math.min(Number(v), min))) }); vistos.add(x.familia); }
    }
    const l = todos.filter((x) => Object.keys(x.v).length).map((x) => ({ x, g: pontos(x.v, o), e: a.exige.includes(x.ids[0]) })).filter((y) => (y.e || y.g > 0.05) && !a.fora.includes(y.x.ids[0])).sort((p, q) => Number(q.e) - Number(p.e) || q.g - p.g).filter((y) => !vistos.has(y.x.familia) && vistos.add(y.x.familia));
    const linha = (y: { x: Rende; g: number }) => ({ ...y, min: y.x.min }), pre = l.filter((y) => y.x.tipo === 'Prefix').map(linha), livres = l.filter((y) => y.x.tipo === 'Suffix'), pedidos = livres.filter((y) => y.e).map(linha);
    const suf = [...pedidos, ...segura, ...livres.filter((y) => !y.e).map(linha)], fixos = segura.length ? pedidos.length + segura.length : 0;
    let melhor: Alvo | null = null;
    for (const [p, s] of [[1, 1], [2, 1], [2, 2], [3, 2], [3, 3]]) {
      const usa = [...pre.slice(0, Math.min(p, cabeP)), ...suf.slice(0, Math.min(cabeS, Math.max(s, fixos)))];
      if (!usa.length && !presas.length) return null;
      const c = await testa(usa.flatMap((y) => y.min.split(' / '))), v = c.op[0]?.veredito;
      if (!v) return null;
      melhor = { c, ganho: v.pontos, empate: empate([...presas.flatMap((y) => (y.y && y.g > 0.1 ? [{ t: y.y.t, min: y.x.t, g: y.g }] : [])), ...usa.map((y) => ({ t: y.x.t, min: y.min, g: y.g }))], v.pontos), linhas: [...presas.map((y) => ({ t: y.x.t, pt: '', tipo: y.tipo })), ...usa.map((y) => ({ t: y.min, pt: '', tipo: y.x.tipo }))], resist };
      if (v.pontos >= a.ganho && !v.quebra.length && !sacrifica(v.medidas, o).length) break;
    }
    return melhor;
  }
export async function buscaAntiga(f: any, p: PedidoBusca): Promise<{ link: string; exige: string[] }> {
  const a = await raraAntiga(f, p, p.objetivo);
    // o mesmo atributo numa base fraca dá uma arma fraca: quando o que rende é o dano da própria arma, ela precisa chegar perto do da peça calculada
    const nova = a?.c.item.arma?.dps ?? 0, velha = a?.c.op[0]?.atual?.arma?.dps ?? nova, local = a?.linhas.some((x) => /^\d+% increased Physical Damage$|^Adds .+ Damage$/i.test(x.t));
    return { exige: a?.linhas.map((x) => x.t) ?? [], link: melhores(p, await f.rende(p.slot, p.nivel), a?.empate ?? null, local ? Math.floor(Math.min(nova, velha) * 0.9) : 0, a?.resist, (await f.mantidas(p.slot)).map((x: LinhaBusca) => x.ids)) };
  }
