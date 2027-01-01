// O Atlas como grafo: os mapas de uma captura, as linhas entre eles e a ordem em que vale fazê-los.
// Só entra o que apareceu na foto. Linha duvidosa nunca é usada calada: a rota sai sem ela ou, não havendo outra, com o trecho marcado.
export type EstadoNo = 'feito' | 'aberto' | 'apagado' | 'desconhecido';
export interface NoVisto { x: number; y: number; estado: EstadoNo; nota: number; icones: { id: string; nota: number }[] }
/** `nota` de 0 a 1: quanto da linha tem traço e se o caminho de volta deu no mesmo mapa. `linha` segue o desenho do jogo. */
export interface ArestaAtlas { a: number; b: number; nota: number; linha: [number, number][] }
export interface FotoAtlas { l: number; a: number; zoom: number; nos: NoVisto[]; arestas: ArestaAtlas[]; ms: Record<string, number> }

/** Daqui para cima a linha é certa. Conferido a olho em capturas fora do treino (docs/ATLAS.md). */
export const CERTA = 0.6;
export const ESTADOS: Record<EstadoNo, string> = { feito: 'Concluído', aberto: 'Disponível', apagado: 'Ainda fechado', desconhecido: 'Sem certeza' };

export type Mecanica = 'expedition' | 'ritual' | 'breach' | 'abyss' | 'delirium' | 'incursion' | 'chefe' | 'corrupcao' | 'unico' | 'essence' | 'irradiado' | 'especial' | 'outro';
/** Os ícones do Atlas que a Forja conhece, com o nome para mostrar e a mecânica a que pertencem. */
export const ICONES: Record<string, { nome: string; de: Mecanica }> = {
  expedition: { nome: 'Expedition', de: 'expedition' }, ritual: { nome: 'Ritual', de: 'ritual' }, breach: { nome: 'Breach', de: 'breach' }, breachhive: { nome: 'Breach Hive', de: 'breach' },
  abyss: { nome: 'Abyss', de: 'abyss' }, abyssaldepths: { nome: 'Abyssal Depths', de: 'abyss' }, abyssoverrun: { nome: 'Abyss (tomado)', de: 'abyss' }, delirium: { nome: 'Delirium', de: 'delirium' }, simulacrum: { nome: 'Simulacrum', de: 'delirium' },
  incursion: { nome: 'Vaal Beacon', de: 'incursion' }, mapboss: { nome: 'Chefe', de: 'chefe' }, mapbossspecial: { nome: 'Chefe mais forte', de: 'chefe' }, corruption: { nome: 'Corrupção', de: 'corrupcao' }, corruptionnexus: { nome: 'Corrupted Nexus', de: 'corrupcao' },
  uniquemap: { nome: 'Mapa único', de: 'unico' }, especial: { nome: 'Ícone dourado', de: 'especial' }, essence: { nome: 'Essence', de: 'essence' }, irradiated: { nome: 'Irradiated', de: 'irradiado' }, azmerispirit: { nome: 'Azmeri Spirit', de: 'outro' }, rogueexile: { nome: 'Rogue Exile', de: 'outro' },
  sanctification: { nome: 'Sanctification', de: 'outro' }, shrine: { nome: 'Shrine', de: 'outro' }, strongbox: { nome: 'Strongbox', de: 'outro' }, trader: { nome: 'Mercador', de: 'outro' }, hideout: { nome: 'Esconderijo', de: 'outro' },
};
export const MECANICAS: Record<Mecanica, string> = {
  expedition: 'Expedition', ritual: 'Ritual', breach: 'Breach', abyss: 'Abyss', delirium: 'Delirium', incursion: 'Vaal Temple', chefe: 'Chefes', corrupcao: 'Corrupção', unico: 'Mapas únicos', essence: 'Essences', irradiado: 'Irradiated', especial: 'Ícone dourado', outro: 'Outros',
};
/** A mecânica que cada guia de farm procura no Atlas. */
export const DO_FARM: Record<string, Mecanica> = { expedition: 'expedition', ritual: 'ritual', breach: 'breach', abyss: 'abyss', delirium: 'delirium', temple: 'incursion', templo: 'incursion', bosses: 'chefe', chefes: 'chefe' };
export const mecanicasDe = (n: NoVisto): Mecanica[] => [...new Set(n.icones.map((i) => ICONES[i.id]?.de).filter((m): m is Mecanica => !!m))];

/** `destino`: o mapa que a pessoa escolheu nesta leitura. */
export interface Pedido { destino: number | null }
/** `evita`: a pessoa não quer passar por este mapa agora. */
export interface Correcao { estado?: EstadoNo; poe?: Mecanica[]; tira?: Mecanica[]; evita?: boolean }
const ICONE_DE: Record<Mecanica, string> = { expedition: 'expedition', ritual: 'ritual', breach: 'breach', abyss: 'abyss', delirium: 'delirium', incursion: 'incursion', chefe: 'mapboss', corrupcao: 'corruption', unico: 'uniquemap', essence: 'essence', irradiado: 'irradiated', especial: 'especial', outro: 'shrine' };
/** O que a pessoa corrigiu à mão vale mais que a leitura. Muda só esta cópia: a do jogo continua como está. */
export function corrige(f: FotoAtlas, c: Record<number, Correcao>): FotoAtlas {
  return { ...f, nos: f.nos.map((n, i) => {
    const q = c[i];
    if (!q) return n;
    const icones = n.icones.filter((x) => !(q.tira ?? []).includes(ICONES[x.id]?.de));
    for (const m of q.poe ?? []) if (!icones.some((x) => ICONES[x.id]?.de === m)) icones.push({ id: ICONE_DE[m], nota: 1 });
    return { ...n, estado: q.estado ?? n.estado, nota: q.estado ? 1 : n.nota, icones };
  }) };
}

export type Vizinhos = { para: number; e: ArestaAtlas }[][];
export function vizinhos(f: FotoAtlas, corte: number): Vizinhos {
  const v: Vizinhos = f.nos.map(() => []);
  for (const e of f.arestas) if (e.nota >= corte && e.a !== e.b && f.nos[e.a] && f.nos[e.b]) { v[e.a].push({ para: e.b, e }); v[e.b].push({ para: e.a, e }); }
  return v;
}
/** Por onde dá para começar. Azul ligado a um concluído é certo; azul solto aparece como disponível, mas a foto não mostra por que caminho. */
export function comecos(f: FotoAtlas, v: Vizinhos = vizinhos(f, CERTA)): Map<number, number> {
  const o = new Map<number, number>();
  f.nos.forEach((n, i) => { if (n.estado === 'aberto') o.set(i, v[i].some((x) => f.nos[x.para].estado === 'feito') ? 0 : SOLTO); });
  return o;
}
/** Mapa que aparece como disponível sem um concluído ligado a ele na foto. */
const SOLTO = 0.75;

/** O que o jogo põe por cima do Atlas, numa foto de 1080 de altura: barra do alto, colunas dos lados, globos e atalhos. `dx`: 0 preso à esquerda, 1 ao meio, 2 à direita. */
const FAIXAS: [dx: 0 | 1 | 2, x0: number, y0: number, x1: number, y1: number][] = [
  [1, -400, 0, 285, 90], [0, 0, 0, 100, 112], [0, 0, 180, 84, 480], [2, -200, 0, 0, 80], [2, -84, 150, 0, 752],
  [0, 0, 768, 222, 862], [0, 0, 860, 235, 1080], [0, 230, 926, 512, 1080], [0, 480, 930, 530, 1080], [2, -200, 790, 0, 862], [2, -240, 856, 0, 1080], [2, -555, 926, -236, 1080],
  [1, -402, 966, -348, 1022], [1, -480, 1040, -340, 1080], [1, -480, 1060, 460, 1080],
  // o painel de lacaios, no meio, embaixo
  [1, -192, 900, 192, 1080],
];
export const naBarra = (l: number, x: number, y: number, folga = 0): boolean => x < folga || y < folga || x >= l - folga || y >= 1080 - folga
  || FAIXAS.some(([d, x0, y0, x1, y1]) => { const o = (d * l) / 2; return x >= o + x0 - folga && x < o + x1 + folga && y >= y0 - folga && y < y1 + folga; });
