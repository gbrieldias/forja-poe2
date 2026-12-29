/** Um trecho do trabalho: já passou de `de` e termina em `ate`, de 0 a 1. */
export interface Marco { texto: string; de: number; ate: number }

/** Onde cada etapa da análise de uma peça começa: [na rápida, na completa, que aproveita o que a rápida mediu]. Tempos medidos em docs/OPTIMIZATION_ENGINE.md. */
const ETAPAS = {
  sem: ['Tirando a peça da build para ver o que ela segura.', 0, 0],
  bases: ['Testando as bases que você pode usar.', 0.01, 0.005],
  medir: ['Medindo cada atributo possível, um por um, na sua build.', 0.07, 0.01],
  montar: ['Montando a melhor peça que o jogo permite.', 0.16, 0.015],
  conferir: ['Conferindo os pontos com raras sorteadas.', 0.7, 0.02],
  pesos: ['Acertando os pesos com as raras que ficariam no topo.', 0.81, 0.025],
  lados: ['Montando a peça de mais dano e a de mais defesa.', null, 0.2],
  outras: ['Montando a melhor peça em outras bases.', null, 0.27],
  juntos: ['Procurando atributos que rendem mais juntos.', null, 0.75],
  restricoes: ['Medindo quanto custam as restrições.', null, 0.86],
  valores: ['Medindo quanto cada atributo rende em vários valores.', null, 0.98],
} as const satisfies Record<string, readonly [string, number | null, number]>;
export type EtapaAnalise = keyof typeof ETAPAS;
export function etapaDe(id: EtapaAnalise, completa: boolean): Marco {
  const l = Object.keys(ETAPAS) as EtapaAnalise[], onde = (x: EtapaAnalise | undefined) => (x ? ETAPAS[x][completa ? 2 : 1] : null) ?? 1;
  return { texto: ETAPAS[id][0], de: onde(id), ate: onde(l[l.indexOf(id) + 1]) };
}
/** `depois`: a completa de uma peça que já tinha a rápida pronta. */
export type ParteAnalise = 'rapida' | 'unicos' | 'completa' | 'depois';
/** Quanto cada parte ocupa na conta de uma peça. Em Todas as peças, a completa fica para o fim e tem uma barra só dela. */
export function parteDe(p: ParteAnalise, todas: boolean): Pick<Marco, 'de' | 'ate'> {
  if (p === 'depois' || (p === 'completa' && todas)) return { de: 0, ate: 1 };
  const [a, b] = todas ? [0.57, 1] : [0.24, 0.42];
  return p === 'rapida' ? { de: 0, ate: a } : p === 'unicos' ? { de: a, ate: b } : { de: b, ate: 1 };
}
/** Um marco dentro de outro maior: a etapa da peça dentro da conta da build inteira. */
export const dentroDe = (m: Pick<Marco, 'de' | 'ate'>, de: number, ate: number): { de: number; ate: number } => ({ de: de + (ate - de) * m.de, ate: de + (ate - de) * m.ate });
/** O próximo ponto da barra: anda devagar para o fim do trecho e não chega nele antes de a etapa acabar. */
export const avanca = (v: number, ate: number): number => v + Math.max(0, ate - v) * 0.03;
/** O número escrito: 100 só quando acabou mesmo. */
export const porcento = (v: number): number => (v >= 1 ? 100 : Math.min(99, Math.floor(v * 100 + 1e-9)));
