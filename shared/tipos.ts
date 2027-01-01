// Tudo que passa entre o processo principal, o preload e as telas.
import type { Junto, Lugar } from './atlas-junto';
import type { BaseEstrategias, PerfilNav, VistaNav } from './estrategias';
import type { EstadoTrader, GuardaTrader, OpcoesTrader, ResultadoTrader, ValoresTrader } from './trader';
import type { Marco } from './andamento';
import type { Contexto } from './contexto';
import type { Novidades } from './novidades';
import type { AvisoCraft } from './pronto';
import type { AvisoMapa } from './waystone';
import type { Correcao, FotoAtlas, Pedido } from './atlas-rota';
import type { PrefFarm, VistaAtlas } from './conselho-farm';
import type { AcaoJornada, GuiasPassos, Jornada } from './jornada';
import type { ItemRenda, Sessao } from './rendimento';
import type { Premio } from './runas';

export type Atributo = 'forca' | 'destreza' | 'inteligencia' | '';

// ---------- o que sai da build ----------
export interface Gema { nome: string; pt: string; suporte: boolean; nivel: number | null; qualidade: number; cor: Atributo; familia: string; grau: number; ligada: boolean;
  /** skill que não é gema: vem de uma peça */
  dada?: boolean }
/** O que a dica mostra. `pede`: peso de Força, Destreza e Inteligência no requisito; `texto` só existe em inglês. */
export interface TextoGema { marcas: string; texto: string; pede: [number, number, number]; armas: string }
export interface InfoImagens { versao: string; gerado: string; nomes: number; guardadas: number; ocupa: number; faltam: string[] }
/** `concedida`: a pessoa copiou do jogo uma habilidade que uma peça ou passiva dela concede. É uma só, e a conta usa a concedida. */
export interface Grupo { concedida?: boolean; rotulo: string; ligado: boolean; espaco: string; fonte: string; conjuntos: number[]; gemas: Gema[] }
export interface PecaRef { slot: string; nome: string; base: string; basePt: string; rar: string; linhas: string[]; pt: string[]; runas: number }
export interface Passivas { versao: string; classe: number; asc: number; nos: number[]; set1: number[]; set2: number[]; joias: { no: number; nome: string; base: string; rar?: string; linhas: string[]; pt: string[] }[] }
export interface Fase {
  id: string; titulo: string; nivel: number | null; ato: number | null;
  grupos: Grupo[]; passivas: Passivas | null; pecas: PecaRef[]; notas: string; avisos: string[];
  /** dá para calcular o dano: veio do Path of Building ou foi convertida por ele */
  calcula: boolean;
}
export interface Referencia {
  id: string; nome: string; classe: string; ascendencia: string;
  origem: { tipo: 'pob' | 'ninja' | 'mobalytics' | 'maxroll'; url: string };
  importada: number; notas: string; principal: string; fases: Fase[];
}

// ---------- o que o Path of Building responde ----------
/** `marcas`: os assuntos do atributo no Path of Building ("life", "critical"...) */
export interface Faixa { de: number; tier: number; tipo: 'Prefix' | 'Suffix'; r: number[][]; nivel?: number; marcas?: string[] }
export interface LinhaPeca { k: 'explicito' | 'implicito' | 'runa' | 'encanto'; t: string; pt: string; faixa?: Faixa;
  /** só em único: até onde este valor pode variar */
  varia?: number[][];
  /** linha Bonded que não vale nesta build */
  parada?: boolean }
export interface Peca {
  nome: string; nomePt: string; base: string; basePt: string; rar: string; tipo: string; categoria: string | null; classe?: string; ilvl: number; q: number; nivelReq: number;
  corrompido: boolean; linhas: LinhaPeca[]; naoLidas: string[]; concede: string[];
  defesa?: { ar?: number; ev?: number; es?: number; ward?: number; block?: number; spirit?: number };
  arma?: { aps: number; crit: number; dps: number; edps: number; pdps: number };
}
export interface SemAtributo { de: 'peca' | 'gema' | 'suportes'; nome: string; slot?: string; k: 'Str' | 'Dex' | 'Int'; pede: number; tem: number }
export interface Conta {
  dps: number; bruto: number; nivel: number; suportes: number; modo: string; lacaio: boolean; skill: string;
  /** Conjunto de armas que a habilidade usa: 1, 2 ou 3 */
  conjunto?: number;
  /** O número da tela do jogo: sem inimigo, com a Rage e as cargas escolhidas */
  jogo?: { dps: number; /** o que o painel do jogo escreve, quando é outro número: sem Ambush nem estado do inimigo */ painel?: number; /** e quando ele é o dano de um uso, e não por segundo */ painelUso?: boolean; /** o golpe, a velocidade e o crítico que ficam ao lado de `painel` */ noPainel?: { medio: number; velocidade: number; critico?: number; multi?: number; faixa?: { t: string; min: number; max: number }[] }; medio: number; velocidade: number; critico?: number; multi?: number; /** dano de cada tipo por golpe, sem crítico */ faixa?: { t: string; min: number; max: number }[]; /** cada uso bate com as duas armas, e o painel mostra a média dos dois golpes */ golpes?: number; semRage?: number; comRage?: number; /** com o que veio ligado na build e o painel do jogo não conta */ luta?: number; deLuta?: string[]; /** quanto a conta foi esticada para partir do DPS que o jogo mostra */ fator?: number };
  /** nesta comparação, o dano julgado é o da tela do jogo, e não o contra o inimigo */
  peloJogo?: boolean;
  /** O que a habilidade tem e o painel do jogo não multiplica */
  alcance?: { projeteis?: number; atravessa?: number; divide?: number; separa?: number; corrente?: number; raio?: number; totens?: number; lacaios?: number };
  ficha: Record<string, number>; of: Record<string, number>; tipos: Record<string, number>; desligada?: string; aviso?: string; cai?: string;
  /** O que pede mais atributo do que o personagem tem, e por isso o jogo desliga */
  pede?: SemAtributo[];
  /** Quem reserva Espírito, só quando ele não chega */
  reserva?: { nome: string; n: number }[];
  /** As peças que desligam com a troca, na ordem, e a build sem elas */
  cadeia?: { passos: SemAtributo[]; ficha: Record<string, number>; dps: number; pede?: SemAtributo[]; reserva?: { nome: string; n: number }[] };
  /** DPS das outras habilidades de dano da build na mesma situação */
  outras?: Record<string, number>;
  /** Ambush completo, em dano de uma vez: o golpe, o Corrupted Blood que ele deixa e a explosão do Engulf. O Path of Building não junta isso. */
  ambush?: { total: number; golpe: number; sangue: number; engulf: number; semEngulf?: boolean };
  /** A conta tem parte feita pela Forja: Decay no Herald of Chayula, o tornado do Archon of Chayula, ou só o bônus do Archon (`mais`, em %). */
  estimativa?: { tipo: 'herald' | 'tornado' | 'archon'; acertos?: number; porAcerto?: number; decay?: number; mais?: number };
  /** Com duas armas, o Engulf in Darkness conta só com a que tem o suffix: o nome dela. */
  soArma?: string;
}
/** O que não entrou na conta. `dano`: a linha fala de dano, então pode mudar o DPS de verdade. */
export interface ForaDaConta { tipo: 'peca' | 'passiva' | 'suporte' | 'maldicao' | 'falha'; onde: string; slot?: string; t: string; pt?: string; dano: boolean }
export interface SkillCalc {
  id: string; nome: string; pt: string; gema: string; papel: string; dps: number; jogo?: number; painel?: number; painelUso?: boolean; nivel: number; nivelGema: number; qualidade: number; fonte: string; modo: string;
  suportes: string[]; suportesPt: string[]; aplicados: number; tipos: Record<string, boolean>; dano: Record<string, number>; ritmo: number; grupo: number;
  /** dano em parte calculado pela Forja */
  estimativa?: boolean;
}
/** Rage e cargas: quanto a build pode ter e quanto está valendo na conta */
/** `s_…` são as situações da luta que a Forja conta (SITUACOES em suplemento.lua): só vêm quando a build tem uma linha que depende delas. */
export interface EstadoCombate { id: `s_${string}` | 'rage' | 'power' | 'frenzy' | 'endurance' | 'chamas' | 'ambush' | 'darkness' | 'acertos' | 'archon' | 'mark'; nome: string; max: number; atual: number }
export type Combate = Partial<Record<EstadoCombate['id'], number>>;
/** O DPS lido na tela do jogo e a Rage que o explica. Sem `rage`, nenhuma quantidade dá esse número. */
export interface LeituraRage { en: string; lido: number; sem: number; cheia: number; max: number; rage?: number; conta?: number; /** no meio da faixa quase todo número fecha com alguma Rage: é uma pergunta, não uma leitura */ talvez?: number }
export interface Resumo {
  classe: string; asc: string; nivel: number; nos: number; usar: string | null; avisoSkill: string | null; conta: Conta | null;
  estados?: EstadoCombate[]; fora?: ForaDaConta[]; skills: SkillCalc[]; pecas: Record<string, Peca>; notas: string[]; ruins: string[]; notaveis: { nome: string; tipo: string; asc?: string }[];
  deteccao: { principal: string | null; confianca: string; candidatas: { id: string; nome: string; motivos: string[]; pontos: number; papel: string }[] };
}
export type Selo = 'Excelente' | 'Significativo' | 'Upgrade' | 'Marginal' | 'Equivalente' | 'Downgrade' | 'DowngradeSignificativo' | 'Minimo' | 'Incompativel' | 'SemDados';
export type Medida = 'dps' | 'medio' | 'rajada' | 'ambush' | 'continuo' | 'outras' | 'velocidade' | 'critico' | 'multcritico' | 'ehp' | 'golpe' | 'vida' | 'escudo' | 'armadura' | 'evasao' | 'bloqueio' | 'fogo' | 'frio' | 'raio' | 'caos'
  | 'mana' | 'sustento' | 'regenera' | 'espirito' | 'forca' | 'destreza' | 'inteligencia' | 'movimento' | 'raridade';
export type Medidas = Partial<Record<Medida, number>>;
/** O que fica fora do painel do jogo, calculado à parte. */
export interface ExtrasDano { skill: string; inimigos: { id: Cenario; nome: string; dps: number }[] }
/** O que a pessoa quer da build. `id` é um dos prontos de shared/objetivos.ts ou "proprio"; `minimos` são valores finais que a build não pode perder. */
export interface Objetivo { id: string; pesos: Medidas; minimos: Medidas }
/** `pontos`: a média das variações pelo objetivo escolhido; `medidas`: quanto cada número mudou, em % ou pontos de porcentagem */
export interface Veredito { selo: Selo; nome: string; pontos: number; medidas: Medidas; dif: number; pct: number; vida_pct: number; quebra: string[]; alertas: string[]; motivos: string[];
  /** a peça derruba alguma resistência abaixo do mínimo pedido */
  resist?: boolean }
export interface OpcaoTroca { slot: string; /** só no encaixe de joia: a passiva notável mais próxima, que é o que distingue um do outro */ perto?: string; atual: Peca | null; novo: Conta; perde: string[]; veredito: Veredito }
/** Um suporte que combina com a habilidade. `familias`: dois da mesma não valem juntos. `linhagem`: só um de cada por personagem. */
export interface SuporteCabe { nome: string; pt: string; cor: Atributo; linhagem?: boolean; familias: string[] }
/**
 * Os suportes de uma habilidade (`alvo`) e a troca escolhida contra eles. `de`: a habilidade de quem a conta mostra o dano. `fora`: os de linhagem
 * ligados em outras habilidades, e `limite`, quantos de cada a build aceita. `semEfeito`: escolhidos que não chegam a nenhuma habilidade.
 */
export interface Suportes {
  alvo: string; de: string; atuais: string[]; suportes: string[]; teto: number; limite: number; l: SuporteCabe[]; fora: { nome: string; onde: string }[]; semEfeito: string[];
  troca: { antes: Conta; novo: Conta; veredito: Veredito } | null;
}
export interface Comparacao {
  raw: string; item: Peca; antes: Conta; op: OpcaoTroca[]; nivelPersonagem: number; naoCalculado: string[]; preco: [number, string, string] | null; idioma: string | null;
}
export interface Efeito { t: string; pt: string; v: Medidas }
/** Uma runa, soul core ou idol que cabe na peça. `presa`: o jogo não deixa trocar depois. `limite`: quantas o personagem pode ter. `laco`: linha Bonded. `libera`: faz valer as linhas Bonded dos outros Idols da peça. */
export interface RunaPeca { nome: string; pt: string; tipo: string; nivel: number; limite?: number; familia?: string; presa?: boolean; naCorrompida?: boolean; libera?: boolean; linhas: { t: string; pt: string; laco?: boolean }[] }
/** Os encaixes da peça em uso, "None" quando vazio, e a peça com as runas escolhidas contra ela. `semNome`: linhas de runa que o Path of Building não soube dizer de qual são. `bonded`: a build tem a passiva que libera as linhas Bonded. */
export interface Runas {
  slot: string; lugares: string[]; atuais: string[]; runas: string[]; semNome: string[]; teto: number; corrompido: boolean; bonded: boolean; l: RunaPeca[];
  /** runas com limite que o personagem já tem em outras peças; `familia` diz quais dividem o mesmo limite */
  fora: { nome: string; slot: string; familia: string }[]; comp: Comparacao | null;
}
export interface Rende extends Efeito { min: string; tipo: 'Prefix' | 'Suffix'; ids: string[]; nivel: number; familia: string }
// ---------- otimizador de peças ----------
/** O que a troca não pode tirar da build. Cada linha liga e desliga sozinha; as resistências ficam em `resist`. */
export interface Regras {
  /** as pesquisas já pedem os atributos que faltariam */ atributos: boolean; /** nenhuma habilidade ligada hoje pode desligar */ habilidades: boolean; vida: boolean; escudo: boolean;
  /** quanto de EHP a troca pode custar, em %. Nulo: sem limite */
  defesa: number | null;
  mesmaBase: boolean; unicos: boolean;
}
/** `falta`: quanto a peça nova precisa trazer, medido com uma peça lisa no lugar. `busca`: o total que o site sabe exigir. */
export interface Exigencia { id: string; nome: string; alvo: number; un: string; falta: number; busca?: string }
/** Um atributo possível na base, medido em cima de uma peça montada. `especial`: só em peça desecrated ou de Perfect Essence. `parte`: linha que só existe dentro de um híbrido. */
export interface Sondado extends Efeito { min: string; tipo: 'Prefix' | 'Suffix'; ids: string[]; nivel: number; familia: string; especial?: 'desecrated' | 'essencia'; parte?: boolean; tiers: { nivel: number; min: string; max: string }[] }
export type Papel = 'obrigatorio' | 'prioritario' | 'desejavel' | 'situacional' | 'irrelevante' | 'incompativel';
/** `liso`: o ganho na peça sem atributos. `cheio`: o ganho na peça já boa. `tem`: a peça em uso já traz. */
export interface ModMedido { t: string; pt: string; tipo: 'Prefix' | 'Suffix'; ids: string[]; familia: string; nivel: number; especial?: 'desecrated' | 'essencia'; de: string; ate: string; liso: number; cheio: number; v: Medidas; vCheio: Medidas; tem: boolean; papel: Papel }
/** Dois atributos que rendem juntos (`junto`) mais do que a soma de cada um sozinho. */
export interface Sinergia { a: string; b: string; ids: string[]; soA: number; soB: number; junto: number }
/** Uma rara montada com atributos que o jogo permite e calculada inteira. Não é um anúncio: é o que dá para esperar. */
export interface PecaMontada { linhas: { t: string; pt: string; tipo: 'Prefix' | 'Suffix'; ids: string[] }[]; base: string; basePt: string; ganho: number; v: Medidas; quebra: string[]; alertas: string[]; /** o texto da peça, para calcular junto com outras */ raw?: string }
/** O ganho de um atributo em vários valores. `cai`: cada ponto a mais rende menos. `para`: a partir de `em` não rende mais. `salta`: em `em` ele passa a render muito mais. */
export interface Curva { t: string; pt: string; ids: string; pontos: { v: number; g: number }[]; tipo: 'reta' | 'cai' | 'para' | 'salta'; em?: number }
export type Estrategia = 'forja' | 'ofensiva' | 'defensiva' | 'equilibrio' | 'custo' | 'base' | 'sinergia' | 'gargalo' | 'livre' | 'parecida';
/** Uma pesquisa pronta. `ganho`: o que a melhor peça possível para ela daria, naquilo que ela procura; `geral`: a mesma peça no objetivo escolhido; `v`: em que medidas. `filtros`: o que ela pede ao site, em texto. */
export interface PlanoBusca { id: Estrategia; nome: string; porque: string; link: string; ganho: number; geral: number; v: Medidas; pesos: { ids: string; pt: string; peso: number }[]; filtros: string[]; base?: string }
export interface BaseMedida { nome: string; pt: string; sub: string; nivel: number; liso: number; ganho: number | null; minha: boolean }
/** Tudo que a Forja descobriu sobre um espaço da build, sem consultar o mercado. */
export interface AnaliseSlot {
  slot: string; completa: boolean; nivel: number; base: string; basePt: string;
  /** a arma é do conjunto que a habilidade da conta usa */
  usada: boolean;
  antes: Conta; /** a build com o espaço vazio */ sem: Conta; perdeSem: string[]; vSem: Medidas;
  exige: Exigencia[]; mods: ModMedido[]; sinergias: Sinergia[];
  /** quanto cada linha da peça em uso rende hoje */
  minhas: { t: string; pt: string; ganho: number; v: Medidas }[];
  /** com o melhor tier de cada atributo, e com o tier do meio */
  melhor: PecaMontada | null; viavel: PecaMontada | null; /** o ganho com o valor mais alto de cada um */ topo: number | null;
  /** o ganho da melhor peça sem nenhuma das restrições; nulo quando não foi medido */
  semRestricao: number | null;
  /** só na análise completa */ curvas?: Curva[];
  bases: BaseMedida[]; planos: PlanoBusca[]; /** estratégias que não viraram pesquisa, e por quê */ deixadas: { nome: string; porque: string }[];
  /** quanto a soma de pontos acompanha a conta de verdade, em raras sorteadas: `r` é a correlação */
  prova: { n: number; r: number; min: number } | null;
  contas: number; ms: number;
}
/** Quanto a Forja procura antes de responder. Muda a quantidade de contas, nunca a de pedidos ao site. */
export type Profundidade = 'rapida' | 'inteligente' | 'profunda';
/** O papel de uma peça num plano. `sozinha`: o ganho dela sem as outras. `falta`: o que o plano perde se ela sair. */
export interface Parcela { id: string; sozinha: number; quebraSozinha: string[]; falta: number; quebraSem: string[] }
export type NomePlano = 'economico' | 'recomendado' | 'maximo' | 'dano' | 'defesa' | 'equilibrio' | 'uma' | 'duas' | 'tres';
/** Peças para trocar juntas, calculadas juntas. `soma`: os ganhos de cada uma sozinha, somados, só para mostrar que não é a mesma coisa. `passos`: a ordem de vestir; `seguro`: em nenhum passo a build quebra. */
export interface PlanoCompra { nome: NomePlano; ids: string[]; custo: number | null; ganho: number; antes: Conta; novo: Conta; medidas: Medidas; alertas: string[]; parcelas: Parcela[]; soma: number; passos: string[]; seguro: boolean }
export interface Montado { planos: PlanoCompra[]; escolhas: PlanoCompra[]; porTamanho: PlanoCompra[]; degraus: { custo: number; ganho: number; n: number }[];
  /** peças que sozinhas são reprovadas e dariam mais que o melhor plano, com o motivo */ presas: { id: string; ganho: number; quebra: string[] }[];
  opcoes: number; possiveis: number; calculados: number; reprovados: number; naFronteira: number; parado: boolean; ms: number }
/** Onde repor o que falta para uma peça poder entrar. `de` e `ate`: as duas juntas, com uma rara de tier médio e com a melhor possível. */
export interface Compensa { falta: { nome: string; n: number; un: string }[]; lugares: { slot: string; de: number; ate: number; quebra: string[]; linhas: string[]; plano: PlanoBusca | null }[]; semSaida: string }
/** O que ainda dá para fazer numa peça. Só fatos: chance e custo de crafting o Path of Building não calcula. */
export interface Craft {
  rar: string; ilvl: number; corrompido: boolean; podeRaro: boolean; limite: { Prefix: number; Suffix: number }; usados: { Prefix: number; Suffix: number };
  /** atributos que não deu para dizer se são prefixo ou sufixo */
  incertas: number;
  /** quantos prefixos, e quantos sufixos, ela aceita depois de virar rara; só em peça normal ou mágica */
  rara?: number;
  /** nível do item que libera todos os tiers, e quantos dos tipos de atributo já têm o melhor tier liberado */
  topo: number; familias: number; noTopo: number;
  mods: { t: string; pt: string; tipo: 'Prefix' | 'Suffix'; tier: number; de: number; melhor: number; familia: string; nivel?: number }[];
  /** as linhas de `incertas` */
  duvida?: string[];
}
/** O que a pessoa quer na peça que está fazendo. `id` e `nivel`: os da tela de Craft; `ate`: o texto do melhor tier. */
export interface AlvoGuardado { id: string; nome: string; ate: string; nivel: number; tier: number }
export interface MetaCraft { alvos: AlvoGuardado[]; precisa: number; tipo: string }

// ---------- leitura do jogo ----------
export interface Duvida { lido: string; texto: string }
export interface OrigemItem { de: 'copiado' | 'foto'; duvidas: Duvida[] }
export interface SkillLida { nome: string; en: string; suporte: boolean; certeza: number; valores: Record<string, number>; suportes: string[]; encaixes?: EncaixeLido[] }
/** Um suporte reconhecido pelo desenho. `op`: os que têm esse desenho ou parecem com ele; `usa`: o escolhido, vazio enquanto a pessoa não diz; `img`: o recorte da foto, quando há dúvida. */
export interface EncaixeLido { op: string[]; certo: boolean; usa: string; img?: string; /** o desenho na foto, para a Forja guardar a resposta */ amostra?: string; /** mesmo número, mesmo desenho */ igual?: number; /** reconhecido porque a pessoa já disse qual era */ sabe?: boolean }

// ---------- o personagem, no modelo da própria Forja ----------
/** De onde veio cada dado do personagem. */
export type DeOnde = 'registro' | 'copiado' | 'foto' | 'mao';
/** Um ponto que o registro do jogo não conta inteiro: bônus de missão ou passiva com escolha. `e` é o texto; `op`, as opções. */
export interface PontoExtra { no: number; nome: string; e: string[]; p?: string[]; op?: { id: number; nome: string; e: string[]; p?: string[] }[] }
export interface Escolhida { no: number; op?: number }
export interface PecaJogo { raw: string; de: DeOnde; quando: number }
/** 0 vale com qualquer arma na mão; o 3 só existe para quem tem o terceiro conjunto de armas. */
export type Conjunto = 0 | 1 | 2 | 3;
/** Que pedaço da habilidade o Path of Building calcula: a pancada do totem ou o totem, a explosão ou o golpe. */
export interface ParteSkill { i: number; id: string; s: number; nome: string }
/**
 * `conjunto`: 0 é qualquer conjunto de armas. `dada`: vem de uma peça ou passiva, e aqui só entram os suportes dela.
 * `exato`: o nível é o da gema, já sem o que as peças somam; leitura de antes da 0.13.1 não tem, e pode estar com os bônus dentro.
 * `corr`: gema corrompida, que algumas peças e passivas melhoram. `dentro`: habilidades ligadas numa gema de ativação, como Cast on Shock. `parte` vazia: a primeira do Path of Building que causa dano.
 */
export interface HabilidadeJogo { en: string; nivel: number; qualidade: number; suportes: string[]; conjunto: Conjunto; de: DeOnde; dada?: boolean; corr?: boolean; exato?: boolean; /** o nível que o jogo mostra, quando ainda falta na build a peça que dá parte dele: cada conta tenta de novo */ total?: number; dentro?: { en: string; nivel: number; qualidade: number }[]; parte?: ParteSkill; parteDe?: 'mao' }
/** O personagem real de quem joga. Não depende do Path of Building: o código dele é feito a partir daqui (main/src/pob/build-nova.ts). */
export interface Personagem {
  nome: string; classe: string; asc: string; nivel: number;
  /** passivas marcadas, pelo número do ponto; `set1` e `set2` são as que só valem com um conjunto de armas */
  nos: number[]; set1: number[]; set2: number[]; set3?: number[]; nosDe: DeOnde;
  bonus: Escolhida[]; escolhas: Escolhida[];
  /** quantos pontos de atributo foram para cada um; `no` diz os que a pessoa marcou um a um */
  atributos: { str: number; dex: number; int: number; no?: Record<string, 'str' | 'dex' | 'int'> } | null;
  /** conjunto de armas na mão, para habilidade que vale nos dois; 1 de fábrica */
  arma?: 1 | 2 | 3;
  /** espaços que a pessoa disse que estão mesmo vazios */
  vazios?: string[];
  pecas: Record<string, PecaJogo>; skills: HabilidadeJogo[];
  /** até onde o registro do jogo já foi aplicado: a hora da última linha, e quantas linhas daquela hora */
  ate: string; n: number;
  /** a pessoa conferiu os bônus de missão */
  bonusOk: boolean;
}
/** O que falta a pessoa dizer, para as telas perguntarem. `pontos`: passivas comuns marcadas; `faltam`: o mínimo que o nível daria e não apareceu; `fora`: os que o registro mostra e que não ligam na árvore. */
/**
 * Quantos pontos de passiva cabem, pelas contas do Path of Building. `doConjunto`: os que podem mudar com a arma na mão, já dentro dos outros.
 * `virou`: os que a ascendência transformou em pontos de conjunto. `passam`: marcados a mais do que cabe com uma arma na mão, porque as de um conjunto não valem junto com as de outro.
 */
export interface SaldoPontos { nivel: number; missao: number; ascendencia: number; cabem: number; doConjunto: number; virou: number; conjuntos: 2 | 3; passam: number }
export interface ExtrasJogo { saldo: SaldoPontos; bonus: PontoExtra[]; escolhas: PontoExtra[]; atributos: { total: number; str: number; dex: number; int: number }; pontos: number; ascendencia: number; soltos: number; faltam: number; encaixes: { no: number; perto: string }[]; fora: number[] }
/** Uma parte do personagem que a Forja conhece inteira, em parte, ou que só a pessoa pode confirmar. `efeito`: o que isso muda na conta. */
export interface Falta { id: 'quem' | 'pecas' | 'skills' | 'passivas' | 'bonus' | 'atributos'; nome: string; estado: 'completo' | 'parcial' | 'pendente' | 'conferir'; diz: string; efeito: string }
/** Um personagem achado no registro do jogo. `perfil`: a build da Forja que já é dele. */
export interface AchadoLog { nome: string; classe: string; asc: string; nivel: number; desde: number; pontos: number; quando: number; perfil: string }
export interface GemaLista { en: string; pt: string; /** o nome em português, mesmo quando a pessoa prefere ver os nomes em inglês */ jogo: string; sup: boolean; cor: Atributo; marcas: string }
/** O que aconteceu com um texto colado: virou peça, virou habilidade, ou serve em mais de um lugar e falta escolher. */
export type Registrado = { tipo: 'peca'; slot: string; nome: string; antes: string } | { tipo: 'gema'; en: string; nome: string; suporte: boolean } | { tipo: 'escolhe'; nome: string; raw: string; lugares: { slot: string; atual: string; perto?: string }[] };
/** Um arquivo do Path of Building mais novo que a build aberta. `certa`: é o arquivo dela; senão é só um palpite, da mesma classe. */
export interface MudouPob { caminho: string; nome: string; quando: number; certa: boolean }

// ---------- perfis e ajustes ----------
export interface Mudanca { quando: number; texto: string }
export interface DpsTela { dps: number; fator: number; quando: number; /** o DPS da conta, quando ela ficou longe demais do jogo: falta ou sobra algo na build, e o fator fica em 1 */ longe?: number; /** entrou uma peça que a pessoa já vestia quando leu: o ajuste é medido de novo */ remede?: boolean; /** medido contra o número do painel, sem o Ambush */ painel?: true }
export interface Perfil {
  id: string; nome: string; origem: { tipo: 'ninja' | 'arquivo' | 'codigo' | 'jogo' | 'guia'; ref: string };
  /** só no personagem montado pela própria Forja */
  jogo?: Personagem;
  skill: string | null; cenario: Cenario; proprio: Record<string, number | boolean>; combate?: Combate; /** Marks da build: é outra habilidade, e nunca entra no dano das demais */ marks?: string[]; nivel: number | null; objetivo: Objetivo;
  /** o que ficou de fora quando a build veio de um guia */
  avisos?: string[];
  /** a última Rage identificada pela tela do jogo */
  rageLida?: { quando: number; rage: number; max: number };
  /** o DPS do painel do jogo, por habilidade */
  tela?: Record<string, DpsTela>;
  /** peças trocadas à mão, por cima da build: espaço -> texto da peça */
  pecas: Record<string, string>; mudancas: Mudanca[]; atualizado: number;
  /** o que a pessoa escolheu em Melhorar uma peça, nesta build */
  filtros?: FiltrosMelhora;
  /** pesos e opções de pesquisa da janela Mercado, em Melhorar equipamento */
  trader?: GuardaTrader;
}
/** `lugares`: por categoria de espaço ("Ring", "Weapon"...), porque o que se exige de uma luva não serve para um anel. */
/** O mínimo de cada resistência que uma troca não pode furar, em %; null: tanto faz. Fica em cada build. */
export interface MinimosResist { fire: number | null; cold: number | null; lightning: number | null; chaos: number | null }
export interface FiltrosMelhora { resist?: MinimosResist; teto: number; moeda: 'divine' | 'exalted' | 'chaos'; ganho: number; lugares: Record<string, FiltrosLugar>;
  /** as linhas da peça em uso que a nova também precisa ter, por espaço: os dois anéis podem manter coisas diferentes */
  mantem?: Record<string, string[]>;
  regras?: Regras }
/** Uma linha da peça em uso. `id` vazio: o site não tem filtro para ela. */
export interface LinhaMinha { id: string; pt: string }
/** `exigeMin`: a partir de que valor cada atributo exigido serve; sem ele, qualquer valor. */
export interface FiltrosLugar { ilvl: number; semCorrompido: boolean; exige: string[]; exigeMin?: Record<string, number>; fora: string[] }
/** Conjuntos salvos dentro da build no Path of Building: gemas, peças e árvore trocam separados. */
export interface Conjuntos { gemas: { nome: string; ativo: boolean }[]; pecas: { nome: string; ativo: boolean }[]; arvore: { nome: string; ativo: boolean }[] }
export type Cenario = 'build' | 'mapa' | 'raro' | 'boss' | 'pinaculo' | 'proprio';
export interface Regua { excelente: number; significativo: number; upgrade: number; marginal: number; res_min: number }
export type Acao = 'build' | 'arvore' | 'preco' | 'comparar' | 'vestir' | 'melhorar' | 'gemas' | 'equipamento' | 'estatisticas' | 'ler' | 'painel' | 'hideout' | 'mapa' | 'templo' | 'agora' | 'craft' | 'atlas';
export interface AjustesArvore { x: number; y: number; escala: number; opacidade: number; acompanha: boolean; oculta?: FiltroArvore[] }
/** O quadro do que fazer agora. `x` e `y`: parte da tela do jogo, de 0 a 1; `mini`: só a linha de cima */
export interface AjustesAgora { abre: boolean; mini: boolean; x: number; y: number }
/** O que a pessoa pode ligar e desligar na árvore por cima do jogo */
export type FiltroArvore = 'falta' | 'igual' | 'sobra' | 'futura' | 'outra' | 'especial'
/** Tudo em porcentagem, de 0 a 100, menos o que liga e desliga. */
export interface Aparencia {
  /** quanto a janela principal deixa ver atrás dela; 0 é sólida */
  janela: number;
  /** quanto o painel no jogo deixa ver atrás dele */
  painel: number;
  /** o Windows desfoca o que está atrás. Sem isto, ou onde ele não sabe fazer, a transparência é simples */
  vidro: boolean;
  /** força dos gradientes e reflexos */
  efeitos: number;
  sombras: boolean;
}
export interface Ajustes {
  painel: boolean; teclas: Record<Acao, string>;
  /** modificadores de Waystone que a pessoa nunca faz */
  nunca: string[];
  /** o que ela quer na peça que está fazendo */
  meta: MetaCraft | null;
  /** o jogo não recebe a tecla que é atalho da Forja */
  segura: boolean;
  /** a tecla também aperta Ctrl+C no jogo; desligado, vale o que já foi copiado ou uma foto */
  copia: boolean;
  /** Ctrl+C da pessoa em cima de um item, com o jogo na frente, já abre a comparação */
  aoCopiar: boolean;
  registro: boolean; registroArquivo: string;
  /** pasta de builds do Path of Building; vazio: a que ele usa de fábrica */
  pastaPob: string;
  idioma: string; liga: string; ociosoMin: number;
  /** idioma de nomes e atributos de itens e habilidades; a interface é sempre em português */
  itensEm: 'en' | 'pt';
  aparencia: Aparencia; preso: boolean; lugar: { x: number; y: number; l: number; a: number }; modoPainel: 'completo' | 'compacto';
  /** o farm escolhido; `id` vazio: nenhum */
  farm: { id: string; nivel: NivelFarm };
  /** o que a pessoa quer de cada árvore do Atlas: a árvore e o foco. Sem a árvore: a ordem da Forja, ou a do farm */
  quer: Record<string, string>;
  arvore: AjustesArvore; agora: AjustesAgora; regua: Regua; animar: boolean; zoom: number; menuCurto: boolean; atualiza: boolean;
  /** procurar versão nova da Forja ao abrir */
  versaoNova: boolean;
  /** simples: o essencial, com filtros automáticos. avancado: todos os filtros, pesos, mínimos e contas por atributo */
  modo: 'simples' | 'avancado';
  /** buscar na internet as imagens dos itens, conforme aparecem */
  imagens: boolean;
  /** onde a busca do mercado oficial abre */
  mercadoEm: 'janela' | 'navegador';
  /** o clique em Pesquisar, no preço de um item, já traz a primeira parte da lista */
  trazSo: boolean;
  /** quanto a pesquisa de preço aceita abaixo do valor do item, em % */
  folga: number;
  /** a moeda em que os preços aparecem convertidos */
  moedaRef: MoedaRef;
  /** o X da janela: guarda a Forja perto do relógio, com as teclas valendo, ou encerra */
  aoFechar: 'bandeja' | 'sair';
}
export interface Registro {
  id: string; quando: number; perfil: string; nome: string; base: string; rar: string; slot: string; skill: string; antes: number; depois: number;
  pct: number; vidaPct: number; selo: Selo; seloNome: string; objetivo?: string; pontos?: number; preco: [number, string] | null; favorito: boolean; raw: string;
}
/** `pedida`: a liga escolhida em Ajustes quando esta lista veio; difere de `liga` se aquela acabou */
export interface Mercado { liga: string; pedida?: string; ligas: string[]; quando: number; /** veio das trocas do jogo publicadas pela GGG; sem isto, do poe.ninja */ oficial?: boolean; /** quando a Forja consultou */ consulta?: number; porDivine: Record<string, number>; nomes: Record<string, string> }

// ---------- o que as telas recebem ----------
export interface Estado {
  versao: string; motorVersao: { pob: string; arvore: string } | null;
  perfis: { id: string; nome: string; detalhe: string }[]; perfil: Perfil | null; conjuntos: Conjuntos | null; minha: Fase | null; resumo: Resumo | null;
  calculando: string; erro: string; /** o que a pessoa muda não está entrando no disco */ semGravar: boolean;
  referencias: { id: string; nome: string; classe: string; ascendencia: string; tipo: Referencia['origem']['tipo']; fases: number }[];
  referencia: Referencia | null; fase: number; resumoFase: Resumo | null; calculandoFase: boolean; faseSugerida: number | null;
  ajustes: Ajustes; /** pesquisas que a pessoa quer repetir */ vigias: Vigia[]; teclasRuins: Acao[]; mercado: Mercado | null; mercadoErro: string;
  /** este Windows desfoca o que está atrás da janela */
  vidro: boolean;
  jogo: { aberto: boolean; estorvo: string }; registro: { ok: boolean; texto: string; nivel: number | null; personagem: string };
  arvoreVersao: string;
  /** a janela do mercado está com a conta conectada */
  contaMercado: boolean;
  /** há uma versão mais nova da build no Path of Building */
  mudouPob: MudouPob | null;
  /** só no personagem montado na Forja: o que está completo e o que falta */
  falta: Falta[] | null;
}
export type AbaPainel = 'geral' | 'gemas' | 'pecas' | 'passivas' | 'numeros' | 'fases' | 'notas' | 'diferencas' | 'mapa' | 'templo';
/** Um item que a pessoa copiou no jogo desde que a Forja abriu. `pontos` vazio: não há o que comparar. */
export interface ItemCopiado { id: number; texto: string; quando: number; nome: string; rar: string; lugar: string; titulo: string; tom: 'ganho' | 'perda' | 'alerta' | ''; pontos: number | null }
export type Cena =
  | { tipo: 'build'; aba: AbaPainel }
  | { tipo: 'espera'; titulo: string; texto: string }
  | { tipo: 'aviso'; titulo: string; texto: string; tom: 'alerta' | 'ganho' | 'perda' | '' }
  | { tipo: 'comparar'; comp: Comparacao; origem: OrigemItem; ms: number }
  | { tipo: 'preco'; preco: Preco; origem: OrigemItem }
  | { tipo: 'waystone'; aviso: AvisoMapa; origem: OrigemItem }
  | { tipo: 'craft'; aviso: AvisoCraft; origem: OrigemItem }
  | { tipo: 'mercado'; precos: PrecosTela }
  /** os prêmios do painel Runeshape Combinations, do que vale mais para o que vale menos */
  | { tipo: 'runas'; itens: Premio[]; erro: string }
  /** `slot` vazio: a peça cabe em mais de um lugar e falta escolher */
  | { tipo: 'vestir'; raw: string; item: Peca; slot: string; antes: string; lugares: { slot: string; atual: string }[]; origem: OrigemItem }
  /** peça ou habilidade do personagem montado aqui; com `lugares`, falta dizer onde ela está */
  | { tipo: 'registrou'; titulo: string; texto: string; raw: string; lugares: { slot: string; atual: string }[] }
  | { tipo: 'melhorar'; slot: string; atual: Peca | null; analise: AnaliseSlot }
  | { tipo: 'skills'; skills: SkillLida[]; rage: LeituraRage | null }
  | { tipo: 'ficha'; ficha: Record<string, number> };
export interface MediaBase { base: string; corrompido: boolean; divine: number; anuncios: number | null; semana: number | null }
/** Preço médio no poe.ninja; `exata` diz se a base é a mesma do item */
export interface Media extends MediaBase { exata: boolean; outras: MediaBase[] }
export interface PrecosTela { vistos: { valor: number; moeda: string; divine: number }[]; mediana: number; media: number }
export interface PropBusca { id: string; pt: string; en: string; valor: number; marca: boolean }
/** De onde a linha veio. Vazio: atributo comum, ou lido da foto, que não diz. */
export type Origem = '' | 'rune' | 'implicit' | 'enchant' | 'fractured' | 'desecrated' | 'crafted';
/** `ids`: como o site conhece este atributo; o primeiro é o tipo do próprio item, os outros são os tipos em que ele também aparece */
export interface LinhaBusca { id: string; t: string; pt: string; valor: number | null; origem: Origem; ids: string[]; faixa?: Faixa; marca: boolean; varia?: number[][];
  /** já está somada num total da peça: pedir as duas coisas seria contar duas vezes */
  somada?: string;
  /** o site guarda "30% reduced" como -30: aqui o melhor é o menor */
  inverte?: boolean }
export type IdNumero = 'ilvl' | 'quality' | 'rune_sockets' | 'gem_level' | 'gem_sockets' | 'map_tier' | 'area_level';
/** Número que não é atributo: nível do item, tier da waystone. `exato`: tier 15 procura só tier 15. */
export interface NumeroBusca { id: IdNumero; pt: string; valor: number; marca: boolean; exato?: boolean }
export type SimNao = '' | 'sim' | 'nao';
export interface FiltroBusca {
  props: { id: string; min: number | null; max: number | null }[]; linhas: { ids: string[]; min: number | null; max: number | null }[];
  categoria: string | null; base: string; raridade: 'any' | 'unique' | 'nonunique' | 'rare' | 'magic' | 'normal'; nome: string; numeros: { id: IdNumero; min: number | null; max: number | null }[]; identificado: SimNao;
  corrupted: SimNao; mirrored: SimNao; sanctified: SimNao; venda: 'securable' | 'available' | 'online' | 'any'; moeda: string; desde: string;
}
export interface Preco {
  media: Media | null; mediaErro: string;
  item: Peca | null; nome: string; pedido: [number, string, string] | null; pedidoDivine: number | null;
  /** cotação direta, quando é uma moeda */
  moeda: { nome: string; divine: number } | null;
  /** números da peça inteira que o site também filtra: dano por segundo, armadura, soma das resistências */
  props: PropBusca[]; linhas: LinhaBusca[]; raw: string;
  numeros: NumeroBusca[];
  /** nome da categoria, e se o preço deste tipo de item se procura pela base */
  classe: string; porBase: boolean; baseDeCraft: boolean; identificado: boolean; espelhado: boolean; santificado: boolean;
  /** o Path of Building conhece a peça: dá para comparar com a build e ver o crafting */
  naBuild: boolean;
  /** o que a peça tem e o site não procura, só para mostrar */
  semFiltro: string[];
}
export interface ArquivoPob { caminho: string; nome: string; quando: number; classe?: string; asc?: string; nivel?: number }
export interface VistaArvore { painel: boolean; altura: number; largura: number }

/** Um único que melhora a build, já calculado, com o preço médio dele. */
export interface Compra { c: Comparacao; media: Media }
export interface Compras { itens: Compra[]; /** dariam ganho, e sozinhos quebram algo que outra troca pode repor */ presas: Compra[]; testados: number; quebram: number; resist: number; semPreco: number }
/** Uma rara montada e calculada inteira: com estes atributos ela já muda a build deste tanto. */
export interface Alvo { c: Comparacao; linhas: { t: string; pt: string; tipo: 'Prefix' | 'Suffix' }[]; ganho: number;
  /** quanto de cada resistência a peça nova precisa ter para a build não cair abaixo do mínimo */
  resist: FaltaResist[] }
/** O que pesa mais agora, e por quê. `objetivo`: os pesos usados na conta */
export interface Momento { id: 'escolhido' | 'equilibrio' | 'defesa' | 'dano' | 'raridade'; nome: string; objetivo: Objetivo; motivos: string[] }
/** Uma rara do mesmo esforço testada neste espaço. `perde`: o que pesa agora e cai com a troca; `quebra`: por que ela não serve */
export interface PecaOrdem { slot: string; lugar: string; nome: string; ganho: number; medidas: Medidas; linhas: string[]; perde: string[]; quebra: string; vale: boolean }
/** A melhor runa para um encaixe. `sai`: a que está nele, vazio quando não há nenhuma; `divine`: o preço de uma, nulo sem preço na liga */
export interface RunaOrdem { slot: string; lugar: string; nome: string; pt: string; sai: string; saiPt: string; ganho: number; medidas: Medidas; divine: number | null }
export interface OrdemTroca { momento: Momento; pecas: PecaOrdem[]; runas: RunaOrdem[] }
export interface FaltaResist { id: keyof MinimosResist; nome: string; min: number }

/** Um item achado num texto copiado. `texto` vem sem o preço; `nao`: linhas que não batem com o texto do jogo. */
export interface ItemLido { texto: string; nome: string; base: string | null; rar: string; ilvl: number; preco: [number, string, string] | null; nao: string[]; corrompido?: boolean;
  /** só dos anúncios do site: há quantos minutos, se é compra imediata e quem vende, embaralhado; o que a página não disse fica nulo ou vazio */
  idade?: number | null; imediata?: boolean | null; quem?: string }
/** Uma peça à venda, calculada na build. `velho`: a build mudou depois da conta. */
export interface Candidato { id: string; slot: string; c: Comparacao; velho: boolean }
export interface EstadoBusca { etapa: '' | 'lendo' | 'calculando' | 'pronto' | 'parada'; achados: number; feitos: number; repetidos: number; velhos: number; fora: { nome: string; porque: string }[]; itens: Candidato[];
  /** os últimos anúncios trazidos não estavam na ordem dos pontos: os melhores podem ter ficado de fora */
  semOrdem: boolean;
  /** só nos avisos: a peça que acabou de ser calculada */
  novo?: Candidato }
/** O que a barra da janela do mercado mostra. Do site, só o endereço: nada da página passa por aqui. */
export interface BarraMercado { site: string; lista: boolean; /** a pesquisa aberta soma pontos, então dá para pôr as melhores no topo */ pontos: boolean; entrar: boolean; carregando: boolean; volta: boolean; trazendo: boolean; texto: string; tom: '' | 'ganho' | 'perda' }
/** Anúncios parecidos que a pessoa copiou do site, só para ver o preço. */
export type MoedaRef = 'auto' | 'divine' | 'exalted' | 'chaos';
/** Um anúncio com preço, como veio da página do site. `desde`: quando foi anunciado. `quem`: só para saber se dois são da mesma pessoa. */
export interface Anuncio { id: string; nome: string; base: string; rar: string; ilvl: number; corrompido: boolean; preco: [number, string, string]; divine: number | null; desde: number | null; imediata: boolean | null; quem: string; raw: string; /** as linhas da peça, no idioma em que a pessoa vê os itens */ pt: string[] }
export interface Cotacao { liga: string; quando: number; porDivine: Record<string, number> }
/** Os anúncios de uma pesquisa. `total`: quantos o site disse que achou; nulo quando a página não diz. `entraram`: novos nesta vez. */
export interface PrecosCopiados { link: string; liga: string; quando: number; total: number | null; itens: Anuncio[]; semPreco: number; entraram: number }
export interface FiltroAnuncios { moeda: string; compra: '' | 'ja' | 'fala'; /** minutos */ desde: number; de: number | null; ate: number | null; ordem: 'preco' | 'caro' | 'novo' | 'ilvl' }
/** Uma pesquisa que a pessoa quer repetir. `vistos`: marcas dos anúncios que ela já trouxe. */
export interface Vigia { id: string; nome: string; link: string; liga: string; limite: [number, string] | null; criada: number; vistos: string[]; ultima: { quando: number; menor: number | null; valor: number | null; quantos: number; novos: number } | null }

/** `publicada`: o projeto já tem um endereço no GitHub de onde se atualizar. */
export interface EstadoVersao { tipo: 'portatil' | 'instalada' | 'dev'; atual: string; publicada: boolean; etapa: '' | 'procurando' | 'emdia' | 'tem' | 'baixando' | 'instalando' | 'erro'; nova: string; notas: string; link: string; progresso: number; texto: string; quando: number }

// ---------- craft ----------
/** `base`: do zero, numa base do jogo, sem peça nem build */
export interface PedidoCraft { slot: string; raw?: string; base?: string; alvo?: string; nivel?: number; passo?: number; sai: string[]; nova: boolean }
/** `estado`: 0 fica, 1 pode sair, 2 travado */
export interface ModCraft { id: string; lado: string; texto: string; tier: string; marca: string; estado: 0 | 1 | 2 }
export interface AlvoCraft { id: string; nome: string; ate: string; lado: string; so: string; rende: string; tem: boolean }
export interface CaminhoCraft { nome: string; variante: string; nova: boolean; chance: string; garantido: boolean; fonte: string; custo: string; confianca: string; falta: string; passos: { texto: string; custo: string }[]; riscos: string[]; notas: string[]; outras: string[] }
/** Uma forma de chegar ao atributo numa situação da peça. `vezes`: tentativas em média; `medio`: custo até acertar, com a limpeza dos erros. */
export interface FormaCraft { qual: string; passos: string[]; chance: string; garantido: boolean; vezes: number; custo: string; medio: string; ilvl: string; confianca: string; aviso: string }
/** `l`: a de maior chance e a mais barata; `todas`: a lista inteira, quando há mais; `travas`: o que dá para deixar Fractured antes de apostar com Chaos */
export interface SituacaoCraft { nome: string; texto: string; l: FormaCraft[]; todas: { passos: string; chance: string; vezes: number; custo: string; medio: string; ilvl: string }[]; travas: { nome: string; texto: string; lado: string; custo: string }[] }
/** `nome`: uma base que representa as `n` do mesmo tipo em que caem os mesmos modificadores */
export interface BaseCraft { tipo: string; sub: string; nome: string; unico: boolean; n: number }
export interface OficinaCraft {
  nome: string; rar: string; base: string; ilvl: string; nova: boolean; prefixos: string; sufixos: string; aviso: string; nivel: number | null; tipo: string; mods: ModCraft[];
  grupos: { nome: string; l: AlvoCraft[] }[]; alvo: { id: string; nome: string; tier: number; texto: string; de: number; recado: string } | null; caminhos: CaminhoCraft[]; pesos: string; situacoes: SituacaoCraft[];
  truques: { nome: string; texto: string; confianca: string; serve: boolean }[]; mortos: { nome: string; texto: string }[];
}
// ---------- mapas ----------
/** Um mapa aberto pela pessoa. `t` e `desde`: segundos; `desde` nulo: o tempo não corre (fora dele, ou AFK). `vale`: entra nas médias. */
export interface MapaFeito { id: string; nome: string; /** o nome no jogo em português; vazio nos outros idiomas */ pt: string; /** o nível da área, que é o que o registro mostra. O tier não vem: ver `tierMaximo` em agora.ts */ nivel: number; t: number; tempo: number; vezes: number; mortes: number; /** a parada da Rota que este mapa é; vazio nos outros */ parada: string; dentro: boolean; desde: number | null; morreu: boolean; vale: boolean }
/** `t`: 0 comum, 1 notável, 2 chave; `g`: posição na folha de ícones */
export interface NoAtlas { i: number; x: number; y: number; t: 0 | 1 | 2; g: number; grupo: string; inicio: boolean; nome: string; e: string[]; op: string[] }
/** `fios`: [de, para] em linha reta, ou [de, para, cx, cy] em arco */
export interface ArvoreAtlas { nos: NoAtlas[]; fios: number[][] }
export interface RumoAtlas { lado: 1 | 2; /** a árvore de liga; vazio na principal */ liga: string; no: number; nome: string; /** o nome no jogo em português; vazio nos outros idiomas */ pt: string; /** já dá para pegar: nada no caminho espera uma parada da Rota */ aberto: boolean; /** o primeiro ponto do caminho, o que se clica agora: o nome e a posição na lista */ clica: string; agora: number; opcao: string; porque: string; requisito: string; nos: number[]; /** faz parte do que a pessoa quer desta árvore, ou é caminho até lá */ quer: boolean }
export interface ParadaRota { id: string; nome: string; /** o nome no jogo em português; vazio nos outros idiomas */ pt: string; /** o registro não mostra: só a pessoa marca */ mao: boolean; tier: number; texto: string; feita: boolean; como: string; antes: string[] }
export type WombGenesis = 'Currency' | 'Ring' | 'Amulet' | 'Belt';
/** Ponto da Genesis Tree. `t`: 0 comum, 1 notável, 2 womb; `g`: um ponto com o mesmo desenho, para buscar cada imagem uma vez */
export interface NoGenesis { i: number; x: number; y: number; t: 0 | 1 | 2; womb: WombGenesis | 'Breachstone'; nome: string; e: string[]; op: string[]; g: number }
export interface FocoGenesis { id: string; womb: WombGenesis; nome: string; diz: string; nivel: string; passos: { no: number; porque: string }[] }
/** `fios`: posição dos dois pontos na lista; nas curvas, também o caminho em SVG */
export interface ArvoreGenesis { nos: NoGenesis[]; fios: [number, number, string?][]; focos: FocoGenesis[]; max: Record<WombGenesis, number>; patch: string; data: string }
/** `womb` nulo: vale para as quatro. `marcou`: quem marcou como feita */
export interface FonteGenesis { id: string; nome: string; onde: string; como: string; ganha: number; womb: WombGenesis | null; feita: boolean; marcou: string }
export interface EstadoGenesis { foco: string; pegos: number[]; pontos: Record<WombGenesis, { usados: number; ganhos: number }>; fontes: FonteGenesis[] }
/** Uma sala do Vaal Temple. `nomes`: por nível; `abre`: com quais ela se liga; `da`: o que rende, por nível */
export interface SalaTemplo {
  id: string; curto: string; nomes: string[]; abre: string[]; da: Record<string, number[]>;
  /** `cada`: um nível por tipo de vizinha; `conta`: um por vizinha, da segunda em diante; `soma`: um por vizinha; `copia`: o nível da vizinha; `energia`: até quantos Generators contam; `jogo`: só o jogo sabe */
  sobe: { cada?: string[]; conta?: string[]; soma?: string; copia?: string; energia?: number; jogo?: string };
  reforca?: { salas: string[]; v: number[] }; alcance?: number[]; vira?: { de: string; com: string }; max?: number;
}
/** `pesos`: quanto cada efeito vale; `atziri`: quanto vale andar até o Architect e a Atziri */
export interface ObjetivoTemplo { id: string; nome: string; diz: string; pesos: Record<string, number>; atziri: number }
export interface DadosTemplo { patch: string; data: string; lado: number; entrada: string; atziri: string; cartas: number; repetida: number[]; efeitos: Record<string, string>; objetivos: ObjetivoTemplo[]; salas: SalaTemplo[] }
/** `n`: o nível que a pessoa viu no jogo, quando é maior que o da conta; `p`: num Path, os lados em que ele tem saída (1 em cima à direita, 2 embaixo à direita, 4 embaixo à esquerda, 8 em cima à esquerda) */
export interface CasaTemplo { s: string; n?: number; p?: number }
/** `casas`: por nome, como E9; `nao`: colocações que o jogo recusou, como `armoury@E8`; `nivel4`: tem a passiva Transcendent Progress. Carta Path com formato conhecido vai com os lados: `path6` */
export interface EstadoTemplo { casas: Record<string, CasaTemplo>; cartas: string[]; objetivo: string; nivel4: boolean; nao: string[] }
/** O que saiu de um print do console. `duvidas`: o que não deu para reconhecer, em palavras */
export interface LeituraTemplo { salas: number; cartas: number; duvidas: string[] }
/** Onde desenhar por cima do console. Medidas em pixels da área do jogo; `k`: 1 numa tela de 1080 de altura. `id`: a carta, como `garrison` ou `path6`; `carta`: a altura dela na coluna; `mexeu`: já houve clique no tabuleiro, e as cartas podem ter mudado de lugar na coluna */
export interface MarcasTemplo { l: number; a: number; k: number; mexeu?: boolean; passos: { n: number; id: string; nome: string; casa: string; x: number; y: number; carta: number; porque: string }[]; sobram: { nome: string; carta: number }[]; duvidas: string[]; objetivo: string }
/** O que a Forja sabe de cada mecânica: vem de dados/mapas/farm.json, ou de uma revisão mais nova baixada do repositório */
export interface RegrasFarm { patch: string; data: string; raridade: number; rende: Record<string, string>; comeco: string; ligas: Record<string, { solto: 'faz' | 'caminho' | 'passa'; porque: string }>; outros: { nome: string; porque: string } }
/** Um atributo de Tablet como a loja procura. `min` e `max` são os limites pedidos */
export interface ModTablet { id: string; t: string; min?: number; max?: number }
/** `nome`: só nos Unique; `ou`: pelo menos `min` destes; `teto`: o máximo que a fonte manda pagar */
export interface TabletFarm { qt: number; base: string; porque: string; nome?: string; mods?: ModTablet[]; ou?: { min: number; mods: ModTablet[] }; teto?: { v: number; moeda: 'divine' | 'exalted' | 'chaos' } }
export type NivelFarm = 'barato' | 'eficiente' | 'melhor';
/** `rende`: o que foi medido, com quantos mapas, ou que não há medição */
export interface VersaoFarm { id: NivelFarm; nome: string; custo: string; rende: string; tablets: TabletFarm[]; waystone: string; onde: string; porque: string; fontes: string[] }
/** `quando`: a condição em que esta opção vale, se a mesma passiva aparece mais de uma vez */
export interface EscolhaAtlas { nome: string; porque: string; opcao?: string; quando?: string }
/** Uma linha com título: `t` é o assunto, `d` o que fazer */
export interface NotaFarm { t: string; d: string }
/** `liga`: a árvore do Atlas que ele usa; vazia nos que não têm. `antes`, `emGrupo` e `vende` faltam nos guias baixados antes da 0.24.0 */
export interface GuiaFarm { id: string; nome: string; liga: string; alvo: string; resumo: string; precisa: string; mestre: { nome: string; passivas: string[]; porque: string }; atlas: EscolhaAtlas[]; ligaAtlas: EscolhaAtlas[]; niveis: VersaoFarm[]; semNivel?: string; /** a decisão que mais vale dentro do mapa, numa linha */ noMapa: string; passos: string[]; evite: string[]; discordam: string[]; /** em poucas linhas, para as versões que não têm `emGrupo` */ grupo: string; antes?: NotaFarm[]; emGrupo?: NotaFarm[]; vende?: string[]; fontes: string[] }
/** Os farms que dá para escolher: dados/mapas/farms.json, ou uma revisão mais nova baixada do repositório */
/** `grupo`: o que muda em grupo, seja qual for o farm */
export interface GuiasFarm { patch: string; data: string; grupo?: NotaFarm[]; fontes: Record<string, { nome: string; sobre: string; url: string }>; farms: GuiaFarm[] }
/** O que dá para querer de uma árvore do Atlas. `primeiro`: os pontos que vêm antes; `opcoes`: a escolha de cada ponto, como o jogo escreve */
export interface FocoAtlas { id: string; nome: string; diz: string; primeiro: string[]; opcoes: Record<string, string>; /** por que cada ponto serve a este foco */ motivos?: Record<string, string>; cuidado?: string; /** o ganho que alguém mediu e publicou */ medido?: string; /** o maior ganho medido desta árvore */ maior?: boolean }
export interface EstadoMapas {
  /** as opções de cada árvore, de dados/mapas/atlas-focos.json, e a que a pessoa escolheu */
  focos: Record<string, FocoAtlas[]>; quer: Record<string, FocoAtlas>;
  farm: RegrasFarm;
  /** o farm que a pessoa escolheu, com a versão; nulo: a Forja segue pelos pontos do Atlas */
  escolha: { guia: GuiaFarm; versao: VersaoFarm } | null;
  ligado: boolean; texto: string; abriu: number; lista: MapaFeito[];
  atlas: { data: string; patch: string; pegos: number[]; soltos: number[]; /** os que a pessoa marcou, por não estarem no registro */ meus: number[]; rumo: RumoAtlas[]; dicas: Record<number, string>; grupos: Record<string, { tem: number; de: number }>;
    principal: { tem: number; de: number }; liga: { nome: string; tem: number; de: number }; mestre: { nome: string; texto: string } | null; /** as passivas da árvore principal que a pessoa tem, pelo nome em inglês */ notaveis: string[]; /** o começo da ordem de cada liga: com ele o farm já rende */ nucleo: Record<string, { falta: number; nomes: string[] }> };
  genesis: EstadoGenesis;
  /** itens que a pessoa marcou como feitos em O que fazer agora */
  marcados: string[];
  rota: { patch: string; total: number; gastos: number; proxima: string; paradas: ParadaRota[]; prioridades: string[]; avisos: string[]; ligas: { nome: string; tem: number; de: number; texto: string }[] };
}

/** Um item trocado em pilha. `volume`: quanto girou, em Divine Orb; `semana`: mudança em 7 dias, em %; `oficial`: veio da troca da GGG, e não com o programa. */
export interface PrecoMoeda { nome: string; grupo: string; divine: number; volume: number; semana: number | null; quando: number; oficial: boolean; /** quantas horas de trocas entraram na conta */ horas?: number }
/** `exalted` e `chaos`: quantos valem 1 Divine Orb. Sem preço da liga, `itens` vem vazio. */
/** Um único com o preço médio dele. `mods`: os modificadores que mudam de uma cópia para outra e o site sabe procurar; `valor`: o número varia. */
export interface PrecoUnico { id: string; grupo: string; nome: string; base: string; corrompido: boolean; divine: number; anuncios: number | null; semana: number | null; mods: { t: string; pt: string; ids: string[]; valor: boolean }[] }
/** `exalted`: quantos valem um Divine Orb; zero sem cotação. `faltam`: os grupos que o poe.ninja não entregou */
export interface PrecosUnicos { liga: string; quando: number; exalted: number; faltam: string[]; itens: PrecoUnico[] }
export interface EstadoMoedas { liga: string; /** até que hora vão as trocas */ quando: number; /** quando a Forja perguntou pela última vez; zero se ainda não */ consulta: number; /** por que a última consulta falhou */ erro: string; exalted: number; chaos: number; itens: PrecoMoeda[]; favoritas: string[] }

/** Por que uma cópia de segurança foi feita. Só `pedida` foi a pessoa quem mandou. */
export type MotivoCopia = 'dia' | 'versao' | 'pedida' | 'mudanca' | 'antes-da-mudanca' | 'antes-de-restaurar' | 'antes-de-importar';
export interface CopiaSalva { arquivo: string; quando: number; motivo: MotivoCopia; tamanho: number }
/** `junto`: os dados estão ao lado do programa, e não na pasta do Windows; `aviso`: a mudança para a pasta do Windows não deu certo, e por quê */
export interface InfoDados { pasta: string; junto: boolean; aviso: string; copias: CopiaSalva[] }

/** O andamento dos guias do personagem aberto. `outras`: estratégias começadas e não encerradas; `fixa`: o passo de agora aparece no quadro do jogo */
export interface EstadoFarming { personagem: string; nome: string; liga: string; jornada: Jornada | null; outras: Jornada[]; sessoes: Sessao[]; pref: PrefFarm; vistas: string[]; fixa: boolean; /** o objetivo na Navegação do Atlas */ nav: PerfilNav; vistaNav: VistaNav }
export interface AcaoFarming { pref?: PrefFarm; /** dica dispensada */ vista?: string; fixa?: boolean }
export interface PedidoSessao { o: 'abre' | 'fecha' | 'apaga' | 'muda' | 'poe' | 'tira'; id?: string; farm?: string; mapas?: number; minutos?: number; lado?: 'gastos' | 'ganhos'; item?: ItemRenda; i?: number }
/** Uma leitura do Atlas. A imagem fica só na memória, por pouco tempo; `junto`: esta leitura encaixada nas anteriores, e `lugar`, onde ela ficou; `solta`: havia leituras antes, e esta não encaixou em nenhuma; `pedido` e `corr` usam os números do mapa junto, e `corr` é o que a pessoa corrigiu, só na cópia da Forja */
export interface LeituraAtlas { id: number; quando: number; foto: FotoAtlas; junto: Junto; lugar: Lugar; solta: boolean; imagem: boolean; pedido: Pedido; corr: Record<number, Correcao>; vista: VistaAtlas }

/** Pedidos que as telas fazem ao programa. Cada um é validado em shared/validadores.ts. */
export interface Api {
  estado: { a: null; r: Estado };
  /** `fases`: o link é de um guia com mais de uma, e falta a pessoa escolher (build.fase) */
  'build.importa': { a: { texto: string }; r: { nome: string; fases?: { i: number; titulo: string; nivel: number | null }[] } };
  'build.fase': { a: { i: number }; r: { nome: string } };
  'build.arquivos': { a: null; r: ArquivoPob[] };
  'build.arquivo': { a: { caminho: string }; r: { nome: string } };
  'build.escolhe': { a: { id: string }; r: null };
  'build.apaga': { a: { id: string }; r: null };
  'build.renomeia': { a: { id: string; nome: string }; r: null };
  'build.atualiza': { a: null; r: { texto: string } };
  'build.desfaz': { a: null; r: { texto: string } };
  'build.ajusta': { a: { skill?: string | null; cenario?: Cenario; proprio?: Record<string, number | boolean>; combate?: Combate; nivel?: number | null; objetivo?: Objetivo }; r: null };
  /** o que o painel de habilidades do jogo mostra, digitado pela pessoa. `dps` vazio volta à conta da Forja */
  'build.tela': { a: { en: string; nivel?: number; qualidade?: number; dps?: number | null }; r: { texto: string } };
  /** o dano da habilidade contra cada inimigo, partindo do DPS do jogo */
  'build.extras': { a: null; r: ExtrasDano };
  'build.conjunto': { a: { tipo: keyof Conjuntos; i: number }; r: null };
  'build.veste': { a: { slot: string; raw: string }; r: null };
  'build.larga': { a: { slot: string }; r: null };
  'build.codigo': { a: null; r: string };
  /** passa a acompanhar um arquivo do Path of Building, ou para de perguntar por ele */
  'build.liga': { a: { caminho: string }; r: { texto: string } };
  'build.naoLiga': { a: { caminho: string }; r: null };
  /** os personagens que o registro do jogo mostra */
  'jogo.acha': { a: null; r: { arquivo: string; lista: AchadoLog[] } };
  /** o registro do jogo está neste PC? Só confere se o arquivo existe, sem abrir */
  'jogo.cria': { a: { nome: string }; r: { nome: string } };
  'jogo.criaMao': { a: { nome: string; classe: string; asc: string; nivel: number }; r: { nome: string } };
  'jogo.extras': { a: null; r: ExtrasJogo };
  'jogo.muda': { a: { nivel?: number; asc?: string; bonus?: Escolhida[]; escolhas?: Escolhida[]; atributos?: { str: number; dex: number; int: number }; arma?: 1 | 2 | 3; vazios?: string[]; bonusOk?: boolean }; r: null };
  /** tira do personagem os pontos do registro que não ligam na árvore */
  'jogo.esquece': { a: null; r: null };
  'jogo.registra': { a: { texto: string; slot?: string }; r: Registrado };
  'jogo.skills': { a: { skills: HabilidadeJogo[] }; r: null };
  /** marca ou desmarca uma passiva, com o caminho até ela; `conjunto` diz para qual conjunto de armas */
  'jogo.ponto': { a: { no: number; conjunto: Conjunto }; r: { texto: string } };
  /** os suportes que o Path of Building aceita nesta habilidade */
  'jogo.suportes': { a: { en: string }; r: string[] };
  /** os pedaços que dá para calcular, com o dano de cada um */
  'jogo.partes': { a: { en: string }; r: (ParteSkill & { dps: number })[] };
  'gemas.lista': { a: null; r: GemaLista[] };
  'ref.importa': { a: { texto: string }; r: { nome: string } };
  'ref.escolhe': { a: { id: string }; r: null };
  'ref.fase': { a: { i: number }; r: null };
  'ref.apaga': { a: { id: string }; r: null };
  'ref.calcula': { a: null; r: null };
  'ref.usa': { a: null; r: { nome: string } };
  'item.compara': { a: { texto?: string; raw?: string; slots?: string[] }; r: Comparacao };
  'item.atual': { a: { slot: string }; r: { raw: string | null; info: Peca | null } };
  'item.linhas': { a: { slot: string; raw: string }; r: Efeito[] };
  'item.copiado': { a: null; r: string };
  'item.copiados': { a: null; r: ItemCopiado[] };
  'item.limpaCopiados': { a: null; r: null };
  /** `runas` nulo: as que estão na peça. `slot` vazio: a primeira peça que aceita runa */
  'runas.ve': { a: { slot: string; runas: string[] | null }; r: Runas };
  /** quanto cada runa rende no encaixe `i`, a partir de 0, contra ele vazio */
  'runas.mede': { a: { slot: string; runas: string[]; i: number }; r: { nome: string; v: Medidas }[] };
  /** `suportes` nulo: os de agora. `de` vazio: a própria habilidade quando ela causa dano, senão a principal */
  'suportes.ve': { a: { alvo: string; suportes: string[] | null; de: string }; r: Suportes };
  /** quanto cada suporte rende no encaixe `i`, contra ele vazio; `i` igual ao tamanho da lista é um encaixe a mais */
  'suportes.mede': { a: { alvo: string; suportes: string[]; i: number; de: string }; r: { nome: string; v: Medidas }[] };
  'suportes.usa': { a: { alvo: string; suportes: string[] }; r: null };
  'item.craft': { a: { raw: string }; r: Craft };
  /** null: não é uma Waystone */
  'item.waystone': { a: { texto: string }; r: AvisoMapa | null };
  /** a peça copiada já tem o que a pessoa quer? */
  'craft.pronto': { a: { texto: string }; r: AvisoCraft };
  /** o que melhoraria mais a build num espaço livre da peça */
  'item.cabe': { a: { slot: string; raw: string; tipo: 'Prefix' | 'Suffix'; nivel: number }; r: Rende[] };
  'melhora.passos': { a: null; r: Efeito[] };
  'melhora.compras': { a: { slot: string; teto: number; moeda: string; nivel: number }; r: Compras };
  /** o que trocar primeiro, pelo momento da pessoa; nulo sem conta */
  'melhora.ordem': { a: { fixo: boolean }; r: OrdemTroca | null };
  /** `completa`: também as outras bases, as combinações e as outras estratégias */
  'melhora.analisa': { a: { slot: string; nivel: number; completa: boolean; fundo?: boolean }; r: AnaliseSlot };
  /** o melhor uso do dinheiro entre as peças que já estão na Forja; nada é consultado fora */
  'conselho.monta': { a: { opcoes: { id: string; slot: string; peca?: string; raw: string; divine: number | null }[]; teto: number; max: number; profundidade: Profundidade }; r: Montado };
  'conselho.compensa': { a: { peca: { slot: string; raw: string } | null; pede: Record<string, number>; lugares: string[]; nivel: number }; r: Compensa };
  'conselho.para': { a: null; r: null };
  'melhora.minhas': { a: { slot: string }; r: LinhaMinha[] };
  'melhora.filtros': { a: { filtros: FiltrosMelhora | null }; r: null };
  'melhora.avalia': { a: { texto: string; slot: string }; r: { achados: number; novos: number; semOrdem: boolean } };
  'melhora.estado': { a: null; r: EstadoBusca };
  'melhora.refaz': { a: null; r: null };
  'melhora.para': { a: null; r: null };
  /** larga a análise em andamento: a pessoa abriu outra peça */
  'melhora.cancela': { a: null; r: null };
  'melhora.tira': { a: { id: string | null }; r: null };
  /** a janela Mercado: o "Trade for these items" do Path of Building */
  'trader.abre': { a: null; r: EstadoTrader };
  'trader.opcoes': { a: { linha: number; tipoJoia?: number }; r: OpcoesTrader };
  'trader.ajusta': { a: Pick<GuardaTrader, 'resist' | 'pesos' | 'venda' | 'paginas' | 'ordem'>; r: EstadoTrader };
  'trader.busca': { a: { linha: number; valores: ValoresTrader }; r: ResultadoTrader };
  /** a mesma pesquisa: mais anúncios, ou outro mínimo de pontos, como o original faria sozinho */
  'trader.mais': { a: { linha: number }; r: ResultadoTrader };
  'trader.refina': { a: { linha: number }; r: ResultadoTrader };
  /** anúncios copiados à mão, para quem usa o mercado no navegador */
  'trader.cola': { a: { linha: number }; r: ResultadoTrader };
  'trader.site': { a: { linha: number }; r: void };
  'trader.peca': { a: { linha: number; id: string }; r: Peca };
  'trader.tira': { a: { linha: number }; r: EstadoTrader };
  'trader.para': { a: null; r: null };
  /** põe um texto da Forja na área de transferência */
  'copia': { a: { texto: string }; r: null };
  'preco.anuncios': { a: { texto: string; link: string }; r: PrecosCopiados };
  'jogo.contexto': { a: null; r: Contexto };
  'preco.guardados': { a: { link: string }; r: PrecosCopiados | null };
  'preco.esquece': { a: { link: string }; r: null };
  'preco.vigia': { a: { nome: string; link: string; limite: [number, string] | null }; r: null };
  'preco.larga': { a: { id: string }; r: null };
  'preco.consulta': { a: { texto: string }; r: Preco };
  'preco.link': { a: { filtro: FiltroBusca }; r: { link: string } };
  'mercado.atualiza': { a: null; r: null };
  'historico.lista': { a: null; r: Registro[] };
  'historico.guarda': { a: { raw: string; slot: string; preco?: [number, string, string] | null }; r: null };
  'historico.favorita': { a: { id: string }; r: null };
  'historico.apaga': { a: { id: string | null }; r: null };
  'leitura.aprende': { a: { en: string; amostra: string }; r: void };
  'leitura.skills': { a: { skills: SkillLida[] }; r: { texto: string } };
  'leitura.nivel': { a: { nivel: number }; r: null };
  'leitura.atributos': { a: { str: number; dex: number; int: number }; r: { texto: string } };
  'ajustes.muda': { a: Partial<Ajustes>; r: null };
  'ajustes.registro': { a: null; r: { arquivo: string } };
  'ajustes.pastaPob': { a: null; r: { pasta: string } };
  'motor.para': { a: null; r: null };
  abre: { a: { url: string }; r: null };
  /** `para`: o que fazer com os anúncios que a pessoa copiar na janela do mercado; `slot` é o lugar da peça procurada */
  'mercado.abre': { a: { url: string; para?: 'melhorar' | 'preco'; slot?: string; /** no navegador de sempre, mesmo com a janela da Forja ligada */ fora?: boolean; /** a mesma pesquisa, sem abrir a página de novo */ mais?: boolean; /** a busca tradicional: a janela do site aparece */ vejo?: boolean; /** deixa as mais baratas primeiro, como o site abre */ porPreco?: boolean }; r: null };
  /** a janela do mercado só com esta peça, para a pessoa comprar */
  'mercado.peca': { a: { raw: string; para: 'melhorar' | 'preco'; slot?: string }; r: void };
  'mercado.entra': { a: null; r: void };
  /** a barra da janela do mercado; `traz` seleciona e copia a página uma vez, a cada clique */
  'mercado.barra': { a: null; r: BarraMercado };
  'mercado.traz': { a: null; r: void };
  'mercado.ver': { a: null; r: null };
  'mercado.anda': { a: { o: 'volta' | 'recarrega' }; r: null };
  'mercado.esquece': { a: null; r: null };
  'gema.texto': { a: { nome: string }; r: TextoGema | null };
  'imagens.info': { a: null; r: InfoImagens };
  'imagens.atualiza': { a: null; r: InfoImagens };
  'imagens.limpa': { a: null; r: InfoImagens };
  'arvore.dados': { a: null; r: DadosArvore };
  'arvore.fecha': { a: null; r: null };
  'arvore.encaixa': { a: null; r: null };
  'arvore.areas': { a: { areas: { x: number; y: number; l: number; a: number }[] }; r: null };
  /** o quadro do que fazer agora: o X, e a altura do que ele mostra com os lugares que recebem o mouse */
  'agora.tira': { a: null; r: null };
  'agora.mede': { a: { a: number; areas: { x: number; y: number; l: number; a: number }[] }; r: null };
  'painel.mostra': { a: { acao: Acao }; r: null };
  'painel.fecha': { a: null; r: null };
  /** um campo do painel no jogo precisa do teclado, ou terminou com ele. Devolve se conseguiu */
  'painel.teclado': { a: { onde: 'painel' | 'arvore'; o: 'pega' | 'devolve' }; r: boolean };
  'painel.altura': { a: { a: number }; r: null };
  'painel.cena': { a: null; r: Cena | null };
  'versao.estado': { a: null; r: EstadoVersao };
  'versao.procura': { a: null; r: EstadoVersao };
  'versao.instala': { a: null; r: void };
  'novidades': { a: null; r: Novidades };
  'novidades.vista': { a: null; r: Novidades };
  'janela.faz': { a: { o: 'minimiza' | 'maximiza' | 'fecha' }; r: null };
  'janela.abre': { a: { rota: string }; r: null };
  /** `slot`: a peça em uso; `raw`: uma peça colada. O resto é o que a pessoa escolheu na tela */
  'craft.caminhos': { a: PedidoCraft; r: OficinaCraft };
  'craft.bases': { a: void; r: BaseCraft[] };
  /** tempo por mapa, Atlas e Rota, pelo registro do jogo */
  'mapas.estado': { a: null; r: EstadoMapas };
  'mapas.arvore': { a: null; r: ArvoreAtlas };
  'mapas.farms': { a: null; r: GuiasFarm };
  'mapas.passos': { a: null; r: GuiasPassos };
  'mapas.estrategias': { a: null; r: BaseEstrategias };
  'farming.estado': { a: null; r: EstadoFarming };
  'farming.anda': { a: { farm: string; nivel: NivelFarm; o: AcaoJornada; id?: string }; r: null };
  'farming.faz': { a: AcaoFarming; r: null };
  'farming.sessao': { a: PedidoSessao; r: null };
  'atlas.estado': { a: null; r: LeituraAtlas | null };
  /** a imagem da última leitura, para a rota anotada */
  'atlas.imagem': { a: null; r: { url: string } | null };
  'atlas.ajusta': { a: { pedido: Pedido; corr: Record<number, Correcao> }; r: null };
  /** lê um print copiado ou uma imagem do PC. Nulo: a pessoa desistiu */
  'atlas.le': { a: { de: 'copiada' | 'arquivo' }; r: { mapas: number } | null };
  'atlas.esquece': { a: null; r: null };
  /** o objetivo deste personagem nesta liga */
  'atlas.perfil': { a: PerfilNav; r: null };
  'atlas.vista': { a: VistaNav; r: null };
  /** do quadro por cima do Atlas: o clique nos botões é dele, e o resto passa para o jogo */
  'atlas.mede': { a: { areas: { x: number; y: number; l: number; a: number }[] }; r: null };
  /** outra foto, pelo botão do quadro: uma por clique */
  'atlas.denovo': { a: null; r: null };
  'atlas.tira': { a: null; r: null };
  /** abre na loja oficial a busca de um Tablet do guia de farm */
  'mapas.tablet': { a: { farm: string; nivel: NivelFarm; i: number }; r: void };
  /** marca ou desmarca uma parada da Rota */
  'mapas.marca': { a: { id: string }; r: null };
  'mapas.passo': { a: { chave: string; feito: boolean }; r: null };
  /** corrige pontos do Atlas que o registro não mostra */
  'mapas.ponto': { a: { nos: number[]; tem: boolean }; r: null };
  'genesis.arvore': { a: null; r: ArvoreGenesis };
  /** `foco`: o que buscar na Genesis Tree; `no` e `fonte`: marca ou desmarca */
  'genesis.muda': { a: { foco?: string; no?: number; fonte?: string }; r: null };
  /** o Vaal Temple: as regras das salas e o tabuleiro que a pessoa marcou */
  'templo.abre': { a: null; r: { dados: DadosTemplo; estado: EstadoTemplo } };
  'templo.guarda': { a: EstadoTemplo; r: null };
  /** lê o print do console que a pessoa copiou (a imagem na área de transferência) */
  'templo.print': { a: null; r: LeituraTemplo };
  'templo.marcas': { a: null; r: MarcasTemplo | null };
  'unicos.lista': { a: { novo: boolean }; r: PrecosUnicos };
  'dados.info': { a: null; r: InfoDados };
  'dados.abre': { a: null; r: null };
  'dados.copia': { a: null; r: InfoDados };
  /** troca tudo pelo que está na cópia e abre o programa de novo */
  'dados.restaura': { a: { arquivo: string }; r: null };
  /** `ids` vazio: todos. `salvo` falso: a pessoa desistiu */
  'dados.exporta': { a: { ids: string[] }; r: { salvo: boolean; quantos: number } };
  'dados.importa': { a: null; r: { nomes: string[]; tinha: number; desistiu: boolean } };
  'moedas.estado': { a: null; r: EstadoMoedas };
  'moedas.atualiza': { a: null; r: { texto: string } };
  'moedas.favorita': { a: { nome: string; sim: boolean }; r: null };
  /** o que o item faz, por lugar em que se encaixa; lugar vazio quando não há */
  'moedas.efeito': { a: { nome: string }; r: [string, string[]][] };
}
export type Nome = keyof Api;
export interface Eventos {
  /** o tabuleiro do templo mudou na outra janela */
  templo: EstadoTemplo;
  /** os números por cima do console do templo, no jogo */
  marcas: MarcasTemplo | null;
  mapas: EstadoMapas;
  farming: EstadoFarming;
  /** nova leitura do Atlas, ou ajuste nela; nulo quando foi esquecida */
  atlas: LeituraAtlas | null;
  contexto: Contexto;
  /** horas já baixadas da troca oficial, de quantas */
  moedas: { feitas: number; total: number };
  estado: Partial<Estado>;
  melhoria: Partial<EstadoBusca>;
  /** em que ponto está a análise de um espaço */
  analise: { slot: string } & Marco;
  /** a busca de melhorias no site oficial; nulo quando ela parou antes de trazer a lista */
  busca: Marco | null;
  /** a pesquisa da janela Mercado; nulo quando ela acaba */
  trader: Marco | null;
  /** quantos conjuntos de peças já foram calculados */
  conselho: { feitas: number; de: number; texto?: string };
  anuncios: PrecosCopiados;
  copiados: ItemCopiado[];
  mercado: BarraMercado;
  versao: EstadoVersao;
  cena: Cena;
  rota: string;
  arvore: { encaixe?: 'procura' | 'nada' | { escala: number; x: number; y: number }; mostra?: { altura: number; largura: number }; anda?: { dx: number; dy: number; fim: boolean }; tecla?: string };
  maximizada: boolean;
}

export type TipoNo = 'comum' | 'notavel' | 'chave' | 'joia' | 'atributo' | 'inicio' | 'asc';
/** n e f: nome e efeitos em inglês; p e e: no idioma escolhido para os itens */
export interface NoArvore { i: number; x: number; y: number; t: TipoNo; n: string; p: string; e: string[]; f?: string[]; a?: string;
  /** qual desenho: passivas com o mesmo número usam a mesma imagem */
  g?: number;
  /** passiva que mexe na contagem de pontos: quantos dá, quantos viram pontos de conjunto, e se abre mais um conjunto de armas */
  pts?: [number, number, boolean] }
/** [de, para] em linha reta, ou [de, para, cx, cy, raio, começo, fim, anti-horário] em arco */
export type Ligacao = number[];
export interface DadosArvore {
  /** onde cada classe começa, inclusive as que ainda não dá para jogar: algumas joias abrem o começo delas */
  inicios?: Record<string, number>;
  versao: string; limites: [number, number, number, number];
  classes: { id: number; nome: string; inicio: number | null; asc: { id: string; nome: string; interno: string }[] }[];
  nos: NoArvore[]; ligacoes: Ligacao[];
}

/** O que o preload entrega às telas. */
export interface Ponte {
  pede<N extends Nome>(nome: N, args: Api[N]['a']): Promise<Api[N]['r']>;
  ouve<E extends keyof Eventos>(evento: E, f: (v: Eventos[E]) => void): () => void;
}
