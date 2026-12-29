// O que precisa de atenção agora, por cima do jogo: resistência, peça desligada, morte, experiência e dado que falta.
// Só entra o que a Forja sabe pela build aberta ou pelo registro do jogo. Nada aqui depende de classe, habilidade ou build.
import { morrendo, teto, tierMaximo, ULTIMOS } from './agora';
import type { EstadoMapas, MapaFeito } from './tipos';

export type TomAviso = 'grave' | 'alerta' | 'info';
export interface Aviso {
  id: string; tom: TomAviso; titulo: string; texto: string;
  /** como resolver */
  faz: string;
  /** muda quando a situação muda: aviso dispensado volta só se piorar ou for outro */
  chave: string;
}
export interface DadosAvisos {
  mapas: EstadoMapas | null;
  /** nulo quando o nível não é conhecido */
  nivel: number | null;
  /** nulo quando a build não é a da pessoa ou está incompleta; `min` nulo: sem mínimo marcado */
  resist: { nome: string; tem: number; min: number | null }[] | null;
  /** o que está desligado na build, já escrito; `incerto`: os pontos de atributo não foram conferidos */
  quebrado: string[]; incerto: boolean;
  /** os níveis das gemas são de uma leitura antiga, que podia somar os bônus duas vezes */
  reler: boolean;
  /** por que a habilidade principal não funciona */
  desligada: string;
  /** o que falta registrar do personagem; `temBuild` falso: nenhuma build aberta */
  falta: string[]; temBuild: boolean;
  teclas: { melhorar: string; ler: string };
  /** atalhos que não estão valendo */
  teclasRuins: string[];
}
/** O endgame começa no T1, que é área de nível 65. */
const ENDGAME = 65;
/**
 * Quanto da experiência os monstros dão pela diferença de nível, de 0,01 a 1. Fórmula da comunidade, da página Experience do poe2wiki.net (12/2026).
 * A redução geral depois do nível 65 não entra: ela vale em qualquer mapa e não muda a escolha.
 */
export function experiencia(nivel: number, area: number): number {
  const folga = nivel >= 64 ? 7 : 3 + Math.floor(nivel / 16), dif = nivel > area ? nivel - area : Math.max(0, area - nivel - folga);
  return Math.max(0.01, ((nivel + 5) / (nivel + 5 + dif ** 2.5)) ** 1.3);
}
const tecla = (t: string, texto: string): string => (t ? ` ${texto.replace('%', t)}` : '');
const ORDEM: Record<TomAviso, number> = { grave: 0, alerta: 1, info: 2 };

export function avisos(d: DadosAvisos): Aviso[] {
  const l: Aviso[] = [], poe = (id: string, tom: TomAviso, titulo: string, texto: string, faz: string, chave = titulo + texto): void => { l.push({ id, tom, titulo, texto, faz, chave: `${id}|${chave}` }); };
  const m = d.mapas?.ligado ? d.mapas : null, aqui = m?.lista.find((x) => x.dentro), endgame = (d.nivel ?? 0) >= ENDGAME || !!aqui;
  if (d.desligada) poe('desligada', 'grave', 'A habilidade principal está desligada', d.desligada, 'Confira a arma e os requisitos dela.');
  const ler = d.teclas.ler ? `aperte ${d.teclas.ler}` : 'use a tecla de ler a tela';
  // sem os níveis certos ou sem os pontos de atributo, dizer que algo desliga seria um palpite
  if (d.reler) poe('reler', 'info', 'Leia suas habilidades de novo', 'Uma versão anterior podia somar duas vezes o nível que as peças dão. O dano aparece maior que o real.', `Abra o painel de habilidades no jogo e ${ler}.`);
  else if (d.incerto && d.quebrado.length) poe('atributos', 'info', 'Seus atributos não foram conferidos', 'A Forja não sabe para onde foram seus pontos de atributo, e por isso não dá para dizer se algo está desligado.', `Abra a ficha do personagem no jogo e ${ler}.`);
  else for (const [i, x] of d.quebrado.entries()) poe(`quebrado${i}`, 'grave', 'Há algo desligado na sua build', `${x}.`, '');
  for (const r of d.resist ?? []) {
    const n = Math.round(r.tem), nome = `Resistência a ${r.nome}`, faz = `Troque uma peça por outra com essa resistência.${tecla(d.teclas.melhorar, 'Com o mouse numa peça sua, % mostra o que buscar.')}`;
    if (n < 0) poe(`res-${r.nome}`, r.min == null ? 'alerta' : 'grave', `${nome} negativa: ${n}%`, `Você recebe mais dano de ${r.nome} do que o normal.`, faz);
    else if (r.min != null && r.tem < r.min && endgame) poe(`res-${r.nome}`, 'grave', `${nome} em ${n}%`, `Faltam ${Math.ceil(r.min - r.tem)}% para o mínimo de ${r.min}%.`, faz);
  }
  if (aqui?.mortes) poe('morreu', 'alerta', aqui.mortes === 1 ? 'Você morreu neste mapa' : `Você morreu ${aqui.mortes} vezes neste mapa`, 'Cada morte em mapa tira 10% da experiência do nível.', 'O Omen of Amelioration no inventário evita 75% da perda, uma vez por mapa.');
  if (aqui && m) {
    const parada = m.rota.paradas.find((p) => p.id === aqui.parada && !p.feita);
    if (parada && parada.tier >= 15) poe('parada', 'alerta', 'Uma morte aqui perde a tentativa', 'Este mapa é da missão da Fortress.', 'Vá com calma no chefe.', aqui.id);
    const x = d.nivel ? experiencia(d.nivel, aqui.nivel) : 1, pct = Math.round(100 * x), alto = teto(m.lista);
    if (x < 0.5 && d.nivel! > aqui.nivel && tierMaximo(aqui.nivel) < alto) poe('xp', 'info', `Este mapa dá pouca experiência: ${pct}%`, `Ele é de nível ${aqui.nivel}, e você está no ${d.nivel}.`, `Para subir de nível, use Waystones mais altas: você já terminou até T${alto}. Só de passagem, não importa.`, `${aqui.nivel}`);
    else if (x < 0.5 && d.nivel! < aqui.nivel) poe('xp', 'info', `Monstros altos demais: ${pct}% da experiência`, `O mapa é de nível ${aqui.nivel}, e você está no ${d.nivel}.`, 'Um mapa mais baixo rende mais e é mais seguro.', `${aqui.nivel}`);
  }
  const mo = m && morrendo(m.lista);
  if (mo) poe('mortes', 'alerta', `Mortes em ${mo.n} dos últimos ${ULTIMOS} mapas`, `Todos de nível ${mo.nivel}.`, 'Sugestão da Forja: use Waystones de um tier abaixo por alguns mapas.');
  if (!d.temBuild) poe('build', 'info', 'Sem a sua build aberta', 'A Forja não tem como conferir resistências nem o que está desligado.', 'Abra a Forja e traga o seu personagem.');
  else if (d.falta.length) poe('falta', 'info', 'Falta registrar parte do personagem', `${d.falta.join(', ')}. Por isso as resistências não são conferidas aqui.`, 'Complete em Meu personagem, na Forja.');
  if (d.teclasRuins.length) poe('teclas', 'info', 'Atalho que não está valendo', `${d.teclasRuins.join(', ')}: repetido ou usado por outro programa.`, 'Troque em Painéis no jogo, na Forja.');
  return l.sort((a, b) => ORDEM[a.tom] - ORDEM[b.tom]);
}

/** Como foi o último mapa, para ver fora dele: o tempo contra a média das outras vezes no mesmo nível, e as mortes. Nulo dentro de um mapa. */
export function comoFoi(l: MapaFeito[]): { nome: string; tempo: number; dif: number | null; mortes: number } | null {
  const u = l.at(-1);
  if (!u || u.tempo < 1 || l.some((m) => m.dentro)) return null;
  const v = l.filter((m) => m !== u && m.vale && m.nivel === u.nivel);
  // com menos de três, uma média não diz nada
  return { nome: u.pt || u.nome, tempo: u.tempo, dif: u.vale && v.length >= 3 ? u.tempo - v.reduce((s, m) => s + m.tempo, 0) / v.length : null, mortes: u.mortes };
}
