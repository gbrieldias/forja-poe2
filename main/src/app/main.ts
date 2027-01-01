import { app, BrowserWindow, dialog, Menu, powerMonitor, screen, nativeTheme, nativeImage, shell } from 'electron';
import { existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { poeCopia, resumeCopia } from '../../../shared/decisao';
import type { Acao, Cena, Comparacao, Duvida, InfoDados, ItemCopiado, OrigemItem, Preco, SkillLida } from '../../../shared/tipos';
import { Forja } from '../builds/forja';
import { pagina } from '../builds/mobalytics';
import * as pob from '../builds/pasta-pob';
import { reserva, rotulo } from '../../../shared/constantes';
import { contexto, type Areas, type Contexto } from '../../../shared/contexto';
import { acha, nomeValido, RegistroJogo } from '../client-log/registro-jogo';
import * as copia from '../clipboard/item';
import { recorte } from '../game/foto-janela';
import { juntaSkills } from '../game/habilidades-tela';
import { IconesAprendidos } from '../game/icones-aprendidos';
import { abreIcones, type Icones } from '../game/icones-tela';
import { abreIconesTemplo, leTemplo, tapado, type IconeSala } from '../game/templo-tela';
import { apertada, jogo, mouse } from '../game/janela-jogo';
import { gravaBytes } from '../database/copias';
import { lugares, muda, separa } from '../database/lugares';
import { abreDiario, anota, semNome } from '../database/registro';
import { Imagens } from '../imagens/servico';
import { liga } from '../ipc/ipc';
import { AgoraNoJogo } from '../overlay/agora';
import { ArvoreNoJogo } from '../overlay/arvore';
import { TemploNoJogo } from '../overlay/templo';
import { AtlasNoJogo } from '../overlay/atlas';
import { leFotoAtlas } from '../game/atlas-leitor';
import type { ModeloAtlas } from '../game/atlas-visao';
import { Farming } from '../mapas/farming';
import { mecanicasDe, type Mecanica } from '../../../shared/atlas-rota';
import type { Foto } from '../game/icones-tela';
import { junta, levaEscolhas, type Junto } from '../../../shared/atlas-junto';
import type { LeituraAtlas } from '../../../shared/tipos';
import { AtlasJunto } from '../mapas/atlas-junto';
import { devolve, pega } from '../overlay/foco';
import { Painel } from '../overlay/painel';
import { buscaRegras } from '../mapas/regras';
import { Mapas } from '../mapas/mapas';
import { RegistroMapas } from '../mapas/registro';
import { TemploSalvo } from '../mapas/templo';
import { Ajudante } from '../pob/ajudante';
import { nomesDePremio } from '../game/runas-tela';
import { leRunas } from '../../../shared/runas';
import { abreGemas, gemaDe, nomesDeHabilidade, textoDaGema } from '../pob/gemas';
import { abreAtributos } from '../trade/atributos';
import { semNenhum, tabletNaLoja } from '../trade/busca';
import { abreCategorias } from '../trade/categorias';
import { leGuardadas, novidades } from '../services/novidades';
import { acertaAtalhos, anotada, anotaPrograma, maisNovaQue } from '../services/programa';
import { projeto, Versao } from '../services/versao';
import { Teclas } from '../shortcuts/teclas';
import { abreSite, manda, registraEsquema, serveTelas } from '../windows/comum';
import { avisaBandeja, bandeja } from '../windows/bandeja';
import { abreMercado, aindaDentro, andaMercado, barraMercado, esqueceMercado, fechaMercado, quandoCopiar, quandoLer, quandoSouber, traz, escondeMercado, paraMercado, pesquisaAberta, quandoAndar, quandoTrazer } from '../windows/mercado';
import { criaPrincipal } from '../windows/principal';
import { poeVidro, temVidro } from '../windows/vidro';

interface TelaLida {
  /** todo o texto da tela, na ordem em que foi lido */
  linhas: string[];
  /** onde cada linha está na foto: x, y, largura e altura */
  onde?: [number, number, number, number][];
  idioma: string; painel: string; item: { texto: string; campos: { lido: string; texto: string; certeza: number }[]; base: boolean } | null; skills: SkillLida[]; ficha: Record<string, number>; total_ms: number;
  /** só do painel de Habilidades: a parte dele na mesma foto, para reconhecer os suportes pelo desenho */
  foto?: { l: number; a: number; px: string };
}
/** O quadro que abriu pela cópia sai sozinho depois disto. */
const SAI_MS = 20_000;
const raiz = app.isPackaged ? process.resourcesPath : app.getAppPath();
const exeDir = path.dirname(app.getPath('exe'));
const portatil = app.isPackaged && existsSync(path.join(exeDir, 'portatil.txt'));
const roaming = process.env['FORJA_APPDATA'] ?? app.getPath('appData');
const locais = lugares({ env: process.env['FORJA_USUARIO'], portatil, exeDir, roaming, local: process.env['LOCALAPPDATA'] ?? app.getPath('appData') });
// duas Forjas abertas ao mesmo tempo gravariam uma por cima da outra: a trava vem antes de mexer nos dados
app.setPath('userData', path.join(locais.cache, 'navegador'));
const exeAqui = app.getPath('exe'), versaoAqui = app.getVersion();
/** Vale para as cópias que dividem os mesmos dados: a de um pendrive e a de teste têm os seus. */
const dividida = app.isPackaged && !process.env['FORJA_USUARIO'] && locais.usuario !== path.join(exeDir, 'usuario');
const unica = app.requestSingleInstanceLock({ exe: exeAqui, args: process.argv.slice(1) });
const mudou = unica ? muda(locais) : null;
if (unica) separa(locais);
// os dados desta pasta já foram levados: se há uma cópia mais nova, é ela que abre
const outra = unica && dividida && !mudou?.erro ? maisNovaQue(versaoAqui, exeAqui, anotada(locais.usuario)) : '';
// a mudança que falha não esconde os personagens: a Forja continua na pasta de antes e tenta de novo na próxima vez
const fica = !!mudou?.erro, usuario = fica ? locais.antiga : locais.usuario, cache = fica ? locais.antiga : locais.cache;
try {
  mkdirSync(usuario, { recursive: true });
  const prova = path.join(usuario, '.prova');
  writeFileSync(prova, '');
  unlinkSync(prova);
} catch {
  dialog.showErrorBox('Forja PoE2', `O Windows não deixa a Forja gravar em:\n${usuario}\n\nMova a pasta do programa para um lugar seu, como Documentos ou a Área de Trabalho, e abra de novo.`);
  app.exit(1);
}
mkdirSync(cache, { recursive: true });
abreDiario(path.join(cache, 'forja.log'));
if (mudou?.erro) anota(`mudança dos dados: ${mudou.erro}`);
if (mudou?.mudou) anota(`dados trazidos da pasta do programa, ${mudou.vieram} personagens`);
app.setPath('userData', path.join(cache, 'navegador'));
app.setAppUserModelId('forja.poe2');
app.commandLine.appendSwitch('process-per-site');
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess,CalculateNativeWinOcclusion');
registraEsquema();

if (!unica) app.quit();
else if (outra) { anota(`versão ${versaoAqui} deu a vez para a mais nova: ${path.basename(path.dirname(outra))}`); app.relaunch({ execPath: outra, args: process.argv.slice(1) }); app.exit(0); }
else void app.whenReady().then(inicia).catch((e: Error) => {
  // sem isto o programa ficaria rodando sem janela, e abrir de novo não faria nada
  anota(`não abriu: ${e.message}`);
  dialog.showErrorBox('Forja PoE2', `A Forja não conseguiu abrir.\n\n${e.message}\n\nSe a cópia do programa estiver incompleta, extraia o arquivo de novo. Suas builds ficam em:\n${usuario}`);
  app.exit(1);
});

function inicia(): void {
  // o menu de fábrica do Electron traz recarregar, zoom e ferramentas de desenvolvedor pelo teclado
  Menu.setApplicationMenu(null);
  const dados = path.join(raiz, 'dados'), exe = app.isPackaged ? path.join(raiz, 'forja-ajudante.exe') : path.join(raiz, 'ajudante', 'target', 'release', 'forja-ajudante.exe');
  abreGemas(dados);
  abreAtributos(dados);
  abreCategorias(dados);
  const reg = path.join(cache, 'ajudante.log'), novo = (m: '--motor' | '--olho' | '--mercado', ms: number) => new Ajudante(exe, m, dados, reg, ms);
  const motor = novo('--motor', 600_000), motorRef = novo('--motor', 90_000), olho = novo('--olho', 120_000), mercadoPob = novo('--mercado', 600_000);
  const forja = new Forja({ dados, usuario, cache, documentos: app.getPath('documents'), versao: app.getVersion() }, motor, motorRef);
  forja.copiado = () => copia.pagina();
  forja.arquivoLog = async () => (nomeValido(forja.aj.registroArquivo) && existsSync(forja.aj.registroArquivo) ? forja.aj.registroArquivo : acha(jogo.pasta));
  quandoSouber((dentro) => forja.contaMercado(dentro));
  // a entrada guardada pode ter vencido desde a última vez
  if (forja.b.contaMercado) void aindaDentro().then((sim) => forja.contaMercado(sim));
  const imagens = new Imagens({ dados, usuario: cache, ligada: () => forja.aj.imagens });
  serveTelas(path.join(app.getAppPath(), 'dist', 'tela', 'browser'), (u) => imagens.responde(u));
  const ociosa = () => { motor.ociosoMs = forja.aj.ociosoMin * 60_000; };
  ociosa();

  let janela: BrowserWindow | null = null;
  const painel = new Painel(() => forja.aj, (lugar) => forja.mudaAjustes({ lugar }, true));
  const arvore = new ArvoreNoJogo(() => forja.aj), temploJogo = new TemploNoJogo(), atlasJogo = new AtlasNoJogo();
  const quadro = new AgoraNoJogo(() => forja.aj, (agora) => forja.mudaAjustes({ agora }, true), () => arvore.aberta || temploJogo.aberta || atlasJogo.aberta);
  let v: ReturnType<typeof pob.vigia>;
  const espalha = (evento: string, v: unknown) => [janela, painel.janela, arvore.janela, temploJogo.janela, atlasJogo.janela, quadro.janela].forEach((w) => manda(w, evento, v));
  // o vidro do Windows tem versão clara e escura; a Forja é sempre escura
  nativeTheme.themeSource = 'dark';
  forja.vidro = temVidro();
  nativeTheme.on('updated', () => { const v = temVidro(); if (v !== forja.vidro) { forja.vidro = v; espalha('estado', { vidro: v }); forja.emit('ajustes', forja.aj); } });
  forja.on('muda', (e) => espalha('estado', e));
  forja.on('melhoria', (e) => espalha('melhoria', e));
  forja.on('analise', (e) => espalha('analise', e));
  forja.on('conselho', (e) => espalha('conselho', e));
  const novas = () => novidades(leGuardadas(path.join(__dirname, 'novidades.json')), app.getVersion(), forja.novidadesVistas);
  const versao = new Versao({
    atual: app.getVersion(), repo: projeto((JSON.parse(readFileSync(path.join(app.getAppPath(), 'package.json'), 'utf8')) as { repository?: { url?: string } }).repository?.url),
    tipo: !app.isPackaged ? 'dev' : portatil ? 'portatil' : 'instalada', dir: exeDir, exe: path.basename(app.getPath('exe')), ajudante: exe, usuario: cache, args: process.argv.slice(1),
    avisa: (e) => manda(janela, 'versao', e), anota, sai: () => sai('atualização'),
  });
  const aviso = (titulo: string, texto: string, tom: 'alerta' | 'ganho' | 'perda' | '' = ''): Cena => ({ tipo: 'aviso', titulo, texto, tom });
  forja.on('recado', (tom, texto) => { if (jogo.naFrente && !painel.aberto) void painel.mostra(aviso('Forja', texto, tom as 'alerta')); });

  // ---------- teclas no jogo ----------
  /** Shift e Alt mudam a descrição do item no jogo (comparar, detalhes). Espera soltar, para a foto sair normal. */
  const solta = async (): Promise<void> => {
    const presa = () => apertada(0x10) || apertada(0x12);
    if (!presa()) return;
    for (let i = 0; i < 60 && presa(); i++) await new Promise((r) => setTimeout(r, 20));
    await new Promise((r) => setTimeout(r, 150));
  };
  const foto = async (quer: '' | 'item' | 'preco'): Promise<TelaLida> => {
    await solta();
    const q = jogo.quadro(), a = jogo.area(), m = mouse();
    if (!jogo.naFrente || !q) throw new Error('Coloque o jogo na frente e tente de novo.');
    const t = await olho.pede<TelaLida>('ler', { janela: jogo.janela, mouse: [m.x - q.x, m.y - q.y], ...(a ? { area: [a.x - q.x, a.y - q.y, a.l, a.a] } : {}), quer, idioma: forja.aj.idioma || null, ultimo: forja.b.ultimoIdioma || null }, 20_000);
    if (t.idioma) forja.b.ultimoIdioma = t.idioma;
    return t;
  };
  let icones: Icones | null = null;
  const aprendidos = new IconesAprendidos(path.join(usuario, 'icones-aprendidos.json'));
  /** Os suportes só aparecem como desenho no painel de Habilidades, então a imagem completa o que o texto trouxe. */
  const comSuportes = async (t: TelaLida): Promise<SkillLida[]> => {
    const habilidades = nomesDeHabilidade(), f = t.foto ? { l: t.foto.l, a: t.foto.a, px: Buffer.from(t.foto.px, 'base64') } : null;
    const so = juntaSkills(t.skills, { linhas: t.linhas, habilidades, foto: null, icones: { suportes: [], habilidades: [], vistos: [] }, serve: () => null, atuais: () => [] });
    if (!f) return so;
    const serve = new Map(await Promise.all(so.filter((s) => !s.suporte).map(async (s) => [s.en, new Set(await forja.suportes(s.en).catch(() => []))] as const)));
    return juntaSkills(so, { linhas: [], habilidades, foto: f, recorta: recorte(f), aprendidos: aprendidos.lista(), icones: (icones ??= abreIcones(dados)), serve: (en) => serve.get(en) ?? null, atuais: (en) => forja.suportesDe(en) });
  };
  const duvidas = (t: TelaLida): Duvida[] => (t.item?.campos ?? []).filter((c) => c.certeza <= 1).map((c) => ({ lido: c.lido, texto: c.texto || c.lido }));
  /** O item: primeiro o que a pessoa copiou, que é exato; sem cópia nova, uma foto. */
  type Achado = { texto: string; origem: OrigemItem; ms: number };
  const NADA = 'Nenhum item encontrado embaixo do mouse. Deixe a descrição dele aberta, ou aperte Ctrl+C em cima dele antes da tecla.';
  /** `tela`: devolve a foto quando não há item nela, para quem sabe ler outra coisa. */
  async function item(): Promise<Achado>;
  async function item(tela: true): Promise<Achado | { tela: TelaLida }>;
  async function item(tela?: true): Promise<Achado | { tela: TelaLida }> {
    const t0 = Date.now(), texto = forja.aj.copia ? await copia.pelaTecla() : await copia.novo();
    if (texto) return { texto, origem: { de: 'copiado', duvidas: [] }, ms: Date.now() - t0 };
    const t = await foto(tela ? 'preco' : 'item');
    if (tela && !(t.item?.texto && t.item.base) && t.linhas.length) return { tela: t };
    if (!t.item?.texto) throw new Error(NADA);
    if (!t.item.base) throw new Error('O nome da base não foi encontrado na descrição do item. Afaste o mouse um pouco, para as dicas do jogo não taparem o texto, ou aperte Ctrl+C em cima dele antes da tecla.');
    return { texto: t.item.texto, origem: { de: 'foto', duvidas: duvidas(t) }, ms: t.total_ms };
  }
  /** O que a foto mostra quando não é um item: o painel Runeshape Combinations ou os anúncios do mercado do jogo. */
  const daTela = async (t: TelaLida): Promise<Cena | null> => {
    const lidas = leRunas(t.linhas, t.onde ?? [], nomesDePremio(dados, t.idioma || forja.b.ultimoIdioma, forja.moedas.todosOsNomes()));
    if (lidas?.length) { await forja.mercadoVelho().catch(() => undefined); return { tipo: 'runas', ...(await forja.premios(lidas)) }; }
    const precos = forja.precosDaTela(t.linhas);
    return precos ? { tipo: 'mercado', precos } : null;
  };
  let vez = 0;
  const cena = async (espera: string, f: () => Promise<Cena>): Promise<void> => {
    const n = ++vez, t = setTimeout(() => { if (n === vez) void painel.mostra({ tipo: 'espera', titulo: espera, texto: 'Um instante.' }); }, 180);
    let c: Cena;
    try { c = await f(); } catch (e) { c = aviso(espera, (e as Error).message, 'alerta'); }
    clearTimeout(t);
    if (n === vez) await painel.mostra(c);
  };
  /** Os itens copiados no jogo, o mais novo primeiro. Só na memória: fechou a Forja, acabou. */
  let copiados: ItemCopiado[] = [], idCopia = 0, sobreo = 0;
  /** A pessoa copiou um item no jogo: a resposta aparece sem outra tecla. O que não é item, e o que não deu para ler, não abre nada. */
  const copiou = async (texto: string): Promise<void> => {
    const t0 = Date.now(), n = ++vez, origem: OrigemItem = { de: 'copiado', duvidas: [] };
    const guarda = (r: { comp: Comparacao } | { preco: Preco }): void => { copiados = poeCopia(copiados, { id: ++idCopia, ...resumeCopia(texto, Date.now(), r) }); espalha('copiados', copiados); };
    // Waystone não se veste: o que importa é o perigo dela para esta build
    const mapa = await forja.waystone(texto).catch((e: Error) => { anota(`Waystone copiada sem leitura: ${e.message}`); return null; });
    if (mapa) { if (n === vez && jogo.naFrente) { await painel.mostra({ tipo: 'waystone', aviso: mapa, origem }); sobreo = Date.now(); } return; }
    const comp = forja.perfil ? await forja.compara({ texto }).catch(() => null) : null;
    let c: Cena;
    if (comp?.op.length) { guarda({ comp }); c = { tipo: 'comparar', comp, origem, ms: Date.now() - t0 }; }
    else {
      await forja.mercadoVelho().catch(() => undefined);
      const preco = await forja.preco(texto).catch((e: Error) => { anota(`item copiado sem leitura: ${e.message}`); return null; });
      if (!preco) { if (n === vez && painel.cena?.tipo === 'espera') painel.esconde(); return; }
      guarda({ preco }); c = { tipo: 'preco', preco, origem };
    }
    if (n !== vez || !jogo.naFrente) return;
    await painel.mostra(c); sobreo = Date.now();
  };
  let olhando = false;
  const relogioCopia = setInterval(() => {
    if (!jogo.naFrente || !forja.aj.painel || !forja.aj.aoCopiar) return copia.vigia.naoOlhes();
    // quem abriu sozinho sai sozinho, a menos que o mouse esteja nele
    if (sobreo && painel.aberto && painel.comMouse()) sobreo = Date.now();
    if (sobreo && Date.now() - sobreo > SAI_MS) { sobreo = 0; if (['comparar', 'preco', 'waystone'].includes(painel.cena?.tipo ?? '')) painel.esconde(); }
    if (olhando) return;
    olhando = true;
    void copia.vigia.olha().then((t) => { olhando = false; if (t) void copiou(t); }, () => { olhando = false; });
  }, 120);
  const ABAS = { build: 'geral', gemas: 'gemas', equipamento: 'pecas', estatisticas: 'numeros', mapa: 'mapa' } as const;
  /** Com o console aberto, uma foto por toque: a Forja lê as cartas e as salas e põe os números por cima dele. Sem console na tela, abre o tabuleiro no painel. */
  let salas: IconeSala[] | null = null, lendoTemplo = false;
  const temploTecla = async (): Promise<void> => {
    if (temploJogo.aberta) return temploJogo.fecha();
    if (painel.aberto && painel.cena?.tipo === 'build' && painel.cena.aba === 'templo') { vez++; return painel.esconde(); }
    if (lendoTemplo) return;
    lendoTemplo = true;
    const n = ++vez;
    try {
      // o próprio painel taparia o console
      if (painel.aberto) { painel.esconde(); await new Promise((r) => setTimeout(r, 120)); }
      await solta();
      const q = jogo.quadro(), a = jogo.area(), m = mouse();
      if (!jogo.naFrente || !q || !a) return;
      const f = await olho.pede<{ l: number; a: number; px: string }>('foto', { janela: jogo.janela, area: [a.x - q.x, a.y - q.y, a.l, a.a] }, 20_000);
      const lido = leTemplo({ l: f.l, a: f.a, px: Buffer.from(f.px, 'base64') }, (salas ??= abreIconesTemplo(dados)));
      if (n !== vez) return;
      if (!lido) return void painel.mostra({ tipo: 'build', aba: 'templo' });
      // com o mouse em cima de uma carta ou de uma sala, a descrição dela tapa parte do console
      if (tapado(lido, ((m.x - a.x) * f.l) / a.l, ((m.y - a.y) * f.a) / a.a)) return void painel.mostra(aviso('Vaal Temple', 'Tire o mouse de cima das cartas e das salas e aperte de novo: a descrição tapa o tabuleiro.', 'alerta'));
      espalha('templo', templo.leu(lido));
      if (!lido.cartas.length) return void painel.mostra(aviso('Vaal Temple', 'O tabuleiro foi lido, mas nenhuma carta apareceu. Quando o console der as cartas, aperte de novo.', 'alerta'));
      await temploJogo.abre(templo.marcas(lido, f.l, f.a));
    } catch (e) { if (n === vez) await painel.mostra(aviso('Vaal Temple', (e as Error).message, 'alerta')); }
    finally { lendoTemplo = false; }
  };
  // ---------- Navegação do Atlas ----------
  /** A última leitura. A imagem fica só na memória e é apagada sozinha; nunca vai para o disco nem para a internet. */
  let atlasLido: LeituraAtlas | null = null, atlasImagem: Buffer | null = null, atlasT: NodeJS.Timeout | null = null, lendoAtlas = false, modeloAtlas: ModeloAtlas | null = null, atlasN = 0, atlasPartes: Junto[] = [], atlasDe = '';
  const esqueceImagem = (): void => { if (atlasT) clearTimeout(atlasT); atlasT = null; atlasImagem = null; if (atlasLido?.imagem) { atlasLido = { ...atlasLido, imagem: false }; espalha('atlas', atlasLido); } };
  const leAtlasDe = async (f: Foto): Promise<LeituraAtlas | null> => {
    modeloAtlas ??= JSON.parse(readFileSync(path.join(dados, 'atlas-visao.json'), 'utf8')) as ModeloAtlas;
    const foto = await leFotoAtlas(f, modeloAtlas, path.join(__dirname, 'atlas-obreiro.cjs'));
    if (!foto) return null;
    const conta: Partial<Record<Mecanica, number>> = {}, quando = Math.floor(Date.now() / 1000);
    for (const n of foto.nos) if (n.estado !== 'feito') for (const m of mecanicasDe(n)) conta[m] = (conta[m] ?? 0) + 1;
    atlasImagem = nativeImage.createFromBitmap(Buffer.from(f.px.buffer, f.px.byteOffset, f.px.byteLength), { width: f.l, height: f.a }).toJPEG(82);
    if (atlasT) clearTimeout(atlasT);
    atlasT = setTimeout(esqueceImagem, 15 * 60_000);
    // encaixa nas leituras anteriores deste personagem e liga; o que foi corrigido na tela continua nos mesmos mapas
    const quem = quemFarma(), k = `${quem.personagem}|${quem.liga}`, partes = atlasDe === k ? atlasPartes : atlasJunto.partes(quem), q = junta(partes, foto, quando), c = atlasDe === k && atlasLido ? levaEscolhas(q, atlasLido.pedido, atlasLido.corr) : { pedido: { destino: null }, corr: {} };
    atlasPartes = q.partes; atlasDe = k;
    try { atlasJunto.guarda(quem, q.partes); } catch (e) { console.error('atlas', (e as Error).message); }
    atlasLido = { id: ++atlasN, quando, foto, junto: q.partes[0], lugar: q.lugar, solta: !q.encaixou && partes.length > 0, imagem: true, ...c, vista: { quando, mapas: foto.nos.length, conta } };
    espalha('atlas', atlasLido);
    return atlasLido;
  };
  const SEM_ATLAS = 'Abra o Atlas no Map Device e tente novamente.';
  /** Uma foto por toque, só da janela do jogo. */
  const atlasTecla = async (): Promise<void> => {
    if (atlasJogo.aberta) return atlasJogo.fecha();
    if (lendoAtlas || atlasJogo.fechouAgora) return;
    lendoAtlas = true;
    const n = ++vez;
    try {
      if (painel.aberto) { painel.esconde(); await new Promise((r) => setTimeout(r, 120)); }
      await solta();
      const q = jogo.quadro(), a = jogo.area();
      if (!jogo.naFrente || !q || !a) return;
      const f = await olho.pede<{ l: number; a: number; px: string }>('foto', { janela: jogo.janela, area: [a.x - q.x, a.y - q.y, a.l, a.a] }, 20_000);
      if (f.l < 1000 || f.a < 600) return void painel.mostra(aviso('Navegação do Atlas', 'A janela do jogo está pequena demais para ler o Atlas. Ela precisa de pelo menos 1000 por 600.', 'alerta'));
      const lido = await leAtlasDe({ l: f.l, a: f.a, px: Buffer.from(f.px, 'base64') });
      if (n !== vez) return;
      if (!lido) return void painel.mostra(aviso('Navegação do Atlas', SEM_ATLAS, 'alerta'));
      if (!(await atlasJogo.abre(a)) && jogo.naFrente) void painel.mostra(aviso('Navegação do Atlas', 'O jogo mudou de lugar durante a leitura. Aperte de novo.', 'alerta'));
    } catch (e) { if (n === vez) await painel.mostra(aviso('Navegação do Atlas', (e as Error).message, 'alerta')); }
    finally { lendoAtlas = false; }
  };
  const aperta = (a: Acao): void => {
    sobreo = 0;
    // o teclado estava num campo do painel: volta para o jogo antes, para a cópia e a foto valerem
    if (devolve()) return void setTimeout(() => aperta(a), 80);
    if (a === 'agora') return quadro.alterna();
    if (a === 'templo') { atlasJogo.fecha(); return void temploTecla(); }
    temploJogo.fecha();
    if (a === 'atlas') return void atlasTecla();
    atlasJogo.fecha();
    if (a in ABAS) {
      const aba = ABAS[a as keyof typeof ABAS], c = painel.cena;
      vez++;
      if (painel.aberto && c?.tipo === 'build' && (a === 'build' || c.aba === aba)) return painel.esconde();
      return void painel.mostra({ tipo: 'build', aba });
    }
    switch (a) {
      case 'hideout': return void copia.comando('/hideout').catch((e: Error) => { anota(`hideout: ${e.message}`); if (jogo.naFrente) void painel.mostra(aviso('Ir para o hideout', 'Não foi possível escrever o comando no jogo. Tente de novo.', 'alerta')); });
      case 'painel': vez++; return painel.aberto ? painel.esconde() : void painel.mostra(painel.cena && painel.cena.tipo !== 'espera' ? painel.cena : { tipo: 'build', aba: 'geral' });
      case 'arvore':
        if (!forja.estado().referencia && !forja.estado().minha) return void painel.mostra(aviso('Árvore', 'Carregue a sua build ou uma referência no programa. A árvore mostra os pontos dela por cima da do jogo.', 'alerta'));
        return void arvore.alterna().then(encaixa);
      case 'comparar': return void cena('Comparando a peça', async () => { const i = await item(), w = await forja.waystone(i.texto); if (w) return { tipo: 'waystone', aviso: w, origem: i.origem }; return { tipo: 'comparar', comp: await forja.compara({ texto: i.texto }), origem: i.origem, ms: i.ms }; });
      case 'preco': return void cena('Preço do item', async () => {
        // primeiro o item, enquanto o mouse está nele; a internet só depois
        const i = await item(true);
        await forja.mercadoVelho();
        if (!('tela' in i)) return { tipo: 'preco', preco: await forja.preco(i.texto), origem: i.origem };
        const outra = await daTela(i.tela);
        if (!outra) throw new Error(NADA);
        return outra;
      });
      case 'vestir': return void cena('Pôr na build', async () => {
        const i = await item();
        if (forja.perfil?.jogo) {
          // foto com dúvida não vira dado do personagem: a cópia do jogo é exata
          if (i.origem.duvidas.length) throw new Error('A foto deixou dúvida em algum valor. Aperte Ctrl+C em cima da peça e depois a tecla de novo.');
          const r = await forja.registra(i.texto, undefined, i.origem.de);
          if (r.tipo === 'escolhe') return { tipo: 'registrou', titulo: r.nome, texto: 'Ela serve em mais de um lugar. Escolha onde está:', raw: r.raw, lugares: r.lugares };
          if (r.tipo === 'gema') return r.suporte ? aviso(r.nome, 'Isto é um suporte. Escolha-o na habilidade em que ele está, em Habilidades, na Forja.', 'alerta') : { tipo: 'registrou', titulo: r.nome, texto: 'Habilidade registrada. Os suportes você escolhe em Habilidades, na Forja.', raw: '', lugares: [] };
          return { tipo: 'registrou', titulo: r.nome, texto: `Registrada em ${rotulo(r.slot)}${r.antes && r.antes !== r.nome ? `, no lugar de ${r.antes}` : ''}.`, raw: '', lugares: [] };
        }
        const c = await forja.compara({ texto: i.texto });
        const lugares = c.op.filter((o) => !reserva(o.slot, c.antes.conjunto)).sort((a, b) => a.slot.localeCompare(b.slot)).map((o) => ({ slot: o.slot, atual: o.atual?.nomePt ?? '' })), livres = lugares.filter((l) => !l.atual);
        const certo = lugares.length === 1 ? lugares[0] : livres.length === 1 ? livres[0] : null;
        if (!lugares.length) throw new Error('Essa peça não entra em nenhum espaço da sua build.');
        // leitura com dúvida não vira dado da build sem a pessoa confirmar
        const direto = certo && !i.origem.duvidas.length ? certo : null;
        if (direto) forja.veste(direto.slot, c.raw);
        return { tipo: 'vestir', raw: c.raw, item: c.item, slot: direto?.slot ?? '', antes: direto?.atual ?? '', lugares, origem: i.origem };
      });
      case 'craft': return void cena('O craft já saiu?', async () => {
        if (!forja.aj.meta?.alvos.length) await forja.pronto('');
        const i = await item();
        // numa foto com dúvida, um número errado faria parar ou gastar à toa
        if (i.origem.duvidas.length) throw new Error('A foto deixou dúvida em algum valor. Aperte Ctrl+C em cima da peça e depois a tecla de novo.');
        return { tipo: 'craft', aviso: await forja.pronto(i.texto), origem: i.origem };
      });
      case 'melhorar': return void cena('O que melhorar', async () => {
        const i = await item(), c = await forja.compara({ texto: i.texto }), slot = (c.op.find((o) => !reserva(o.slot, c.antes.conjunto)) ?? c.op[0])?.slot;
        if (!slot) throw new Error('Essa peça não entra em nenhum espaço da sua build.');
        return { tipo: 'melhorar', slot, atual: (await forja.atual(slot)).info, analise: await forja.analisa({ slot, nivel: c.nivelPersonagem, completa: false }) };
      });
      case 'ler': return void cena('Lendo a tela', async () => {
        const t = await foto('');
        if (t.painel === 'item' && t.item) return { tipo: 'comparar', comp: await forja.compara({ texto: t.item.texto }), origem: { de: 'foto', duvidas: duvidas(t) }, ms: t.total_ms };
        const outra = await daTela(t);
        if (outra) return outra;
        const skills = t.painel === 'skills' ? await comSuportes(t) : t.skills;
        if (skills.length) return { tipo: 'skills', skills, rage: await forja.identifica(t.skills).catch((e: Error) => { console.error('rage', e.message); return null; }) };
        if (Object.keys(t.ficha).length) return { tipo: 'ficha', ficha: t.ficha };
        throw new Error('Nenhum item, habilidade ou ficha de personagem foi reconhecido nesta tela. Abra um deles e aperte de novo.');
      });
    }
  };
  /** Uma foto por toque, da tecla ou do botão, para pôr o desenho no lugar e no zoom da árvore do jogo. A foto não sai da memória. */
  let encaixando = false;
  async function encaixa(): Promise<void> {
    const q = jogo.quadro(), a = jogo.area();
    if (encaixando || !arvore.aberta || !q || !a) return;
    encaixando = true;
    manda(arvore.janela, 'arvore', { encaixe: 'procura' });
    let r: { achou: { escala: number; x: number; y: number } | null } = { achou: null };
    try { r = await olho.pede('encaixa', { janela: jogo.janela, area: [a.x - q.x, a.y - q.y, a.l, a.a] }, 20_000); } catch (e) { console.error('encaixe', (e as Error).message); }
    encaixando = false;
    const b = arvore.janela?.getBounds(), k = b ? b.height / a.a : 1;
    manda(arvore.janela, 'arvore', { encaixe: r.achou ? { escala: r.achou.escala, x: r.achou.x * k, y: r.achou.y * k } : 'nada' });
  }
  const teclas = new Teclas(aperta, exe);

  // ---------- jogo na frente ----------
  const registro = new RegistroJogo((l) => forja.subiram(l), (ok) => {
    if (ok === forja.registro.ok && forja.registro.texto) return;
    forja.registro = { ...forja.registro, ok, texto: ok ? 'Acompanhando o nível pelo registro do jogo.' : 'Não foi possível abrir o registro do jogo.' };
    espalha('estado', { registro: forja.registro });
  }, () => void forja.segueRegistro());
  const registroLiga = async (): Promise<void> => {
    if (!forja.aj.registro) { registro.desliga(); return; }
    const a = nomeValido(forja.aj.registroArquivo) ? forja.aj.registroArquivo : await acha(jogo.pasta);
    if (a && jogo.naFrente && forja.aj.registro) registro.liga(a);
  };
  const moedas = forja.moedas;
  const infoDados = (): InfoDados => ({ pasta: semNome(usuario), junto: usuario === cache && !process.env['FORJA_USUARIO'], aviso: mudou?.erro ?? '', copias: forja.copias() });
  void mudou?.depois();
  setTimeout(() => forja.copiaSozinha(), 8000);
  forja.on('moedas', (p) => espalha('moedas', p));
  // a troca oficial publica uma lista por hora: a Forja busca a nova quando a hora fecha, ao abrir e quando o PC volta de dormir
  if (!process.env['FORJA_SEM_PRECOS']) { void forja.mercadoVelho().then(() => moedas.comeca()); powerMonitor.on('resume', () => moedas.comeca()); }
  // ---------- mapas ----------
  const mapas = new Mapas(dados, usuario), regMapas = new RegistroMapas(), templo = new TemploSalvo(dados, usuario), farming = new Farming(usuario), atlasJunto = new AtlasJunto(usuario);
  const quemFarma = () => ({ personagem: forja.perfil?.id ?? '', nome: forja.perfil?.nome ?? '', liga: forja.ligaAtual(), farm: forja.aj.farm.id });
  const avisaFarming = (): void => { espalha('farming', farming.estado(quemFarma())); };
  let farmava = '';
  forja.on('muda', () => { const k = JSON.stringify(quemFarma()); if (k !== farmava) { farmava = k; avisaFarming(); } });
  forja.on('ajustes', avisaFarming);
  let lendoMapas: Promise<void> | null = null, textoMapas = '';
  // a janela do jogo só é vista quando passa pela frente: até lá, registro escrito há pouco também diz que ele está aberto
  let vista = false, estava = false;
  const jogoAberto = (): boolean => (estava = jogo.janela !== 0 || (!vista && Date.now() / 1000 - regMapas.visto < 15 * 60));
  const estadoMapas = () => mapas.estado(textoMapas ? null : regMapas, textoMapas, jogoAberto(), forja.aj.farm, forja.aj.quer);
  /** Só com a leitura do registro ligada em Ajustes. */
  const olhaMapas = (): Promise<void> => (lendoMapas ??= (async () => {
    const antes = textoMapas, onde = regMapas.area?.t, quem = regMapas.eu?.t;
    let mudou = mapas.carrega();
    if (!forja.aj.registro) textoMapas = 'desligado';
    else try {
      const a = await forja.arquivoLog();
      if (a) { mudou = (await regMapas.segue(a)) || mudou; textoMapas = ''; } else textoMapas = 'O registro do jogo não foi encontrado. Escolha o Client.txt em Ajustes.';
    } catch (e) { textoMapas = `Não foi possível ler o registro do jogo: ${(e as Error).message}`; }
    if (mudou || antes !== textoMapas) espalha('mapas', estadoMapas());
    if (mudou || antes !== textoMapas || onde !== regMapas.area?.t || quem !== regMapas.eu?.t) avisaContexto();
  })().finally(() => { lendoMapas = null; }));
  // ---------- o que se sabe do jogo ----------
  const areas = JSON.parse(readFileSync(path.join(dados, 'mapas', 'campanha.json'), 'utf8')) as Areas;
  const veContexto = (): Contexto => {
    const p = forja.perfil, m = forja.b.mercado, q = jogo.janela ? jogo.area() : null, f = forja.estado();
    return contexto({
      aberto: jogoAberto(), vista: jogo.janela !== 0, naFrente: jogo.naFrente, janela: q ? { l: q.l, a: q.a } : null, logTexto: !forja.aj.registro ? 'Desligado em Ajustes.' : textoMapas || 'Ainda não lido.',
      log: !forja.aj.registro || textoMapas || !regMapas.visto ? null : { erro: '', pt: regMapas.pt, sabeIdioma: regMapas.sabeIdioma, area: regMapas.area && { ...regMapas.area, t: regMapas.area.t * 1000 }, eu: regMapas.eu && { ...regMapas.eu, t: regMapas.eu.t * 1000 }, mapa: !!regMapas.aqui },
      build: p && { nome: p.nome, personagem: p.origem.tipo === 'jogo' ? p.origem.ref : '', classe: f.resumo?.classe ?? '', asc: f.resumo?.asc ?? '', nivel: p.nivel ?? f.resumo?.nivel ?? 0 },
      guia: f.referencia?.nome ?? '', liga: m || forja.aj.liga ? { nome: forja.ligaAtual(), escolhida: !!forja.aj.liga } : null, painel: forja.aj.painel, teclasRuins: forja.teclasRuins.length,
    }, areas, mapas.nomesDasAreas());
  };
  let ctxAntes = '', ctxT: NodeJS.Timeout | null = null;
  /** Chamado quando algum sinal muda, nunca de tempos em tempos. Vários juntos viram um aviso só, e nada é mandado se nada mudou. */
  const avisaContexto = (): void => { ctxT ??= setTimeout(() => { ctxT = null; const c = veContexto(), k = JSON.stringify([c.campos, c.partes]); if (k !== ctxAntes) { ctxAntes = k; espalha('contexto', c); } }, 150); };
  // sozinho, só com o jogo na frente; fora disso, quando a pessoa abre uma das telas ou muda o ajuste
  const relogioMapas = setInterval(() => { if (jogo.naFrente || forja.aj.registro === (textoMapas === 'desligado')) void olhaMapas(); }, 2000);
  // um patch não espera versão nova: as regras de farm e a ordem do Atlas são conferidas ao abrir e a cada seis horas
  const regras = (): void => { if (forja.aj.versaoNova) void buscaRegras(dados, usuario).then((l) => { if (l.length) { anota(`regras novas: ${l.join(', ')}`); if (mapas.carrega()) espalha('mapas', estadoMapas()); } }, () => undefined); };
  const relogioRegras = setInterval(regras, 6 * 3600_000);
  setTimeout(regras, 15_000);
  let soltar: NodeJS.Timeout | null = null;
  const frente = (sim: boolean): void => {
    forja.jogoEstado = { aberto: jogo.janela !== 0, estorvo: sim ? jogo.estorvo() : '' };
    vista ||= jogo.janela !== 0;
    if (estava !== jogoAberto() && forja.aj.registro) espalha('mapas', estadoMapas());
    if (sim) {
      if (soltar) clearTimeout(soltar);
      if (forja.aj.registro) void forja.segueRegistro();
      forja.teclasRuins = teclas.prende(forja.aj.teclas, forja.aj.segura ? jogo.janela : 0);
      copia.jaVisto();
      void painel.prepara();
      void forja.atualizaSozinho();
      void registroLiga();
    } else {
      teclas.solta();
      registro.desliga();
      // sem o jogo aberto, o painel não ocupa memória
      if (!jogo.janela) soltar = setTimeout(() => { if (jogo.janela) return; arvore.fecha(); temploJogo.fecha(); atlasJogo.fecha(); quadro.fechouJogo(); if (!painel.teste) painel.destroi(); }, 5000);
    }
    if (!sim && painel.aberto && jogo.devolveuAgora()) anota(`o painel saiu da frente logo depois de usado, para ${jogo.saiuPara}`);
    painel.frente(sim);
    arvore.frente(sim);
    void quadro.confere();
    if (!sim) { temploJogo.fecha(); atlasJogo.fecha(); }
    if (!sim && !painel.aberto) jogo.segue(false);
    espalha('estado', { jogo: forja.jogoEstado, teclasRuins: forja.teclasRuins });
    avisaContexto();
  };
  forja.on('muda', avisaContexto);
  jogo.on('frente', frente);
  jogo.on('andou', () => { painel.acompanha(); arvore.acompanha(); temploJogo.acompanha(); atlasJogo.acompanha(); quadro.acompanha(); });
  const escuta = () => { if (forja.aj.painel) jogo.liga(); else { jogo.desliga(); painel.destroi(); arvore.fecha(); temploJogo.fecha(); atlasJogo.fecha(); quadro.fechouJogo(); } };
  forja.on('ajustes', () => {
    avisaContexto();
    ociosa();
    escuta();
    if (jogo.naFrente) { forja.teclasRuins = teclas.prende(forja.aj.teclas, forja.aj.segura ? jogo.janela : 0); espalha('estado', { teclasRuins: forja.teclasRuins }); void registroLiga(); }
    painel.reve();
    void quadro.confere();
    if (janela) poeVidro(janela, forja.aj.aparencia, 'janela');
  });

  // ---------- pedidos das telas ----------
  const mercado = (url: string, mais = false, so = false, porPreco = false): Promise<void> => (forja.aj.mercadoEm === 'navegador' ? abreSite(url) : abreMercado(url, jogo.naFrente || (painel.aberto && !painel.teste), (u) => void abreSite(u).catch(() => undefined), mais, so, porPreco));
  /** O que fazer com os anúncios copiados na janela do mercado: depende de onde a pesquisa saiu. */
  let destino: { para: 'melhorar' | 'preco' | 'trader'; slot: string; url: string; painel: boolean; so: boolean } = { para: 'melhorar', slot: '', url: '', painel: false, so: false };
  /** Do site de volta para onde a pesquisa começou: o painel no jogo ou a janela da Forja. */
  const mostraResultado = (): void => { if (destino.painel) { escondeMercado(); jogo.volta(); return; } if (destino.para === 'preco' || destino.so) escondeMercado(); volta(); if (destino.para !== 'preco') manda(janela, 'rota', 'melhorar'); };
  quandoTrazer(() => { if (destino.para === 'preco' || destino.so) mostraResultado(); });
  const leva = async (t: string): Promise<string> => {
    if (destino.para === 'trader') { const { novos, r } = await forja.trader!.recebe(t); return r.total === 0 ? 'Nenhum anúncio com estas opções' : `${novos === 1 ? '1 anúncio novo levado' : `${novos} anúncios novos levados`} para a Forja`; }
    if (destino.para === 'preco') { const r = await forja.precosCopiados(t, pesquisaAberta() || destino.url); espalha('anuncios', r); return r.itens.length ? `${r.entraram === 1 ? '1 anúncio novo levado' : `${r.entraram} anúncios novos levados`} para a Forja` : r.total === 0 ? 'Nenhum anúncio com estes filtros' : 'Nenhum destes anúncios tem preço'; }
    if (semNenhum(t)) throw new Error('Nenhum anúncio com estes filtros. Tire um atributo obrigatório, baixe o valor mínimo ou aumente o preço.');
    const r = await forja.melhorias.avalia(t, destino.slot);
    return `${r.novos === 1 ? '1 peça nova' : `${r.novos} peças novas`} na Forja${r.achados > r.novos ? `, ${r.achados - r.novos} já estavam lá` : ''}${r.semOrdem ? '. Para as melhores, clique em "Sum" num anúncio e traga de novo' : ''}`;
  };
  quandoLer(leva);
  quandoAndar((m) => { if (destino.para === 'trader') forja.trader?.marca(m); else if (destino.para === 'melhorar') manda(janela, 'busca', m); else espalha('busca', m); });
  quandoCopiar(async () => {
    // o navegador põe o texto na área de transferência depois da tecla, e uma página grande demora
    const era = copia.vezAgora();
    for (let i = 0; i < 40 && copia.vezAgora() === era; i++) await new Promise((r) => setTimeout(r, 50));
    if (copia.vezAgora() === era) return '';
    await new Promise((r) => setTimeout(r, 40));
    const t = await copia.pagina();
    copia.jaVisto();
    if (!t) return '';
    return leva(t);
  });
  forja.ligaTrader(mercadoPob, async (url, mais) => {
    destino = { para: 'trader', slot: '', url, painel: false, so: forja.aj.trazSo };
    await mercado(url, mais, forja.aj.trazSo);
  }, (m) => manda(janela, 'trader', m));
  const trader = () => forja.trader!;
  liga({
    estado: () => forja.estado(),
    'build.importa': ({ texto }) => forja.importa(texto, (u) => pagina(u, janela)),
    'build.fase': ({ i }) => forja.importaFase(i),
    'build.arquivos': () => { v.tenta(); return pob.builds(forja.pastaPob); },
    'build.arquivo': ({ caminho }) => forja.usaArquivo(caminho),
    'build.escolhe': ({ id }) => forja.escolhe(id),
    'build.apaga': ({ id }) => forja.apaga(id),
    'build.renomeia': ({ id, nome }) => forja.renomeia(id, nome),
    'build.atualiza': () => forja.atualiza(),
    'build.desfaz': () => forja.desfaz(),
    'build.ajusta': (a) => forja.ajusta(a),
    'build.tela': (a) => forja.doPainel(a),
    'build.extras': () => forja.extrasDano(),
    'build.conjunto': ({ tipo, i }) => forja.conjunto(tipo, i),
    'build.veste': ({ slot, raw }) => forja.veste(slot, raw),
    'build.larga': ({ slot }) => forja.larga(slot),
    'build.codigo': () => forja.codigo(),
    'build.liga': ({ caminho }) => forja.ligaPob(caminho),
    'build.naoLiga': ({ caminho }) => forja.naoLigaPob(caminho),
    'jogo.esquece': () => forja.esqueceSoltos(),
    'jogo.acha': () => forja.achaPersonagens(),
    'jogo.cria': ({ nome }) => forja.criaDoJogo(nome),
    'jogo.criaMao': (a) => forja.criaMao(a),
    'jogo.extras': () => forja.extras(),
    'jogo.muda': (a) => forja.mudaExtras(a),
    'jogo.registra': ({ texto, slot }) => forja.registra(texto, slot),
    'jogo.skills': ({ skills }) => forja.poeSkills(skills),
    'jogo.ponto': ({ no, conjunto }) => forja.ponto(no, conjunto),
    'jogo.partes': ({ en }) => forja.partes(en),
    'jogo.suportes': ({ en }) => forja.suportes(en),
    'gemas.lista': () => forja.gemas(),
    'copia': async ({ texto }) => { await copia.poe(texto); return null; },
    'ref.importa': ({ texto }) => forja.importaRef(texto, (u) => pagina(u, janela)),
    'ref.escolhe': ({ id }) => forja.escolheRef(id),
    'ref.fase': ({ i }) => forja.fase(i),
    'ref.apaga': ({ id }) => forja.apagaRef(id),
    'ref.calcula': () => forja.calculaRef(),
    'ref.usa': () => forja.usaRef(),
    'item.compara': (a) => forja.compara(a),
    'item.atual': ({ slot }) => forja.atual(slot),
    'item.linhas': ({ slot, raw }) => forja.linhas(slot, raw),
    'item.copiado': () => copia.pagina(),
    'item.copiados': () => copiados,
    'item.limpaCopiados': () => { copiados = []; espalha('copiados', copiados); return null; },
    'runas.ve': ({ slot, runas }) => forja.runas(slot, runas),
    'runas.mede': ({ slot, runas, i }) => forja.rendeRunas(slot, runas, i),
    'suportes.ve': ({ alvo, suportes, de }) => forja.trocaSuportes(alvo, suportes, de),
    'suportes.mede': ({ alvo, suportes, i, de }) => forja.rendeSuportes(alvo, suportes, i, de),
    'suportes.usa': ({ alvo, suportes }) => forja.usaSuportes(alvo, suportes),
    'item.craft': ({ raw }) => forja.craft(raw),
    'item.waystone': ({ texto }) => forja.waystone(texto),
    'craft.pronto': ({ texto }) => forja.pronto(texto),
    'item.cabe': (a) => forja.cabe(a),
    'melhora.passos': () => forja.passos(),
    'melhora.compras': async (a) => { await forja.mercadoVelho(); return forja.compras(a); },
    'melhora.ordem': async ({ fixo }) => { await forja.mercadoVelho().catch(() => undefined); await olhaMapas(); return forja.ordemTroca(estadoMapas(), fixo); },
    'melhora.analisa': (a) => forja.analisa(a),
    'conselho.monta': (a) => forja.conselho(a),
    'conselho.compensa': (a) => forja.compensa(a),
    'conselho.para': () => forja.paraConselho(),
    'melhora.minhas': ({ slot }) => forja.minhas(slot),
    'melhora.filtros': ({ filtros }) => forja.filtros(filtros),
    'melhora.avalia': ({ texto, slot }) => forja.melhorias.avalia(texto, slot),
    'melhora.estado': () => forja.melhorias.estado(),
    'melhora.refaz': () => forja.melhorias.refaz(),
    'melhora.cancela': () => forja.paraAnalise(),
    'melhora.para': () => { forja.paraAnalise(); forja.melhorias.para(); },
    'melhora.tira': ({ id }) => forja.melhorias.tira(id),
    'trader.abre': async () => { await forja.mercadoVelho(); return trader().abre(); },
    'trader.opcoes': ({ linha, tipoJoia }) => trader().opcoes(linha, tipoJoia),
    'trader.ajusta': (a) => trader().ajusta(a),
    'trader.busca': ({ linha, valores }) => trader().busca(linha, valores),
    'trader.mais': ({ linha }) => trader().mais(linha),
    'trader.refina': ({ linha }) => trader().refina(linha),
    'trader.cola': async ({ linha }) => (await trader().recebe(await copia.pagina(), linha)).r,
    'trader.site': ({ linha }) => { const url = trader().url(linha); destino = { para: 'trader', slot: '', url, painel: false, so: false }; return mercado(url); },
    'trader.peca': ({ linha, id }) => forja.pecaDoTrader(linha, id),
    'trader.tira': ({ linha }) => trader().tira(linha),
    'trader.para': () => { trader().para(); paraMercado(); return null; },
    'preco.anuncios': ({ texto, link }) => forja.precosCopiados(texto, link),
    'jogo.contexto': async () => { if (forja.aj.registro) await olhaMapas(); return veContexto(); },
    'preco.guardados': ({ link }) => forja.guardados(link),
    'preco.esquece': ({ link }) => { forja.esquecePreco(link); return null; },
    'preco.vigia': (a) => { forja.vigia(a); return null; },
    'preco.larga': ({ id }) => { forja.largaVigia(id); return null; },
    'preco.consulta': async ({ texto }) => { await forja.mercadoVelho(); return forja.preco(texto); },
    'preco.link': (a) => forja.precoLink(a),
    'mercado.atualiza': () => forja.mercado(),
    'historico.lista': () => forja.b.historico,
    'historico.guarda': ({ raw, slot, preco }) => forja.guarda(raw, slot, preco),
    'historico.favorita': ({ id }) => forja.favorita(id),
    'historico.apaga': ({ id }) => forja.apagaHistorico(id),
    'leitura.aprende': ({ en, amostra }) => { if (!gemaDe(en).suporte) throw new Error('Isto não é um suporte.'); aprendidos.aprende(en, amostra); },
    'leitura.skills': ({ skills }) => forja.aplicaSkills(skills),
    'leitura.nivel': ({ nivel }) => forja.ajusta({ nivel }),
    'leitura.atributos': (a) => forja.descobreAtributos(a),
    'ajustes.muda': (a) => { forja.mudaAjustes(a); if (a.farm || a.quer) espalha('mapas', estadoMapas()); },
    'ajustes.registro': async () => {
      const r = await dialog.showOpenDialog(janela!, { title: 'Escolha o Client.txt do jogo', properties: ['openFile'], filters: [{ name: 'Registro do jogo', extensions: ['txt'] }] });
      const a = r.filePaths[0] ?? '';
      if (a && !nomeValido(a)) throw new Error('O arquivo precisa ser o Client.txt da pasta logs do jogo.');
      if (a) forja.mudaAjustes({ registroArquivo: a });
      return { arquivo: forja.aj.registroArquivo };
    },
    'ajustes.pastaPob': async () => {
      const r = await dialog.showOpenDialog(janela!, { title: 'Escolha a pasta de builds do Path of Building', defaultPath: forja.pastaPob, properties: ['openDirectory'] });
      if (r.filePaths[0]) { forja.mudaAjustes({ pastaPob: r.filePaths[0] }); v.close(); v = pob.vigia(forja.pastaPob, (a) => void forja.arquivoMudou(a)); void forja.verifica(); }
      return { pasta: forja.pastaPob };
    },
    'motor.para': () => forja.para(),
    abre: ({ url }) => abreSite(url),
    'mercado.abre': ({ url, para, slot, fora, mais, vejo, porPreco }) => { if (fora) return abreSite(url); const so = forja.aj.trazSo && !vejo; destino = { para: para ?? 'preco', slot: slot ?? '', url, painel: painel.aberto && !painel.teste, so }; return mercado(url, mais, so, porPreco); },
    'mercado.peca': async ({ raw, slot, para }) => {
      const { url, nome } = await forja.linkDaPeca(raw), cima = jogo.naFrente || (painel.aberto && !painel.teste);
      if (forja.aj.mercadoEm === 'navegador') return abreSite(url);
      destino = { para, slot: slot ?? '', url, painel: painel.aberto && !painel.teste, so: false };
      return abreMercado(url, cima, (u) => void abreSite(u).catch(() => undefined), false, false, false, `${nome ? `Procure por ${nome}` : 'Só a peça escolhida'}. Se ela não estiver na lista, já foi vendida ou saiu do mercado.`);
    },
    'mercado.entra': () => { destino = { ...destino, slot: '', so: false }; return mercado(`https://pathofexile2.com/trade/search/poe2/${encodeURIComponent(forja.ligaAtual())}`); },
    'mercado.barra': () => barraMercado(),
    'mercado.traz': () => traz(),
    'mercado.ver': () => mostraResultado(),
    'mercado.anda': ({ o }) => andaMercado(o),
    'mercado.esquece': () => esqueceMercado(),
    'gema.texto': ({ nome }) => textoDaGema(dados, nome),
    'imagens.info': () => imagens.info(),
    'imagens.atualiza': () => imagens.atualiza(),
    'imagens.limpa': () => imagens.limpa(),
    'arvore.dados': async () => { const d = forja.arvore(); await imagens.marca(d.nos).catch((e: Error) => console.error('imagens', e.message)); setTimeout(() => forja.soltaArvore(), 5000); return d; },
    'arvore.fecha': () => arvore.fecha(),
    'arvore.encaixa': () => encaixa(),
    'arvore.areas': ({ areas }) => arvore.marcaAreas(areas),
    'agora.tira': () => quadro.tira(),
    'agora.mede': ({ a, areas }) => quadro.mede(a, areas),
    'painel.mostra': ({ acao }) => { if (jogo.naFrente) return aperta(acao); painel.teste = true; void painel.mostra({ tipo: 'build', aba: ABAS[acao as keyof typeof ABAS] ?? 'geral' }); },
    'painel.teclado': ({ onde, o }) => (o === 'pega' ? pega(onde === 'painel' ? painel.janela : arvore.janela) : devolve()),
    'painel.fecha': () => { vez++; painel.esconde(); },
    'painel.altura': ({ a }) => painel.ajustaAltura(a),
    'painel.cena': () => painel.cena,
    'versao.estado': () => versao.estado(),
    'versao.procura': () => versao.procura(),
    'versao.instala': () => versao.instala(),
    'novidades': () => novas(),
    'novidades.vista': () => { forja.viuNovidades(); return novas(); },
    'janela.faz': ({ o }) => { if (o === 'fecha') { motivo = 'X da janela'; janela?.close(); } else if (o === 'minimiza') janela?.minimize(); else if (janela?.isMaximized()) janela.unmaximize(); else janela?.maximize(); },
    'janela.abre': ({ rota }) => { volta(); manda(janela, 'rota', rota); },
    'craft.bases': () => forja.basesDeCraft(),
    'craft.caminhos': async (a) => { await forja.mercadoVelho(); return forja.caminhos(a); },
    'mapas.estado': async () => { await olhaMapas(); return estadoMapas(); },
    'mapas.arvore': () => mapas.arvore(),
    'mapas.farms': () => mapas.farms(),
    'mapas.passos': () => mapas.guiasPassos(),
    'mapas.estrategias': () => mapas.estrategias(),
    'farming.estado': () => farming.estado(quemFarma()),
    'farming.anda': ({ farm, nivel, o, id }) => { farming.anda(quemFarma(), mapas.guiasPassos(), farm, nivel, o, id); if (o === 'comeca' && (forja.aj.farm.id !== farm || forja.aj.farm.nivel !== nivel)) forja.mudaAjustes({ farm: { id: farm, nivel } }); avisaFarming(); },
    'farming.faz': (a) => { farming.faz(a); if (a.fixa) quadro.chama(); avisaFarming(); },
    'farming.sessao': (p) => { farming.sessao(quemFarma(), p); avisaFarming(); },
    'atlas.estado': () => atlasLido,
    'atlas.imagem': () => (atlasImagem ? { url: `data:image/jpeg;base64,${atlasImagem.toString('base64')}` } : null),
    'atlas.ajusta': ({ pedido, corr }) => { if (!atlasLido) throw new Error('Leia o Atlas antes.'); atlasLido = { ...atlasLido, pedido, corr }; espalha('atlas', atlasLido); },
    'atlas.perfil': (p) => { farming.guardaNav(quemFarma(), p); avisaFarming(); },
    'atlas.vista': (v) => { farming.guardaVista(v); avisaFarming(); },
    'atlas.mede': ({ areas }) => atlasJogo.mede(areas),
    'atlas.denovo': () => { atlasJogo.fecha(); void atlasTecla(); },
    'atlas.tira': () => atlasJogo.fecha(),
    'atlas.esquece': () => { esqueceImagem(); atlasLido = null; atlasPartes = []; atlasDe = ''; atlasJunto.guarda(quemFarma(), []); atlasJogo.fecha(); espalha('atlas', null); },
    'atlas.le': async ({ de }) => {
      if (lendoAtlas) throw new Error('A leitura anterior ainda não terminou.');
      lendoAtlas = true;
      try {
        let f: Foto | null = null;
        if (de === 'copiada') { f = await copia.imagem(); if (!f) throw new Error('Não há um print copiado. No jogo, com o Atlas aberto, aperte Windows + Shift + S, marque a tela inteira e volte aqui.'); }
        else {
          // no desenvolvimento, a janela de escolher arquivo não abre sozinha: o teste diz qual é
          const lista = app.isPackaged ? [] : (process.env['FORJA_ATLAS_TESTE'] ?? '').split(';').filter(Boolean), teste = lista[atlasN % Math.max(1, lista.length)] ?? '';
          const r = teste ? { canceled: false, filePaths: [teste] } : await dialog.showOpenDialog(janela!, { title: 'Abrir uma imagem do Atlas', properties: ['openFile'], filters: [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg'] }] });
          if (r.canceled || !r.filePaths[0]) return null;
          const i = nativeImage.createFromPath(r.filePaths[0]), t = i.getSize();
          if (!t.width || t.width > 8000 || t.height > 5000) throw new Error('Esta imagem não pôde ser aberta. Use PNG ou JPG, de até 8000 por 5000.');
          f = { l: t.width, a: t.height, px: i.toBitmap() };
        }
        if (f.l < 1000 || f.a < 600) throw new Error('A imagem é pequena demais. Ela precisa mostrar a tela inteira do jogo, com pelo menos 1000 por 600.');
        const lido = await leAtlasDe(f);
        if (!lido) throw new Error('O Atlas não foi encontrado nesta imagem. Ela precisa mostrar a tela inteira do jogo, com o Atlas aberto.');
        return { mapas: lido.foto.nos.length };
      } finally { lendoAtlas = false; }
    },
    'mapas.tablet': ({ farm, nivel, i }) => {
      const t = mapas.escolha({ id: farm, nivel })?.versao.tablets[i];
      if (!t) throw new Error('Este Tablet saiu do guia. Abra Escolher o farm de novo.');
      const url = tabletNaLoja(forja.ligaAtual(), t, forja.cotacao());
      destino = { para: 'preco', slot: '', url, painel: false, so: false };
      return mercado(url);
    },
    'mapas.ponto': ({ nos, tem }) => { mapas.ponto(nos, tem); espalha('mapas', estadoMapas()); },
    'mapas.passo': ({ chave, feito }) => { mapas.passo(chave, feito); espalha('mapas', estadoMapas()); },
    'mapas.marca': ({ id }) => { mapas.marca(id); espalha('mapas', estadoMapas()); },
    'genesis.arvore': () => mapas.genesis.arvore(),
    'genesis.muda': ({ foco, no, fonte }) => { if (foco) mapas.genesis.foco(foco); if (no) mapas.genesis.marcaNo(no); if (fonte) mapas.genesis.marcaFonte(fonte); espalha('mapas', estadoMapas()); },
    'templo.abre': () => templo.abre(),
    'templo.guarda': (e) => { templo.guarda(e); espalha('templo', e); },
    'templo.print': async () => {
      const f = await copia.imagem();
      if (!f) throw new Error('Não há um print copiado. No jogo, com o console aberto, aperte Windows + Shift + S, marque a tela e cole aqui.');
      const lido = leTemplo(f, (salas ??= abreIconesTemplo(dados)));
      if (!lido) throw new Error('O console do Vaal Temple não foi encontrado nesta imagem. O print precisa mostrar o tabuleiro inteiro, até a Atziri, e a coluna das cartas à esquerda.');
      const e = templo.leu(lido);
      espalha('templo', e);
      return { salas: Object.keys(e.casas).length, cartas: e.cartas.length, duvidas: lido.duvidas };
    },
    'templo.marcas': () => temploJogo.marcas,
    'unicos.lista': ({ novo }) => forja.unicos(novo),
    'dados.info': () => infoDados(),
    'dados.abre': async () => { const e = await shell.openPath(usuario); if (e) throw new Error('O Windows não abriu a pasta dos dados.'); },
    'dados.copia': () => { forja.copia(); return infoDados(); },
    'dados.restaura': ({ arquivo }) => { forja.restaura(arquivo); anota('cópia de segurança restaurada'); app.relaunch({ args: process.argv.slice(1).filter((x) => x !== '--oculta') }); setTimeout(() => sai('cópia restaurada'), 300); },
    'dados.exporta': async ({ ids }) => {
      const { dados: d, quantos } = forja.exporta(ids), nome = quantos === 1 ? forja.b.perfis.find((x) => !ids.length || ids.includes(x.id))!.nome.replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').trim() || 'Personagem' : 'Personagens da Forja';
      const r = await dialog.showSaveDialog(janela!, { title: 'Exportar personagens', defaultPath: path.join(app.getPath('documents'), `${nome}.forja`), filters: [{ name: 'Personagens da Forja', extensions: ['forja'] }] });
      if (r.canceled || !r.filePath) return { salvo: false, quantos };
      gravaBytes(r.filePath, d);
      return { salvo: true, quantos };
    },
    'dados.importa': async () => {
      const r = await dialog.showOpenDialog(janela!, { title: 'Importar personagens', properties: ['openFile'], filters: [{ name: 'Personagens da Forja', extensions: ['forja'] }] }), a = r.filePaths[0];
      if (!a) return { nomes: [], tinha: 0, desistiu: true };
      if (statSync(a).size > 30_000_000) throw new Error('Este arquivo é grande demais para ser da Forja.');
      return { ...forja.importaArquivo(readFileSync(a)), desistiu: false };
    },
    'moedas.estado': () => moedas.estado(),
    'moedas.atualiza': () => moedas.atualiza(),
    'moedas.favorita': ({ nome, sim }) => moedas.favorita(nome, sim),
    'moedas.efeito': ({ nome }) => moedas.efeito(nome),
  });

  /** O monitor em que ela estava pode ter sido desligado. */
  const naTela = (w: BrowserWindow): void => {
    const b = w.getBounds(), ve = screen.getAllDisplays().some(({ workArea: t }) => Math.min(b.x + b.width, t.x + t.width) - Math.max(b.x, t.x) > 120 && b.y >= t.y - 20 && b.y < t.y + t.height - 60);
    if (!ve) w.center();
  };
  const oculta = process.argv.includes('--oculta');
  /** Por que está fechando; vazio é o Windows quem pediu, como no Alt+F4. */
  let motivo = '', saindo = false, quedas: number[] = [];
  const volta = (): void => { if (!janela) return; if (janela.isMinimized()) janela.restore(); naTela(janela); janela.show(); janela.focus(); };
  const sai = (por: string): void => { motivo = por; saindo = true; app.quit(); };
  janela = criaPrincipal(oculta, forja.aj.aparencia, forja.aj.animar);
  anota(`abriu, versão ${app.getVersion()}`);
  janela.on('close', (e) => {
    const por = motivo || 'Alt+F4 ou pedido do Windows';
    motivo = '';
    // sem os painéis no jogo não há o que continuar rodando
    if (saindo || (oculta && !process.env['FORJA_BANDEJA']) || forja.aj.aoFechar === 'sair' || !forja.aj.painel) { saindo = true; anota(`fechou: ${por}`); return; }
    e.preventDefault();
    janela?.hide();
    bandeja(volta, () => sai('Sair, no ícone perto do relógio'));
    anota(`janela guardada perto do relógio: ${por}`);
    if (!forja.b.avisouBandeja) { forja.b.avisouBandeja = true; forja.marca(); avisaBandeja(); }
  });
  janela.on('focus', () => { v.tenta(); void forja.verifica(); });
  janela.on('closed', () => { janela = null; fechaMercado(); app.quit(); });
  janela.on('session-end', () => { saindo = true; anota('o Windows está desligando ou saindo da conta'); forja.fecha(); });
  janela.webContents.on('render-process-gone', (_, d) => { anota(`a tela caiu: ${d.reason}, código ${d.exitCode}`); if (d.reason === 'clean-exit') return; quedas = quedas.filter((t) => Date.now() - t < 60_000); quedas.push(Date.now()); if (quedas.length <= 3) return janela?.reload(); dialog.showErrorBox('Forja PoE2', 'A janela da Forja caiu várias vezes seguidas. Reinicie o computador ou atualize o driver de vídeo, e abra de novo. Suas builds estão guardadas.'); sai('a tela caiu várias vezes'); });
  app.on('child-process-gone', (_, d) => anota(`processo ${d.type} caiu: ${d.reason}, código ${d.exitCode}`));
  app.on('before-quit', () => { saindo = true; });
  app.on('second-instance', (_, __, ___, dados) => {
    const d = dados as { exe?: unknown; args?: unknown } | null, nova = dividida ? maisNovaQue(versaoAqui, exeAqui, d?.exe) : '';
    if (!nova) return volta();
    // a pessoa abriu uma versão mais nova com esta aberta: esta grava, fecha e a nova entra no lugar
    app.relaunch({ execPath: nova, args: Array.isArray(d?.args) ? d.args.map(String) : [] });
    sai('uma versão mais nova foi aberta');
  });
  if (dividida) try {
    anotaPrograma(usuario, exeAqui);
    const menu = path.join(roaming, 'Microsoft');
    const n = acertaAtalhos([path.join(menu, 'Internet Explorer/Quick Launch/User Pinned/TaskBar'), path.join(menu, 'Windows/Start Menu/Programs'), ...(process.env['FORJA_APPDATA'] ? [] : [app.getPath('desktop')])], exeAqui, versaoAqui, {
      le: (l) => shell.readShortcutLink(l).target,
      aponta: (l, exe) => { if (!shell.writeShortcutLink(l, 'update', { target: exe, cwd: path.dirname(exe), icon: exe, iconIndex: 0 })) throw new Error('atalho protegido'); },
    });
    if (n) anota(`atalhos da Forja que abriam uma versão antiga: ${n} acertados`);
  } catch (e) { anota(`atalhos: ${(e as Error).message}`); }
  v = pob.vigia(forja.pastaPob, (a) => void forja.arquivoMudou(a));
  app.on('will-quit', () => { anota('encerrou'); clearInterval(relogioMapas); clearInterval(relogioCopia); clearInterval(relogioRegras); moedas.desliga(); teclas.desliga(); registro.desliga(); jogo.desliga(); v.close(); forja.fecha(); [motor, motorRef, olho, mercadoPob].forEach((x) => x.desliga()); });
  escuta();
  versao.limpa();
  const ve = () => { if (forja.aj.versaoNova) void versao.procura(true); };
  setTimeout(ve, 6000);
  setInterval(ve, 10 * 60_000).unref();
  // uma vez só: quem apagou todas as builds não as quer de volta
  if (!forja.b.antigosTrazidos) { if (!forja.b.perfis.length) trazAntigos(forja); forja.b.antigosTrazidos = true; forja.marca(); }
  if (forja.perfil) void forja.calcula().then(() => forja.atualizaSozinho()).then(() => forja.verifica());
}
/** Builds salvas pela versão 0.5, quando ela foi instalada. Só leitura: os arquivos dela ficam como estão. */
function trazAntigos(f: Forja): void {
  try {
    const v = JSON.parse(readFileSync(path.join(app.getPath('appData'), 'ForjaPoE2', 'perfis.json'), 'utf8')) as { ativo?: number; perfis?: { nome: string; codigo: string; pecas?: Record<string, string>; origem?: string }[] };
    f.traz(v.perfis ?? [], v.ativo ?? 0);
  } catch { /* não havia versão antiga */ }
}
