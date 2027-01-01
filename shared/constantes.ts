import type { Acao, Ajustes, Aparencia, Cenario } from './tipos';

export const NOME = 'Forja PoE2';
export const AVISO_GGG = "This product isn't affiliated with or endorsed by Grinding Gear Games in any way.";

/** Espaços do equipamento com o nome que o Path of Building usa. */
export const ESPACOS = ['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Weapon 1 Set 3', 'Weapon 2 Set 3'] as const;
export const ROTULO: Record<string, string> = {
  'Weapon 1': 'Arma primária', 'Weapon 2': 'Mão secundária', 'Weapon 1 Swap': 'Arma primária, set 2', 'Weapon 2 Swap': 'Mão secundária, set 2', 'Weapon 1 Set 3': 'Arma primária, set 3', 'Weapon 2 Set 3': 'Mão secundária, set 3',
  Helmet: 'Capacete', 'Body Armour': 'Peitoral', Gloves: 'Luvas', Boots: 'Botas', Belt: 'Cinto', Amulet: 'Amuleto', 'Ring 1': 'Anel 1', 'Ring 2': 'Anel 2', 'Ring 3': 'Anel 3',
  'Flask 1': 'Frasco 1', 'Flask 2': 'Frasco 2', 'Charm 1': 'Charm 1', 'Charm 2': 'Charm 2', 'Charm 3': 'Charm 3', 'Charm 4': 'Charm 4', 'Charm 5': 'Charm 5', 'Charm 6': 'Charm 6', 'Arm 1': 'Enxerto de braço 1', 'Arm 2': 'Enxerto de braço 2', 'Leg 1': 'Enxerto de perna 1', 'Leg 2': 'Enxerto de perna 2',
};
export const rotulo = (s: string): string => ROTULO[s] ?? (/^Jewel \d+$/.test(s) ? 'Jewel' : s.replace(/^(.+) Jewel Socket (\d)$/, (_, p: string, n: string) => `Jewel ${n} em ${(ROTULO[p] ?? p).toLowerCase()}`));
export const nomeLugar = (o: { slot: string; perto?: string }): string => rotulo(o.slot) + (o.perto ? ` perto de ${o.perto}` : '');
/** Arma de um conjunto que a habilidade não usa: `conjunto` é o que ela usa, em `Conta.conjunto`. */
export const reserva = (s: string, conjunto = 1): boolean => /^Weapon/.test(s) && (/Swap/.test(s) ? 2 : /Set 3/.test(s) ? 3 : 1) !== conjunto;

export const CENARIOS: { id: Cenario; nome: string }[] = [
  { id: 'build', nome: 'Como na build' }, { id: 'mapa', nome: 'Mapa comum' }, { id: 'raro', nome: 'Raro ou único' },
  { id: 'boss', nome: 'Chefe' }, { id: 'pinaculo', nome: 'Chefe de pináculo' },
];

export const ACOES: { id: Acao; nome: string }[] = [
  { id: 'build', nome: 'Abrir a build' }, { id: 'arvore', nome: 'Árvore passiva por cima do jogo' }, { id: 'preco', nome: 'Preço do item' },
  { id: 'comparar', nome: 'Comparar com a peça que uso' }, { id: 'vestir', nome: 'Colocar na build a peça que estou usando' }, { id: 'melhorar', nome: 'O que melhorar nesse espaço' }, { id: 'gemas', nome: 'Gemas da build' },
  { id: 'equipamento', nome: 'Equipamento da build' }, { id: 'estatisticas', nome: 'Números da build' }, { id: 'ler', nome: 'Ler o que está na tela (foto)' },
  { id: 'painel', nome: 'Abrir ou fechar o painel' }, { id: 'hideout', nome: 'Ir para o hideout' }, { id: 'mapa', nome: 'Tempo do mapa e Rota do Atlas' },
  { id: 'templo', nome: 'Onde pôr as salas do Vaal Temple' }, { id: 'craft', nome: 'O craft já saiu?' },
  { id: 'agora', nome: 'Mostrar ou tirar o que fazer agora' }, { id: 'atlas', nome: 'Navegação do Atlas' },
];

export const AJUSTES: Ajustes = {
  painel: true,
  teclas: { build: 'Alt+B', arvore: 'Alt+T', preco: 'Ctrl+D', comparar: 'Ctrl+Shift+C', vestir: 'Ctrl+Shift+E', melhorar: 'Alt+U', gemas: 'Alt+G', equipamento: 'Alt+E', estatisticas: 'Alt+S', ler: 'F8', painel: 'F11', hideout: 'F5', mapa: 'Alt+M', templo: 'Alt+V', agora: 'Alt+N', craft: 'Alt+C', atlas: 'Alt+A' },
  nunca: [], meta: null,
  copia: false, aoCopiar: true, registro: false, registroArquivo: '', pastaPob: '', idioma: '', itensEm: 'en', liga: '', ociosoMin: 10,
  aparencia: { janela: 0, painel: 32, vidro: true, efeitos: 60, sombras: true }, preso: false, lugar: { x: 0.62, y: 0.08, l: 760, a: 860 }, modoPainel: 'completo',
  segura: true,
  arvore: { x: 0, y: 0, escala: 1, opacidade: 0.85, acompanha: true, oculta: [] },
  farm: { id: '', nivel: 'barato' }, quer: {},
  agora: { abre: true, mini: false, x: 0.012, y: 0.2 },
  regua: { excelente: 25, significativo: 10, upgrade: 3, marginal: 0.5, res_min: 75 },
  animar: true, zoom: 0, menuCurto: false, atualiza: true, versaoNova: true, modo: 'simples', imagens: true, mercadoEm: 'janela', trazSo: true, folga: 0, moedaRef: 'auto', aoFechar: 'bandeja',
};

export type Nivel = 'economico' | 'equilibrado' | 'premium';
/** Os três níveis de Aparência. Cada um só escreve os ajustes; o nível em uso é descoberto por eles, e o que não bate com nenhum é "do seu jeito". */
export const NIVEIS: { id: Nivel; nome: string; diz: string; a: Aparencia; animar: boolean }[] = [
  { id: 'economico', nome: 'Econômico', diz: 'Superfícies lisas, sem desfoque, sombra nem animação. Para PC mais fraco.', a: { janela: 0, painel: 0, vidro: false, efeitos: 0, sombras: false }, animar: false },
  { id: 'equilibrado', nome: 'Equilibrado', diz: 'Vidro moderado nos painéis do jogo, gradientes suaves e animações curtas.', a: AJUSTES.aparencia, animar: true },
  { id: 'premium', nome: 'Premium', diz: 'Vidro mais forte, também na janela principal, com mais luz e profundidade.', a: { janela: 14, painel: 44, vidro: true, efeitos: 100, sombras: true }, animar: true },
];
export const nivelDe = (a: Aparencia, animar: boolean): Nivel | '' => NIVEIS.find((n) => n.animar === animar && (Object.keys(n.a) as (keyof Aparencia)[]).every((k) => n.a[k] === a[k]))?.id ?? '';

export const IDIOMAS: { id: string; nome: string }[] = [
  { id: '', nome: 'Descobrir sozinho' }, { id: 'pt', nome: 'Português (Brasil)' }, { id: 'en', nome: 'English' }, { id: 'es', nome: 'Español' }, { id: 'de', nome: 'Deutsch' },
  { id: 'fr', nome: 'Français' }, { id: 'ru', nome: 'Русский' }, { id: 'ko', nome: '한국어' }, { id: 'ja', nome: '日本語' }, { id: 'cmn-Hant', nome: '繁體中文' }, { id: 'th', nome: 'ไทย' },
];

/** Único lugar para onde o programa abre o navegador. */
export const SITES = ['www.pathofexile.com', 'pathofexile.com', 'pathofexile2.com', 'poe.ninja', 'mobalytics.gg', 'maxroll.gg', 'pathofbuilding.community', 'github.com', 'creativecommons.org', 'repoe-fork.github.io', 'poe2db.tw', 'www.youtube.com', 'farmofexile.com', 'vtomes.com', 'rankedboost.com', 'outputlag.com'];
export function siteLiberado(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && SITES.includes(u.hostname);
  } catch { return false; }
}
/** Nível do personagem que cada nível de gema pede, igual em quase todas as gemas (levelRequirement em dados/pob/src/Data/Skills). */
export const NIVEL_GEMA = [0, 3, 6, 10, 14, 18, 22, 26, 31, 36, 41, 46, 52, 58, 64, 66, 72, 78, 84, 90];
/** O maior texto copiado que o programa aceita ler. */
export const PAGINA_MAX = 600_000;
