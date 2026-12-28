// O que fazer agora: junta o que a Forja já sabe (registro do jogo, Rota, Atlas, contas da build e guia) numa ordem só.
// Nada aqui depende de classe, habilidade ou build. Cada passo diz de onde veio, e o que é sugestão da Forja é dito como sugestão.
import type { EstadoMapas, MapaFeito } from './tipos';

export interface PassoAgora {
  id: 'registro' | 'campanha' | 'mapa' | 'resist' | 'mortes' | 'parada' | 'liga' | 'atlas' | 'guia';
  titulo: string; porque: string; como: string;
  /** a tela que ajuda, e o nome do botão */
  vai: [rota: string, texto: string] | null;
}
export interface DadosAgora {
  mapas: EstadoMapas | null;
  nivel: number;
  /** resistências abaixo do mínimo; nulo quando a build não é a da pessoa ou está incompleta: número pela metade não vira conselho */
  resist: { nome: string; tem: number; min: number }[] | null;
  /** o que mais falta para chegar no guia escolhido */
  guia: string;
}
/** Quantos dos últimos mapas contam, e com quantas mortes a Forja sugere baixar o tier. */
export const ULTIMOS = 5, MORTES = 2;

/** O tier em que a pessoa está morrendo: `n` dos últimos mapas dele tiveram morte. Nulo quando há poucos mapas ou poucas mortes. */
export function morrendo(l: MapaFeito[]): { tier: number; n: number } | null {
  const fora = l.filter((m) => !m.dentro), tier = fora.at(-1)?.tier ?? 0, v = fora.filter((m) => m.tier === tier).slice(-ULTIMOS), n = v.filter((m) => m.mortes).length;
  return v.length === ULTIMOS && n >= MORTES && tier > 1 ? { tier, n } : null;
}
const E = (l: string[]): string => l.length < 2 ? (l[0] ?? '') : l.slice(0, -1).join(', ') + ' e ' + l.at(-1);

export function agora(d: DadosAgora): PassoAgora[] {
  const m = d.mapas;
  if (!m) return [];
  if (!m.ligado) return [{ id: 'registro', titulo: 'Ligue a leitura do registro do jogo', porque: 'É dele que saem os mapas, as mortes e os pontos do Atlas.', como: m.texto === 'desligado' ? 'Fica em Ajustes. A Forja só lê o arquivo que o próprio jogo grava.' : m.texto, vai: ['ajustes', 'Abrir Ajustes'] }];
  const passos: PassoAgora[] = [], r = m.rota, aqui = m.lista.find((x) => x.dentro), parada = r.paradas.find((p) => p.id === r.proxima);
  if (!m.lista.length && d.nivel < 65 && !r.paradas.some((p) => p.feita)) passos.push({ id: 'campanha', titulo: 'Termine a campanha', porque: 'O Atlas abre depois dela.', como: '', vai: null });
  const naParada = !!aqui && !!parada && aqui.parada === parada.id;
  if (aqui && !naParada) passos.push({ id: 'mapa', titulo: `Termine ${aqui.nome}`, porque: 'Mapa abandonado depois de morrer não conta na Rota nem na média.', como: '', vai: null });
  if (naParada) passos.push({ id: 'parada', titulo: `Você está na parada: ${parada!.nome}`, porque: 'É a próxima da missão do Atlas.', como: parada!.texto, vai: ['rota', 'Ver a Rota'] });
  if (d.resist?.length) passos.push({ id: 'resist', titulo: `Suba a resistência a ${E(d.resist.map((x) => x.nome))}`, porque: `Está abaixo do mínimo que você marcou: ${E(d.resist.map((x) => `${x.nome} ${Math.round(x.tem)}% de ${x.min}%`))}.`, como: 'Troque a peça que menos rende por uma com essa resistência.', vai: ['melhorar', 'Melhorar uma peça'] });
  const mo = morrendo(m.lista);
  if (mo) passos.push({ id: 'mortes', titulo: `Faça alguns mapas T${mo.tier - 1}`, porque: `Você morreu em ${mo.n} dos últimos ${ULTIMOS} mapas T${mo.tier}.`, como: 'Sugestão da Forja, pelas mortes do registro. Volte ao tier quando parar de morrer.', vai: ['tempos', 'Ver os mapas'] });
  if (passos.every((p) => p.id !== 'campanha')) {
    if (parada && !naParada) passos.push({ id: 'parada', titulo: `Próxima parada: ${parada.nome}`, porque: parada.tier ? `Precisa de Waystone T${parada.tier} ou maior.` : 'Não precisa de Waystone.', como: parada.texto, vai: ['rota', 'Ver a Rota'] });
    else if (!parada) {
      // a que a Rota recomenda; sem recomendação, a que a pessoa já começou. Nenhuma das duas: ela escolhe
      const falta = r.ligas.filter((x) => x.tem < x.de), l = falta.find((x) => x.nome === m.atlas.liga.nome) ?? falta.filter((x) => x.tem).sort((a, b) => b.tem - a.tem)[0];
      if (l) passos.push({ id: 'liga', titulo: `Junte os pontos de ${l.nome}`, porque: `A missão do Atlas acabou. Nesta árvore você tem ${l.tem} de ${l.de}.`, como: l.texto, vai: ['rota', 'Ver a Rota'] });
      else if (falta.length) passos.push({ id: 'liga', titulo: 'Escolha uma liga para juntar pontos', porque: 'A missão do Atlas acabou, e cada liga tem a árvore dela.', como: '', vai: ['rota', 'Ver as ligas'] });
    }
    const a = m.atlas.rumo.find((x) => x.lado === 1) ?? m.atlas.rumo[0];
    if (a) passos.push({ id: 'atlas', titulo: `Ponto do Atlas: ${a.nome}`, porque: a.porque, como: `O registro não mostra se você tem ponto livre. Se tiver, é este${a.nos.length > 1 ? `, a ${a.nos.length} pontos de distância` : ''}.${a.requisito ? ` Abre com: ${a.requisito}.` : ''}`, vai: ['atlas', 'Ver o Atlas'] });
  }
  if (d.guia) passos.push({ id: 'guia', titulo: d.guia, porque: 'É o que mais falta para a sua build chegar no guia que você segue.', como: '', vai: ['diferencas', 'Ver as diferenças'] });
  return passos;
}
