// Confere o que as telas mandam antes de o programa agir. O que não passa aqui nem chega ao resto.
import { ACOES, ESPACOS, IDIOMAS, PAGINA_MAX } from './constantes';
import { MEDIDAS, OBJETIVOS, PROPRIO } from './objetivos';
import { arrumaTecla } from './teclas';
import type { Nome } from './tipos';
import { ESTADOS, MECANICAS, type EstadoNo, type Mecanica } from './atlas-rota';
import { ETAPAS, INVESTE, PRIORIDADES, VISOES, type Etapa, type Investe, type Prioriza, type Visao } from './estrategias';
import { TONS, type TomDica } from './conselho-farm';

type V<T> = (x: unknown) => T;
const erro = (m: string): never => { throw new Error('Pedido inválido: ' + m); };
const texto = (max: number, min = 0): V<string> => (x) => (typeof x === 'string' && x.length >= min && x.length <= max ? x : erro('texto'));
const num = (a: number, b: number): V<number> => (x) => (typeof x === 'number' && x >= a && x <= b ? x : erro('número'));
const sim: V<boolean> = (x) => (typeof x === 'boolean' ? x : erro('sim ou não'));
const um = <T extends string | number>(l: readonly T[]): V<T> => (x) => (l.includes(x as T) ? (x as T) : erro('opção'));
const lista = <T>(v: V<T>, max: number): V<T[]> => (x) => (Array.isArray(x) && x.length <= max ? x.map(v) : erro('lista'));
const ou = <T>(v: V<T>): V<T | null> => (x) => (x === null ? null : v(x));
const mapa = <T>(v: V<T>, max: number, k = /^[\w .]{1,60}$/): V<Record<string, T>> => (x) => {
  const e = x && typeof x === 'object' && !Array.isArray(x) ? Object.entries(x) : erro('mapa');
  if (e.length > max || e.some(([c]) => !k.test(c))) erro('mapa');
  return Object.fromEntries(e.map(([c, y]) => [c, v(y)]));
};
/** Só os campos previstos passam; `falta` são os opcionais. */
const obj = (campos: Record<string, V<unknown>>, falta: string[] = []): V<Record<string, unknown>> => (x) => {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return erro('objeto');
  const o = x as Record<string, unknown>, r: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(campos)) {
    if (o[k] === undefined) { if (!falta.includes(k)) erro(k); } else r[k] = v(o[k]);
  }
  return r;
};
/** Os estados de sempre, cada um com o seu limite, mais as situações `s_…` do motor. */
const SIT = /^s_[a-z]{1,30}$/;
const combate = (campos: Record<string, V<number>>): V<Record<string, unknown>> => (x) => {
  const e = x && typeof x === 'object' && !Array.isArray(x) ? Object.entries(x) : erro('objeto'), sit = e.filter(([k]) => SIT.test(k));
  return { ...obj(campos, Object.keys(campos))(x), ...mapa(num(0, 100), 80, SIT)(Object.fromEntries(sit)) };
};
const nada: V<null> = () => null;
const inteiro = (a: number, b: number): V<number> => (x) => (Number.isInteger(x) ? num(a, b)(x) : erro('número'));
/** Uma medida e um número: pesos e mínimos do objetivo. */
const medidas = (a: number, b: number): V<Record<string, number>> => (x) => { const m = mapa(num(a, b), MEDIDAS.length)(x); if (Object.keys(m).some((k) => !MEDIDAS.some((d) => d.id === k))) erro('medida'); return m; };
export const objetivo = obj({ id: um([...OBJETIVOS.map((o) => o.id), PROPRIO]), pesos: medidas(0, 10), minimos: medidas(-1e9, 1e9) });
const id = texto(80, 1);
const res = ou(num(-60, 90));
/** Um valor mínimo por atributo do site. */
const minimosDe: V<Record<string, number>> = (x) => { const m = mapa(num(-1e5, 1e5), 12)(x); Object.keys(m).forEach((k) => stat(k)); return m; };
export const filtros = obj({ resist: obj({ fire: res, cold: res, lightning: res, chaos: res }), teto: num(0, 1e6), moeda: um(['divine', 'exalted', 'chaos'] as const), ganho: num(0, 1000), lugares: mapa(obj({ ilvl: num(0, 100), semCorrompido: sim, exige: lista((x) => stat(x), 12), exigeMin: minimosDe, fora: lista((x) => stat(x), 80) }, ['exigeMin']), 20), mantem: mapa(lista((x) => idBusca(x), 20), 20), regras: obj({ atributos: sim, habilidades: sim, vida: sim, escudo: sim, defesa: ou(num(0, 100)), mesmaBase: sim, unicos: sim }) }, ['resist', 'mantem', 'regras']);
const ESP = ESPACOS;
const slot = um(ESP);
/** no personagem montado aqui entram também frascos, patuás e joias */
const lugar: V<string> = (x) => (/^(Flask [12]|Charm [1-6]|Arm [12]|Leg [12]|Prospero's Coin [12]|Jewel \d{1,6}|(Helmet|Body Armour|Gloves|Boots|Belt|Amulet|Ring \d|Weapon \d( Swap)?) Jewel Socket \d)$/.test(String(x)) ? String(x) : slot(x));
const no = inteiro(1, 1e6), escolhidas = lista(obj({ no, op: no }, ['op']), 80), conj = um([0, 1, 2, 3] as const);
const item = texto(20_000, 1);
/** um candidato é conhecido pelo lugar e pelo texto dele: há único com 8 mil letras */
const candidato = texto(20_100, 1);
/** uma página inteira de anúncios copiada */
const pagina = texto(PAGINA_MAX, 1);
/** só uma pesquisa do mercado oficial; vazio: os anúncios foram copiados sem pesquisar por aqui */
const link: V<string> = (x) => { const u = texto(12_000)(x); return !u || /^https:\/\/pathofexile2\.com\/trade\/search\/poe2\/[^/\s]{1,120}\/[\w-]{1,11000}$/.test(u) ? u : erro('pesquisa'); };
const runas = lista(texto(100, 1), 8);
const suportes = lista(texto(100, 1), 8);
const PROPS = ['dps', 'pdps', 'edps', 'aps', 'crit', 'ar', 'ev', 'es', 'ward', 'block', 'spirit', 'pseudo_total_life', 'pseudo_total_elemental_resistance', 'pseudo_total_chaos_resistance', 'map_iir', 'map_packsize', 'map_rare_monsters', 'map_magic_monsters', 'map_bonus', 'map_revives'] as const;
const preco: V<[number, string, string] | null> = (x) => {
  if (x == null) return null;
  if (!Array.isArray(x) || x.length !== 3 || typeof x[0] !== 'number' || !Number.isFinite(x[0]) || x[0] < 0 || x[0] > 1e9 || typeof x[1] !== 'string' || typeof x[2] !== 'string' || x[1].length > 60 || x[2].length > 60) throw new Error('Preço inválido.');
  return [x[0], x[1], x[2]];
};
const acao = um(ACOES.map((a) => a.id));
const tecla: V<string> = (x) => (x === '' ? '' : (arrumaTecla(texto(30)(x)) ?? erro('tecla')));
const idBusca = (x: unknown) => (/^(?:[a-z]{2,12}\.stat_\d{1,12}|skill\.[a-z\d_]{1,70})$/.test(texto(80, 1)(x)) ? (x as string) : erro('atributo'));
const stat = (x: unknown) => (/^\d{1,12}$/.test(texto(12, 1)(x)) ? (x as string) : erro('atributo'));
const statTipo = (x: unknown) => (/^(?:(explicit|implicit|fractured|enchant|rune|desecrated|crafted|sanctum)\.stat_\d{1,12}(?:\|\d{1,8})?|skill\.[a-z\d_]{1,70})$/.test(texto(80, 1)(x)) ? (x as string) : erro('atributo'));
const carta = (x: unknown) => (/^([a-z]{1,20}|path([1-9]|1[0-5]))$/.test(texto(20, 1)(x)) ? (x as string) : erro('carta'));
const sala = (x: unknown) => (/^[a-z]{1,20}$/.test(texto(20, 1)(x)) ? (x as string) : erro('sala'));
const rota = (x: unknown) => (/^[a-z/-]{1,40}$/.test(texto(40, 1)(x)) ? (x as string) : erro('tela'));

const valor = ou(num(-1e6, 1e6)), simNao = um(['', 'sim', 'nao'] as const);
const mecanica = um(Object.keys(MECANICAS) as Mecanica[]);
const nivelFarm = um(['barato', 'eficiente', 'melhor'] as const);
const AJ: Record<string, V<unknown>> = {
  painel: sim, copia: sim, aoCopiar: sim, registro: sim, idioma: um(IDIOMAS.map((i) => i.id)), itensEm: um(['en', 'pt'] as const), liga: texto(60), ociosoMin: num(1, 120), aparencia: obj({ janela: num(0, 30), painel: num(0, 70), vidro: sim, efeitos: num(0, 100), sombras: sim }), preso: sim,
  teclas: (x) => { const t = mapa(tecla, 20)(x); return Object.fromEntries(ACOES.filter((a) => a.id in t).map((a) => [a.id, t[a.id]])); },
  modoPainel: um(['completo', 'compacto'] as const), animar: sim, menuCurto: sim, atualiza: sim, versaoNova: sim, modo: um(['simples', 'avancado'] as const), imagens: sim, mercadoEm: um(['janela', 'navegador'] as const), trazSo: sim, folga: num(0, 90), moedaRef: um(['auto', 'divine', 'exalted', 'chaos'] as const), aoFechar: um(['bandeja', 'sair'] as const), zoom: um([0, 0.9, 1, 1.1, 1.25, 1.5] as const),
  arvore: obj({ x: num(-30000, 30000), y: num(-30000, 30000), escala: num(0.3, 6), opacidade: num(0.2, 1), acompanha: sim, oculta: lista(um(['falta', 'igual', 'sobra', 'futura', 'outra', 'especial'] as const), 6) }, ['oculta']),
  agora: obj({ abre: sim, mini: sim, x: num(0, 1), y: num(0, 1) }),
  farm: obj({ id: texto(40), nivel: nivelFarm }), quer: mapa(texto(40, 1), 12),
  nunca: lista((x) => (/^[a-z-]{2,30}$/.test(texto(30, 1)(x)) ? (x as string) : erro('modificador')), 60),
  meta: ou(obj({ alvos: lista(obj({ id: texto(120, 1), nome: texto(200, 1), ate: texto(400, 1), nivel: inteiro(0, 100), tier: inteiro(1, 100) }), 6), precisa: inteiro(1, 6), tipo: texto(40, 1) })),
  segura: sim, lugar: obj({ x: num(-1e5, 1e5), y: num(-1e5, 1e5), l: num(320, 1600), a: num(200, 2000) }),
  regua: obj({ excelente: num(0, 1000), significativo: num(0, 1000), upgrade: num(0, 1000), marginal: num(0, 1000), res_min: num(-60, 90) }),
};

// ---------- a janela Mercado ----------
const linhaT = inteiro(1, 120);
const metrica = (x: unknown) => (/^[A-Za-z]{1,60}$/.test(texto(60, 1)(x)) ? (x as string) : erro('métrica'));
/** o nome de um atributo no site, com o número da opção quando ele tem */
const modT = obj({ id: (x: unknown) => (/^[a-z]{2,12}\.[a-z_\d]{1,80}(?:\|\d{1,9})?$/.test(texto(110, 1)(x)) ? (x as string) : erro('modificador')), t: texto(400), pt: texto(400), min: num(-1e6, 1e6) }, ['pt', 'min']);
const CAMPOS_T = { corrompidos: sim, espelhados: sim, runas: inteiro(1, 9), anoint: inteiro(1, 9), joia: inteiro(1, 60), tipoJoia: inteiro(1, 9), moeda: inteiro(1, 30), preco: inteiro(0, 1e7), nivel: inteiro(0, 100), ward: inteiro(0, 1e5), encaixes: inteiro(0, 99), exige: lista(modT, 5), bloqueia: lista(modT, 5) };
const valoresT = obj(CAMPOS_T, Object.keys(CAMPOS_T));

const REGRAS: Record<Nome, V<unknown>> = {
  estado: nada,
  'build.importa': obj({ texto: texto(12_000_000, 1) }),
  'build.fase': obj({ i: num(0, 200) }),
  'build.arquivos': nada,
  'build.arquivo': obj({ caminho: texto(1000, 1) }),
  'build.escolhe': obj({ id }),
  'build.apaga': obj({ id }),
  'build.renomeia': obj({ id, nome: texto(60, 1) }),
  'build.atualiza': nada,
  'build.desfaz': nada,
  'build.ajusta': obj({ skill: ou(texto(120)), cenario: um(['build', 'mapa', 'raro', 'boss', 'pinaculo', 'proprio'] as const), proprio: mapa((x) => (typeof x === 'boolean' ? x : num(-1e6, 1e6)(x)), 40), combate: combate({ rage: num(0, 1000), power: num(0, 100), frenzy: num(0, 100), endurance: num(0, 100), chamas: num(0, 10), ambush: num(0, 1), darkness: num(0, 1000), acertos: num(0, 100), archon: num(0, 1), mark: num(0, 1) }), nivel: ou(num(1, 100)), objetivo }, ['skill', 'cenario', 'proprio', 'combate', 'nivel', 'objetivo']),
  'build.tela': obj({ en: texto(100, 1), nivel: inteiro(1, 40), qualidade: inteiro(0, 100), dps: ou(num(1, 1e12)) }, ['nivel', 'qualidade', 'dps']),
  'build.extras': nada,
  'build.conjunto': obj({ tipo: um(['gemas', 'pecas', 'arvore'] as const), i: inteiro(0, 200) }),
  'build.veste': obj({ slot: lugar, raw: item }),
  'build.larga': obj({ slot: lugar }),
  'build.codigo': nada,
  'build.liga': obj({ caminho: texto(1000, 1) }),
  'build.naoLiga': obj({ caminho: texto(1000, 1) }),
  'jogo.acha': nada,
  'jogo.esquece': nada,
  'jogo.cria': obj({ nome: texto(60, 1) }),
  'jogo.criaMao': obj({ nome: texto(60), classe: texto(40, 1), asc: texto(40), nivel: inteiro(1, 100) }),
  'jogo.extras': nada,
  'jogo.muda': obj({ nivel: inteiro(1, 100), asc: texto(40), bonus: escolhidas, escolhas: escolhidas, atributos: obj({ str: inteiro(0, 200), dex: inteiro(0, 200), int: inteiro(0, 200) }), arma: um([1, 2, 3] as const), vazios: lista(lugar, 40), bonusOk: sim }, ['vazios', 'arma', 'nivel', 'asc', 'bonus', 'escolhas', 'atributos', 'bonusOk']),
  'jogo.registra': obj({ texto: item, slot: lugar }, ['slot']),
  'jogo.skills': obj({ skills: lista(obj({ en: texto(100, 1), nivel: inteiro(1, 40), qualidade: inteiro(0, 100), suportes: lista(texto(100, 1), 8), conjunto: conj, de: um(['registro', 'copiado', 'foto', 'mao'] as const), dada: sim, corr: sim, exato: sim, parteDe: um(['mao'] as const),
    dentro: lista(obj({ en: texto(100, 1), nivel: inteiro(1, 40), qualidade: inteiro(0, 100) }), 6), parte: obj({ i: inteiro(1, 40), id: texto(100, 1), s: inteiro(1, 40), nome: texto(120) }) }, ['dada', 'exato', 'corr', 'dentro', 'parte', 'parteDe']), 40) }),
  'jogo.ponto': obj({ no, conjunto: conj }),
  'jogo.suportes': obj({ en: texto(100, 1) }),
  'jogo.partes': obj({ en: texto(100, 1) }),
  'gemas.lista': nada,
  'copia': obj({ texto: texto(6_000_000, 1) }),
  'ref.importa': obj({ texto: texto(12_000_000, 1) }),
  'ref.escolhe': obj({ id }),
  'ref.fase': obj({ i: num(0, 200) }),
  'ref.apaga': obj({ id }),
  'ref.calcula': nada,
  'ref.usa': nada,
  'item.compara': obj({ texto: item, raw: item, slots: lista(slot, 6) }, ['texto', 'raw', 'slots']),
  'item.atual': obj({ slot }),
  'item.linhas': obj({ slot, raw: item }),
  'item.copiado': nada, 'item.copiados': nada, 'item.limpaCopiados': nada,
  'runas.ve': obj({ slot: um(['', ...ESP] as const), runas: ou(runas) }),
  'suportes.ve': obj({ alvo: texto(120, 1), suportes: ou(suportes), de: texto(120) }),
  'suportes.mede': obj({ alvo: texto(120, 1), suportes, i: inteiro(0, 8), de: texto(120) }),
  'suportes.usa': obj({ alvo: texto(120, 1), suportes }),
  'runas.mede': obj({ slot, runas, i: inteiro(0, 7) }),
  'item.craft': obj({ raw: item }),
  'item.waystone': obj({ texto: item }),
  'craft.pronto': obj({ texto: item }),
  'item.cabe': obj({ slot, raw: item, tipo: um(['Prefix', 'Suffix'] as const), nivel: num(1, 100) }),
  'melhora.passos': nada,
  'melhora.ordem': obj({ fixo: sim }),
  'melhora.compras': obj({ slot, teto: num(0, 1e6), moeda: um(['divine', 'exalted', 'chaos'] as const), nivel: num(1, 100) }),
  'melhora.analisa': obj({ slot, nivel: num(1, 100), completa: sim, fundo: sim }, ['fundo']),
  'conselho.monta': obj({ opcoes: lista(obj({ id: candidato, slot, peca: candidato, raw: item, divine: ou(num(0, 1e9)) }, ['peca']), 400), teto: num(0, 1e9), max: inteiro(1, 3), profundidade: um(['rapida', 'inteligente', 'profunda'] as const) }),
  'conselho.compensa': obj({ peca: ou(obj({ slot, raw: item })), pede: mapa(num(1, 1000), 8), lugares: lista(slot, 6), nivel: num(1, 100) }),
  'conselho.para': nada,
  'melhora.minhas': obj({ slot }),
  'melhora.filtros': obj({ filtros: ou(filtros) }),
  'melhora.avalia': obj({ texto: pagina, slot: um(['', ...ESP] as const) }),
  'melhora.estado': nada,
  'melhora.refaz': nada,
  'melhora.para': nada,
  'melhora.cancela': nada,
  'melhora.tira': obj({ id: ou(id) }),
  'trader.abre': nada, 'trader.para': nada,
  'trader.opcoes': obj({ linha: linhaT, tipoJoia: inteiro(1, 9) }, ['tipoJoia']),
  'trader.ajusta': obj({ resist: sim, pesos: lista(obj({ stat: metrica, peso: num(0, 1) }), 200), venda: inteiro(1, 5), paginas: inteiro(1, 10), ordem: um(['StatValue', 'StatValuePrice', 'Price', 'Weight'] as const) }, ['resist', 'pesos', 'venda', 'paginas', 'ordem']),
  'trader.busca': obj({ linha: linhaT, valores: valoresT }),
  'trader.mais': obj({ linha: linhaT }), 'trader.refina': obj({ linha: linhaT }), 'trader.cola': obj({ linha: linhaT }), 'trader.site': obj({ linha: linhaT }), 'trader.tira': obj({ linha: linhaT }),
  'trader.peca': obj({ linha: linhaT, id }),
  'preco.anuncios': obj({ texto: pagina, link }),
  'jogo.contexto': nada,
  'preco.guardados': obj({ link }),
  'preco.esquece': obj({ link }),
  'preco.vigia': obj({ nome: texto(120, 1), link, limite: (x) => { if (x === null) return null; const l = Array.isArray(x) && x.length === 2 ? x : erro('limite'); return [num(0.0001, 1e6)(l[0]), um(['divine', 'exalted', 'chaos'] as const)(l[1])]; } }),
  'preco.larga': obj({ id }),
  'preco.consulta': obj({ texto: item }),
  'preco.link': obj({ filtro: obj({
    props: lista(obj({ id: um(PROPS), min: valor, max: valor }), 20), linhas: lista(obj({ ids: lista(statTipo, 8), min: valor, max: valor }), 20), categoria: ou(texto(40)), base: texto(80),
    raridade: um(['any', 'unique', 'nonunique', 'rare', 'magic', 'normal'] as const), nome: texto(80), numeros: lista(obj({ id: um(['ilvl', 'quality', 'rune_sockets', 'gem_level', 'gem_sockets', 'map_tier', 'area_level'] as const), min: ou(num(0, 1000)), max: ou(num(0, 1000)) }), 8), identificado: simNao, corrupted: simNao, mirrored: simNao, sanctified: simNao,
    venda: um(['securable', 'available', 'online', 'any'] as const), moeda: um(['', 'exalted', 'divine', 'chaos', 'exalted_divine'] as const), desde: um(['', '1hour', '3hours', '12hours', '1day', '3days', '1week', '2weeks', '1month', '2months'] as const),
  }) }),
  'mercado.atualiza': nada,
  'historico.lista': nada,
  'historico.guarda': obj({ raw: item, slot, preco }, ['preco']),
  'historico.favorita': obj({ id }),
  'historico.apaga': obj({ id: ou(id) }),
  'leitura.skills': obj({ skills: lista(obj({ nome: texto(100), en: texto(100, 1), suporte: sim, certeza: num(0, 3), valores: mapa(num(-1e12, 1e12), 20), suportes: lista(texto(100), 12), encaixes: lista(obj({ op: lista(texto(100, 1), 40), certo: sim, usa: texto(100) }), 12) }, ['encaixes']), 40) }),
  'leitura.aprende': obj({ en: texto(100, 1), amostra: texto(576, 576) }),
  'leitura.nivel': obj({ nivel: num(1, 100) }),
  'leitura.atributos': obj({ str: num(0, 5000), dex: num(0, 5000), int: num(0, 5000) }),
  'ajustes.muda': obj(AJ, Object.keys(AJ)),
  'ajustes.registro': nada,
  'ajustes.pastaPob': nada,
  'motor.para': nada,
  abre: obj({ url: texto(12_000, 8) }),
  'mercado.abre': obj({ url: texto(12_000, 8), para: um(['melhorar', 'preco'] as const), slot: um(['', ...ESP] as const), fora: sim, mais: sim, vejo: sim, porPreco: sim }, ['para', 'slot', 'fora', 'mais', 'vejo', 'porPreco']),
  'mercado.peca': obj({ raw: item, para: um(['melhorar', 'preco'] as const), slot: um(['', ...ESP] as const) }, ['slot']),
  'mercado.entra': nada,
  'mercado.barra': nada,
  'mercado.traz': nada,
  'mercado.ver': nada,
  'mercado.anda': obj({ o: um(['volta', 'recarrega'] as const) }),
  'mercado.esquece': nada,
  'gema.texto': obj({ nome: texto(100, 1) }),
  'imagens.info': nada,
  'imagens.atualiza': nada,
  'imagens.limpa': nada,
  'arvore.dados': nada,
  'arvore.fecha': nada,
  'arvore.encaixa': nada,
  'arvore.areas': obj({ areas: lista(obj({ x: num(-1e5, 1e5), y: num(-1e5, 1e5), l: num(0, 1e5), a: num(0, 1e5) }), 8) }),
  'agora.tira': nada,
  'agora.mede': obj({ a: num(0, 5000), areas: lista(obj({ x: num(-1e5, 1e5), y: num(-1e5, 1e5), l: num(0, 1e5), a: num(0, 1e5) }), 24) }),
  'painel.mostra': obj({ acao }),
  'painel.fecha': nada,
  'painel.teclado': obj({ onde: um(['painel', 'arvore'] as const), o: um(['pega', 'devolve'] as const) }),
  'painel.altura': obj({ a: num(40, 5000) }),
  'painel.cena': nada,
  'versao.estado': nada,
  'versao.procura': nada,
  'versao.instala': nada,
  'novidades': nada,
  'novidades.vista': nada,
  'janela.faz': obj({ o: um(['minimiza', 'maximiza', 'fecha'] as const) }),
  'janela.abre': obj({ rota }),
  'craft.bases': nada,
  'craft.caminhos': obj({ slot: texto(40), raw: item, base: texto(80, 1), alvo: texto(120, 1), nivel: inteiro(0, 100), passo: um([-1, 1] as const), sai: lista(texto(200, 1), 8), nova: sim }, ['raw', 'base', 'alvo', 'nivel', 'passo']),
  'mapas.estado': nada,
  'mapas.arvore': nada,
  'mapas.farms': nada, 'mapas.passos': nada, 'mapas.estrategias': nada,
  'farming.estado': nada,
  'farming.anda': obj({ farm: id, nivel: nivelFarm, o: um(['comeca', 'pausa', 'retoma', 'proximo', 'anterior', 'vai', 'desfaz', 'mapa', 'recomeca', 'para'] as const), id }, ['id']),
  'farming.faz': obj({ pref: obj({ orcamento: um(['', 'pouco', 'medio', 'alto'] as const), dificuldade: um([0, 1, 2, 3] as const), prioridade: um(['', 'lucro', 'constancia', 'facil', 'rapido'] as const), favoritas: lista(id, 20), evitar: lista(id, 20), calar: lista(um(Object.keys(TONS) as TomDica[]), 4) }), vista: texto(200, 1), fixa: sim }, ['pref', 'vista', 'fixa']),
  'farming.sessao': (x) => {
    const p = obj({ o: um(['abre', 'fecha', 'apaga', 'muda', 'poe', 'tira'] as const), id, farm: id, mapas: inteiro(0, 100_000), minutos: inteiro(0, 1_000_000), lado: um(['gastos', 'ganhos'] as const), item: obj({ nome: texto(80, 1), qt: num(0, 1e6), cada: num(0, 1e6), raro: sim }, ['raro']), i: inteiro(0, 200) }, ['id', 'farm', 'mapas', 'minutos', 'lado', 'item', 'i'])(x);
    const pede: Record<string, string[]> = { abre: ['farm'], poe: ['id', 'lado', 'item'], tira: ['id', 'lado', 'i'] };
    for (const k of pede[p['o'] as string] ?? ['id']) if (p[k] === undefined) erro(k);
    return p;
  },
  'atlas.estado': nada, 'atlas.imagem': nada, 'atlas.esquece': nada,
  'atlas.le': obj({ de: um(['copiada', 'arquivo'] as const) }),
  'atlas.ajusta': obj({ pedido: obj({ destino: ou(inteiro(0, 2000)) }), corr: mapa(obj({ estado: um(Object.keys(ESTADOS) as EstadoNo[]), poe: lista(mecanica, 13), tira: lista(mecanica, 13), evita: sim }, ['estado', 'poe', 'tira', 'evita']), 400, /^\d{1,4}$/) }),
  'atlas.perfil': obj({ objetivo: texto(24, 0), mecanica: ou(mecanica), investe: um(Object.keys(INVESTE) as Investe[]), prioridade: um(Object.keys(PRIORIDADES) as Prioriza[]), tempo: inteiro(0, 600), mapas: inteiro(1, 20), etapa: um(['', ...Object.keys(ETAPAS)] as (Etapa | '')[]), atlas: um(['', 'falta', 'cheio'] as const), evitar: lista(mecanica, 12), guardar: sim, comecou: num(0, 1e11) }),
  'atlas.vista': obj({ visao: um(Object.keys(VISOES) as Visao[]), frente: um([3, 4, 5] as const), mini: sim, junta: sim }),
  'atlas.mede': obj({ areas: lista(obj({ x: num(-1e5, 1e5), y: num(-1e5, 1e5), l: num(0, 1e5), a: num(0, 1e5) }), 24) }),
  'atlas.denovo': nada, 'atlas.tira': nada,
  'mapas.tablet': obj({ farm: id, nivel: nivelFarm, i: inteiro(0, 9) }),
  'mapas.marca': obj({ id }),
  'mapas.passo': obj({ chave: texto(200, 3), feito: sim }),
  'mapas.ponto': obj({ nos: lista(inteiro(0, 5000), 80), tem: sim }),
  'genesis.arvore': nada,
  'genesis.muda': obj({ foco: id, no, fonte: id }, ['foco', 'no', 'fonte']),
  'templo.abre': nada,
  'templo.guarda': obj({ casas: mapa(obj({ s: sala, n: inteiro(1, 4), p: inteiro(0, 15) }, ['n', 'p']), 81, /^[A-I][1-9]$/), cartas: lista(carta, 12), objetivo: id, nivel4: sim, nao: lista((x) => (/^[a-z]{1,20}\d{0,2}@[A-I][1-9]$/.test(texto(23, 1)(x)) ? (x as string) : erro('casa')), 200) }),
  'templo.print': nada,
  'templo.marcas': nada,
  'unicos.lista': obj({ novo: sim }),
  'dados.info': nada, 'dados.abre': nada, 'dados.copia': nada, 'dados.importa': nada,
  'dados.restaura': obj({ arquivo: texto(80, 1) }),
  'dados.exporta': obj({ ids: lista(id, 200) }),
  'moedas.estado': nada,
  'moedas.atualiza': nada,
  'moedas.favorita': obj({ nome: texto(80, 1), sim }),
  'moedas.efeito': obj({ nome: texto(80, 1) }),
};
export const ehPedido = (n: unknown): n is Nome => typeof n === 'string' && Object.hasOwn(REGRAS, n);
export const valida = (n: Nome, a: unknown): unknown => REGRAS[n](a);
/** Ajustes lidos do disco: campo estragado volta ao padrão, o resto fica. */
export function limpaAjustes(bruto: unknown): Record<string, unknown> {
  const o = bruto && typeof bruto === 'object' ? (bruto as Record<string, unknown>) : {}, r: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(AJ)) { try { if (o[k] !== undefined) r[k] = v(o[k]); } catch { /* fica o padrão */ } }
  const l = o['lugar'] as Record<string, number> | undefined;
  if (l && ['x', 'y', 'l', 'a'].every((k) => Number.isFinite(l[k]))) r['lugar'] = { x: l['x'], y: l['y'], l: Math.min(1600, Math.max(320, l['l'])), a: Math.min(2000, Math.max(200, l['a'])) };
  if (typeof o['registroArquivo'] === 'string') r['registroArquivo'] = o['registroArquivo'];
  if (typeof o['pastaPob'] === 'string') r['pastaPob'] = o['pastaPob'];
  return r;
}
