// Vale parar? O que fazer e o que passar reto em cada mapa, pelo momento do Atlas, pelas passivas que a pessoa já tem e pelo ritmo dela.
// O que se sabe de cada liga, os números e as fontes estão em dados/mapas/farm.json, que se atualiza sem versão nova. Aqui fica só a decisão.
// O que é conta ou critério da Forja é dito como tal na tela.
import type { EstadoMapas, MapaFeito, ModTablet, TabletFarm } from './tipos';
import { conta } from './texto';

export type Veredito = 'faz' | 'caminho' | 'passa';
export interface Decisao { id: string; nome: string; v: Veredito; /** o motivo em poucas palavras, para o quadro do jogo */ curto?: string; porque: string; /** quando a resposta muda */ muda: string }
export type FaseFarm = 'missao' | 'encher' | 'liga' | 'farm';
/** O que a conta da build diz e interessa ao farm. Nulo quando a build não é a da pessoa ou está incompleta. */
export interface BuildFarm { raridade: number; caos: number; /** o maior golpe que a build aguenta, de cada tipo */ golpe: { fisico: number; caos: number; elemental: number }; /** o que passa do máximo de cada resistência */ sobra: { nome: string; n: number }[] }

/** A parada de exemplo da conta do tempo, em segundos. O registro não mostra quanto cada mecânica leva. */
const PARADA = 180;
/** Critério da Forja: dentro do mapa, acima disto o dano é o que segura. */
const LENTO = 360;

const meio = (v: number[]): number => { const l = [...v].sort((a, b) => a - b); return l.length ? l[l.length >> 1] : 0; };
export const relogioCurto = (s: number): string => { const t = Math.round(s), m = Math.floor(t / 60), r = t % 60; return m ? `${m} min${r ? ` ${r} s` : ''}` : `${r} s`; };
/** A liga do farm escolhido; sem escolha, a em que a pessoa mais investiu; sem nenhuma, a do caminho dela; sem isso, a de começo. */
export function ligaFarm(m: EstadoMapas): EstadoMapas['rota']['ligas'][number] | undefined {
  const l = m.rota.ligas, meu = l.find((x) => x.nome === m.escolha?.guia.liga);
  return meu ?? [...l].sort((a, b) => b.tem - a.tem).find((x) => x.tem) ?? l.find((x) => x.nome === m.atlas.liga.nome) ?? l.find((x) => x.nome === m.farm.comeco);
}
/** Os atributos como estão no jogo, com o mínimo pedido. */
export const dizMods = (l: ModTablet[]): string => l.map((m) => m.t + (m.min != null && m.min > 1 ? ` (${m.min}% ou mais)` : '')).join(', ');
/** Um Tablet em uma linha: quantos, qual e o que procurar nele. */
export function dizTablet(t: TabletFarm): string {
  const n = t.nome ? `${t.nome} (${t.base})` : t.base, e = dizMods;
  return [`${t.qt}x ${n}`, [t.mods?.length ? e(t.mods) : '', t.ou ? `${t.ou.min === 1 ? 'um' : `${t.ou.min}`} de: ${e(t.ou.mods)}` : ''].filter(Boolean).join('; ')].filter(Boolean).join(': ');
}
/** Defesa e raridade pela conta do Path of Building. */
export function buildFarm(f: Record<string, number>): BuildFarm {
  const n = (k: string): number => f[k] ?? 0;
  return { raridade: Math.max(0, (n('EffectiveLootRarityMod') || 1) * 100 - 100), caos: n('ChaosResist'), golpe: { fisico: n('PhysicalMaximumHitTaken'), caos: n('ChaosMaximumHitTaken'), elemental: Math.min(n('FireMaximumHitTaken'), n('ColdMaximumHitTaken'), n('LightningMaximumHitTaken')) },
    sobra: ([['FireResist', 'fogo'], ['ColdResist', 'frio'], ['LightningResist', 'raio']] as const).flatMap(([c, nome]) => { const x = Math.round(n(c + 'Total') - n(c)); return x >= 10 ? [{ nome, n: x }] : []; }) };
}
export function faseFarm(m: EstadoMapas): FaseFarm {
  if (m.rota.paradas.some((p) => !p.mao && !p.feita)) return 'missao';
  if (m.atlas.principal.tem < m.atlas.principal.de) return 'encher';
  return (m.atlas.nucleo[ligaFarm(m)?.nome ?? '']?.falta ?? 0) > 0 ? 'liga' : 'farm';
}
/** Mapas a menos por hora se a pessoa parar três minutos em cada um. */
export const custoDaParada = (ciclo: number): number => Math.round(3600 / ciclo - 3600 / (ciclo + PARADA));

/** O que segura a build nos mapas altos, pelo registro: morte antes, depois lentidão, depois raridade. Nulo com menos de cinco mapas. */
export function gargalo(l: MapaFeito[], b: BuildFarm | null, meta: number): { id: 'defesa' | 'dano' | 'raridade' | 'nada'; mortes: number; n: number; tempo: number } | null {
  const v = l.filter((m) => !m.dentro && !m.parada && m.nivel >= 78).slice(-10), mortes = v.filter((m) => m.mortes).length, tempo = meio(v.map((m) => m.tempo));
  if (v.length < 5) return null;
  return { id: mortes >= 2 ? 'defesa' : tempo > LENTO ? 'dano' : b && b.raridade < meta ? 'raridade' : 'nada', mortes, n: v.length, tempo };
}

export function decisoes(m: EstadoMapas): Decisao[] {
  const f = faseFarm(m), lg = ligaFarm(m), tem = new Set(m.atlas.notaveis), pr = m.atlas.principal, d: Decisao[] = [];
  const cheio = f === 'missao' ? 'Depois da missão da Fortress e do Atlas cheio' : f === 'encher' ? `Com o Atlas em ${pr.de} pontos` : '';
  const essencia = ["Edict's Aftermath", 'Crystalline Overgrowth', "Overlord's Domain", 'Heart of Corruption'].filter((x) => tem.has(x));
  if (essencia.length && f !== 'missao') d.push({ id: 'Essence', nome: 'Essences', v: 'faz', curto: `você tem ${essencia[0]}${essencia.length > 1 ? ` e mais ${essencia.length - 1} de Essence` : ''}`, porque: `Seu Atlas já paga por elas: ${essencia.join(', ')}. É o farm que anda junto com os pontos: cerca de ${m.farm.rende['Essence']} Div por hora para quem é forte, medido subindo o Atlas.`, muda: '' });
  else d.push({ id: 'Essence', nome: 'Essences', v: 'caminho', porque: 'Abre rápido e vende sempre, mas ainda não vale o desvio.', muda: tem.has("Edict's Aftermath") ? 'Depois da missão da Fortress' : "Com Edict's Aftermath, que dá 300% mais Essences" });
  const liga = (nome: string, solto: Veredito, porque: string): void => {
    const x = m.rota.ligas.find((y) => y.nome === nome), n = m.atlas.nucleo[nome], quer = m.quer[nome];
    if (!x) return;
    const pontos = `${x.tem} de ${x.de} pontos na árvore`, minha = lg?.nome === nome && (f === 'liga' || f === 'farm');
    if (minha) d.push({ id: nome, nome, v: 'faz', curto: f === 'farm' ? 'é o seu farm' : 'conta para os pontos', porque: f === 'farm' ? `É o seu farm: todas, antes do chefe. ${pontos}.` : `É a sua liga: cada uma conta para os pontos que faltam. ${pontos}.`, muda: '' });
    // quem disse o que quer dali não passa reto: a liga vira parada de caminho, e o motivo de quem não recomenda continua escrito
    else d.push({ id: nome, nome, v: quer && solto === 'passa' ? 'caminho' : solto, porque: `${quer ? `Sua prioridade aqui: ${quer.nome}. ` : ''}${pontos}. ${porque}`, muda: [cheio, n?.falta ? `${cheio ? 'mais ' : 'Com '}${conta(n.falta, 'ponto', 'pontos')} aqui (${n.nomes.slice(0, 3).join(', ')})` : ''].filter(Boolean).join(' e ') });
  };
  for (const [nome, x] of Object.entries(m.farm.ligas)) liga(nome, x.solto, x.porque);
  d.push(tem.has('Treasured Caches') ? { id: 'Strongbox', nome: 'Strongboxes', v: 'caminho', porque: 'Você tem Treasured Caches: aparecem mais. Abra as da rota.', muda: '' }
    : { id: 'Strongbox', nome: 'Strongboxes', v: 'caminho', porque: "Só Cartographer's, que solta Waystones, e Researcher's.", muda: 'Com Treasured Caches e Bardiyan Craftsmanship' });
  d.push({ id: 'Outros', nome: m.farm.outros.nome, v: 'passa', porque: m.farm.outros.porque, muda: 'Quando a build aguentar mapas carregados' });
  const o: Record<Veredito, number> = { faz: 0, caminho: 1, passa: 2 };
  return d.sort((a, b) => o[a.v] - o[b.v]);
}
/** Qual liga abrir quando o Atlas encher, e com quantos pontos o farm começa a render. */
export function planoLiga(m: EstadoMapas): { nome: string; falta: number; nomes: string[]; rende: string } | null {
  const l = ligaFarm(m), n = l && m.atlas.nucleo[l.nome];
  return l && n ? { nome: l.nome, falta: n.falta, nomes: n.nomes, rende: m.farm.rende[l.nome] ?? '' } : null;
}
