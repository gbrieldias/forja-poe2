// O mercado oficial numa página da Forja. É um navegador comum e isolado, com a conta da própria pessoa.
// A Forja só abre o endereço da busca. Não compra, não fala com vendedor, não passa por verificação e não vê a senha.
// O único clique dela na página é em "Sum", em Melhorar uma peça, para as peças de mais pontos virem primeiro (0.20.0, pedido do usuário).
// Um clique em "Pesquisar" ou "Buscar melhorias" abre a página fora da vista, lê a lista uma vez e pronto; "Trazer mais" rola uma vez e lê de novo.
// Quem faz os pedidos é a página do site, os mesmos de quem a abre no navegador. Nada se repete sozinho. A janela só aparece quando o site precisa da pessoa.
import { app, BrowserWindow, dialog, Menu, screen, session, WebContentsView, type Session, type WebContents } from 'electron';
import type { Marco } from '../../../shared/andamento';
import type { BarraMercado } from '../../../shared/tipos';
import { anota } from '../database/registro';
import { somaPontos } from '../trade/busca';
import { siteLiberado } from '../../../shared/constantes';
import { BASE, manda, pref, tranca } from './comum';
import { guardaOrigens } from '../trade/origens';

/** Páginas que podem ocupar a janela: o site do jogo, a entrada pela Steam e a verificação que o próprio site pede. */
const PAGINA = /^(?:[a-z]{2,3}\.)?pathofexile2?\.com$|^(?:steamcommunity|(?:login|store)\.steampowered|challenges\.cloudflare)\.com$/;
/** O que essas páginas carregam. O resto da internet fica de fora. A verificação da Cloudflare usa subdomínios próprios: sem eles ela nunca termina. */
const PARTE = /(?:^|\.)(?:pathofexile2?|poecdn|steamcommunity|steampowered|steamstatic)\.com$|(?:^|\.)challenges\.cloudflare\.com$|^static\.cloudflareinsights\.com$|^fonts\.(?:googleapis|gstatic)\.com$/;
const host = (u: string): string => { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.port ? x.hostname : ''; } catch { return ''; } };
export const paginaDoMercado = (u: string): boolean => PAGINA.test(host(u));
export const parteDoMercado = (u: string): boolean => /^(data|blob):/.test(u) || PARTE.test(host(u)) || (/^wss:/.test(u) && PARTE.test(host(u.replace(/^wss:/, 'https:'))));

const ALTO = 46;
let janela: BrowserWindow | null = null, vista: WebContentsView | null = null, pronta = false, recado: { texto: string; tom: '' | 'ganho' | 'perda' } = { texto: '', tom: '' }, trazendo = false, pontos = false;
/** Chamado quando a pessoa copia algo nesta janela, com a lista de anúncios aberta. Devolve o que mostrar no alto; erro vira aviso. `era`: a vez da área de transferência antes da cópia. */
let aoCopiar: (() => Promise<string>) | null = null;
export const quandoCopiar = (f: () => Promise<string>): void => { aoCopiar = f; };
/** Só a lista de anúncios. Na página de entrada nada é avisado. */
export const naLista = (u: string): boolean => { try { return paginaDoMercado(u) && /^\/trade\b/.test(new URL(u).pathname); } catch { return false; } };
/** O endereço pedido, e aquele em que o site o transformou: enquanto a página está num dos dois, os anúncios são daquela pesquisa. */
let pedido = '', virou = '';
export function pesquisaAberta(): string { const u = pagina()?.getURL() ?? ''; return !u || u === pedido || u === virou ? pedido : u; }
/** Chamado com o texto da lista. Devolve o que mostrar no alto. */
let aoLer: ((t: string) => Promise<string>) | null = null;
export const quandoLer = (f: (t: string) => Promise<string>): void => { aoLer = f; };
/** Chamado depois que os anúncios vieram com a janela à vista. */
let aoTrazer: () => void = () => undefined;
/** Chamado a cada etapa de uma busca pedida pela pessoa; nulo quando ela para sem trazer a lista. */
let aoAndar: (m: Marco | null) => void = () => undefined;
export const quandoAndar = (f: (m: Marco | null) => void): void => { aoAndar = f; };
const marca = (texto: string, de: number, ate: number): void => aoAndar({ texto, de, ate });
export const quandoTrazer = (f: () => void): void => { aoTrazer = f; };
const pagina = (): WebContents | null => (vista && !vista.webContents.isDestroyed() ? vista.webContents : null);
export function barraMercado(): BarraMercado {
  const c = pagina(), u = c?.getURL() ?? '';
  return { site: host(u), lista: naLista(u), pontos, entrar: entrando(u), carregando: c?.isLoadingMainFrame() ?? false, volta: c?.navigationHistory.canGoBack() ?? false, trazendo, ...recado };
}
const conta = (): void => manda(janela, 'mercado', barraMercado());
const diz = (texto: string, tom: '' | 'ganho' | 'perda' = ''): void => { recado = { texto, tom }; conta(); };
/** Quantos anúncios já estão desenhados na página, ou -1 quando o site diz que não achou nenhum. */
const CONTA = `(() => { const n = document.querySelectorAll('.resultset [data-id]').length || (document.body?.innerText.match(/^(?:Asking Price|Exact Price|Fixed Price|Fee)\\b/gm) ?? []).length; return n || (/\\b0 (?:results|matched)|\\bno (?:results|items)\\b/i.test(document.querySelector('.row-total')?.innerText ?? '') ? -1 : 0); })()`;
/** A linha do total e os anúncios, como aparecem na página. */
const TEXTO = `(() => { const l = [...document.querySelectorAll('.resultset [data-id]')], h = document.querySelector('.row-total'); return h ? [h, ...l].map((x) => x.innerText).join('\\n\\n') : document.body?.innerText ?? ''; })()`;
/** O código e o texto de cada linha dos anúncios, como a página marca. */
const LINHAS = `[...document.querySelectorAll('.resultset [data-id]')].map((r) => [...r.querySelectorAll('[data-field]')].map((x) => [x.dataset.field, x.innerText]))`;
/** O site abriu, mas não aceitou a pesquisa do endereço. Sem isto a espera iria até o fim, e a pessoa ficaria com a lista da pesquisa anterior. */
const RECUSOU = `/search is no longer valid|failed to load search state/i.test(document.body?.innerText ?? '')`;
const DESCE = 'window.scrollTo(0, document.documentElement.scrollHeight); 0';
/** Os anúncios à mostra, a soma de pontos de cada um e quantos a pesquisa achou. */
const LISTA = `(() => { const l = [...document.querySelectorAll('.resultset [data-id]')], t = /\\(([\\d.,]+)\\+? matched/i.exec(document.querySelector('.row-total')?.innerText ?? ''); return { ids: l.map((x) => x.dataset.id), somas: l.map((x) => Number((/^[ \\t]*(?:Sum|Soma)[ \\t]*:?\\s*(-?[\\d.,]+)/im.exec(x.innerText)?.[1] ?? '').replace(/,/g, '') || NaN)), total: t ? Number(t[1].replace(/[.,]/g, '')) : 0 }; })()`;
/** O "Sum" do primeiro anúncio: o menor pedaço da página com esse texto. */
const SOMA = `(() => { const r = document.querySelector('.resultset [data-id]'), a = r?.querySelector('[data-field^="statgroup"]') ?? [...(r?.querySelectorAll('*') ?? [])].filter((x) => /^\\s*(?:Sum|Soma)\\b[\\s:\\d.,-]*$/i.test(x.textContent)).pop(); if (!a) return false; a.click(); return true; })()`;
interface Lista { ids: string[]; somas: (number | null)[]; total: number }
const TEXTO_MAX = 2_000_000;
/** Pelo quadro da página: `webContents.executeJavaScript` só responde depois da última imagem, e o site demora nisso com a lista já aberta. */
const naPagina = async (c: WebContents, code: string): Promise<unknown> => c.mainFrame.executeJavaScript(code);
const contados = async (c: WebContents): Promise<number> => Number(await naPagina(c, CONTA).catch(() => 0)) || 0;
/** Aberta para a pessoa ver, e não só trabalhando fora da vista. */
const aVista = (): boolean => !!janela?.isVisible() && !sumida;
const pausa = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** O tempo que a pessoa tem para entrar na conta ou passar pela verificação do site antes de a espera acabar. */
const ESPERA_MS = 120_000;
/** Fora da vista: quanto a lista pode demorar, e quanto uma recusa do site pode durar, antes de a janela aparecer. */
const SUMIDA_MS = 20_000, RECUSA_MS = 5000;
/** `chegou`: a página pedida substituiu a anterior. Antes disso os anúncios na tela são os da outra pesquisa. */
let espreita = 0, chegou = false, sumida = false, resposta = 0, fecha: NodeJS.Timeout | undefined;
/**
 * O clique em Pesquisar vale por uma leitura, a daquela pesquisa. Termina quando a lista vem, ou quando a janela aparece porque o site quer falar com a pessoa:
 * entrar na conta, uma verificação, um aviso. Daí em diante a espera segue com a janela à vista.
 */
function trazQuandoAbrir(porCima: boolean, porPontos: boolean): Promise<void> {
  const n = ++espreita;
  return new Promise((solta, falha) => {
    const anda = async (): Promise<void> => {
      let vista = aVista(), ate = Date.now() + (vista ? ESPERA_MS : SUMIDA_MS);
      const inicio = Date.now(), aparece = (texto: string) => { vista = true; ate = Date.now() + ESPERA_MS; aoAndar(null); mostra(porCima); diz(texto); solta(); };
      let listou = false;
      marca('Abrindo a pesquisa no site oficial.', 0, 0.45);
      for (let era = 0; ; ) {
        await pausa(300);
        const c = pagina(), u = c?.getURL() ?? '';
        if (n !== espreita || !c || !janela || (vista && !aVista())) return;
        if (Date.now() > ate) { if (vista) return; aparece('A lista não abriu sozinha. Veja o que o site diz.'); continue; }
        if (!vista && u.startsWith('data:')) throw new Error('O site oficial não abriu. Confira a internet e pesquise de novo.');
        if (!vista && u && (entrando(u) || !DO_JOGO.test(host(u)))) { aparece('O site só mostra os preços para quem entrou na conta. Entre, e a busca segue sozinha.'); continue; }
        if (!vista && resposta >= 400 && Date.now() - inicio > RECUSA_MS) { aparece('O site pediu uma verificação. Passe por ela, e a busca segue sozinha.'); continue; }
        if (!chegou || !naLista(u)) { era = 0; continue; }
        if (!listou) { listou = true; marca('Esperando a lista de anúncios.', 0.45, 0.6); }
        // o site troca o próprio endereço enquanto abre a pesquisa
        if (u !== pedido) virou = u;
        const q = await contados(c);
        if (n !== espreita) return;
        if (!q && (await naPagina(c, RECUSOU).catch(() => false))) { const texto = 'O site não aceitou esta pesquisa. Desmarque algum filtro e pesquise de novo.'; if (vista) { diz(texto, 'perda'); return; } throw new Error(texto); }
        // a lista cresce enquanto abre: só vale quando para de crescer
        if (q && q === era) {
          if (q > 0 && porPontos) { marca('Pondo as melhores peças primeiro.', 0.6, 0.9); await desenhando(() => ordena(c, n)).catch((e: Error) => anota(`mercado: a ordem não mudou: ${e.message}`)); if (n !== espreita || c.isDestroyed()) return; virou = c.getURL(); }
          return le();
        }
        era = q;
      }
    };
    void anda().then(solta, (e: Error) => { diz(e.message, 'perda'); if (sumida) deixa(); falha(e); });
  });
}
/** Escondida, a janela não desenha, e sem desenhar a página não percebe que rolou. Aqui ela existe por um instante, transparente, sem foco e sem receber o mouse. */
async function desenhando(f: () => Promise<void>): Promise<void> {
  const w = janela;
  if (!w || !sumida) return f();
  w.setOpacity(0); w.setIgnoreMouseEvents(true); w.setSkipTaskbar(true); w.showInactive();
  try { await f(); } finally { if (!w.isDestroyed()) { if (sumida) w.hide(); w.setIgnoreMouseEvents(false); w.setSkipTaskbar(false); w.setOpacity(1); } }
}
const desce = (l: Lista): boolean => l.somas.length > 1 && l.somas.every((x, i) => x != null && (!i || x <= l.somas[i - 1]! + 1e-6));
/**
 * Numa pesquisa por pontos o site abre pela mais barata. O mesmo clique que a pessoa daria em "Sum" pede as de mais pontos.
 * Se a página não tiver o que clicar, ou não mudar, a lista é lida como está, e a tela avisa que ela veio fora de ordem.
 */
async function ordena(c: WebContents, n: number): Promise<void> {
  const ve = (): Promise<Lista> => naPagina(c, LISTA) as Promise<Lista>;
  let l = await ve();
  // todos já estão à mostra: a ordem não esconde nenhum
  if (l.total && l.total <= l.ids.length) return;
  // o primeiro clique traz do maior para o menor; se vier ao contrário, mais um inverte
  for (let vez = 0; vez < 2; vez++) {
    if (!(await naPagina(c, SOMA))) return;
    const era = l.ids.join();
    let antes = '', veio = false;
    for (let i = 0; i < 30 && !veio; i++) {
      await pausa(300);
      if (n !== espreita || c.isDestroyed()) return;
      const q = await ve(), k = q.ids.join();
      if (k && k !== era && k === antes) { l = q; veio = true; }
      antes = k;
    }
    if (!veio || desce(l)) return;
  }
}
/** Um clique em "Trazer mais": a página que já está aberta desce uma vez, e o próprio site busca os seguintes. */
async function trazMais(c: WebContents): Promise<void> {
  marca('Pedindo mais anúncios ao site.', 0, 0.9);
  const n = ++espreita, era = await contados(c);
  await desenhando(async () => {
    await naPagina(c, DESCE).catch(() => undefined);
    for (let i = 0, antes = era; i < 20; i++) {
      await pausa(300);
      if (n !== espreita || c.isDestroyed()) return;
      const q = await contados(c);
      if (q > era && q === antes) return;
      antes = q;
    }
  });
  if (n === espreita && !c.isDestroyed()) await le();
}
/** Junto com o texto, no mesmo clique: sem isto a lista vem do mesmo jeito, só que "Ver no mercado" não sabe o tipo de cada linha. */
const olhaTipos = (c: WebContents): Promise<void> => naPagina(c, LINHAS).then(guardaOrigens, () => undefined);
async function copiou(): Promise<void> {
  const c = pagina();
  if (!aoCopiar || !c || !naLista(c.getURL())) return;
  try { const t = await aoCopiar(); if (t) { await olhaTipos(c); diz(t, 'ganho'); void entrou(); } } catch (e) { diz((e as Error).message, 'perda'); }
}
/** Lê a lista aberta uma vez. O texto não passa pela área de transferência: o que a pessoa tinha copiado continua lá. */
async function le(): Promise<void> {
  const c = pagina();
  if (!c || !aoLer) return;
  if (trazendo) throw new Error('A pesquisa anterior ainda está sendo lida. Tente de novo em instantes.');
  if (!naLista(c.getURL())) throw new Error('Abra a lista de anúncios primeiro.');
  espreita++; trazendo = true; diz('Lendo os anúncios.'); marca('Lendo os anúncios.', 0.9, 1);
  try {
    await olhaTipos(c);
    diz(await aoLer(String(await naPagina(c, TEXTO) ?? '').slice(0, TEXTO_MAX)), 'ganho');
    void entrou();
    if (aVista()) setTimeout(aoTrazer, 350);
  } finally { trazendo = false; if (sumida) deixa(); conta(); }
}
/** O botão "Trazer para a Forja", na barra da janela. */
export const traz = (): Promise<void> => le().catch((e: Error) => diz(e.message, 'perda'));
export function andaMercado(o: 'volta' | 'recarrega'): void { const c = pagina(); if (!c) return; if (o === 'recarrega') c.reload(); else if (c.navigationHistory.canGoBack()) c.navigationHistory.goBack(); }
const barrados = new Set<string>();
/** A página de entrada, pelo endereço dela. O mercado manda para lá quem ainda não entrou. */
const entrando = (u: string): boolean => { try { return /^\/(?:login|oauth)\b/.test(new URL(u).pathname); } catch { return false; } };

// ---------- entrou ou não na conta ----------
// Quem diz é o caminho que a página faz por conta própria: sem conta, o mercado manda para a página de entrada; com conta, fica na busca.
// A Forja não pergunta nada ao site e não lê a página.
const DIAS = 90;
/** Do site abrir até ele mandar para a página de entrada passa menos de um segundo; aqui há folga. */
const FICOU = 4000;
let aoSaber: ((dentro: boolean) => void) | null = null, ficou: NodeJS.Timeout | undefined;
export const quandoSouber = (f: (dentro: boolean) => void): void => { aoSaber = f; };
const DO_JOGO = /(?:^|\.)pathofexile2?\.com$/;
/** Só se a entrada existe no site do mercado; o valor dela não sai daqui. */
const temEntrada = async (s: Session): Promise<boolean> => (await s.cookies.get({ url: 'https://pathofexile2.com', name: 'POESESSID' })).length > 0;
/** O site entrega a entrada sem prazo, e o navegador a esquece ao fechar. Com a pessoa já dentro, ela é regravada no mesmo lugar, com prazo. Não sai deste PC. */
async function lembra(s: Session): Promise<void> {
  for (const c of await s.cookies.get({ name: 'POESESSID' })) {
    const dominio = c.domain ?? '';
    if (!DO_JOGO.test(dominio)) continue;
    await s.cookies.set({ url: `https://${dominio.replace(/^\./, '')}${c.path ?? '/'}`, name: c.name, value: c.value, ...(c.hostOnly ? {} : { domain: dominio }), path: c.path, secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite, expirationDate: Date.now() / 1000 + DIAS * 86_400 });
  }
  await s.cookies.flushStore();
}
async function entrou(): Promise<void> {
  const s = sessao();
  if (!(await temEntrada(s))) return;
  aoSaber?.(true);
  await lembra(s).catch((e: Error) => anota(`mercado: a entrada não foi guardada: ${e.message}`));
}
/** `codigo`: resposta do site; 0 numa troca de página feita por ela mesma. A verificação da Cloudflare responde 403 no mesmo endereço e não conta. */
function passou(c: WebContents, u: string, codigo: number): void {
  if (naLista(u) && u !== pedido && !virou) virou = u;
  if (entrando(u) && DO_JOGO.test(host(u))) { clearTimeout(ficou); aoSaber?.(false); return; }
  if (!naLista(u) || (codigo && codigo !== 200)) return clearTimeout(ficou);
  if (codigo) espera(c);
}
function espera(c: WebContents): void {
  clearTimeout(ficou);
  ficou = setTimeout(() => { if (c.isDestroyed() || !naLista(c.getURL())) return; if (c.isLoadingMainFrame()) return espera(c); void entrou(); }, FICOU);
}
/** Ao abrir a Forja: a entrada guardada pode ter vencido. */
export const aindaDentro = (): Promise<boolean> => temEntrada(sessao());
function sessao(): Session {
  // "persist:" guarda a entrada da pessoa no site entre um uso e outro, separada do resto da Forja
  const s = session.fromPartition('persist:mercado');
  if (!pronta) {
    pronta = true;
    s.webRequest.onBeforeRequest((d, cb) => {
      const sim = parteDoMercado(d.url), h = sim ? '' : host(d.url);
      // só o nome do servidor, uma vez: é o que falta saber quando algo do site não funciona aqui
      if (h && !barrados.has(h)) { barrados.add(h); anota(`mercado: não carreguei ${h}`); }
      cb({ cancel: !sim });
    });
    s.setPermissionRequestHandler((_, p, cb) => cb(p === 'clipboard-sanitized-write'));
    s.setPermissionCheckHandler((_, p) => p === 'clipboard-sanitized-write');
    s.on('will-download', (e) => e.preventDefault());
  }
  return s;
}
function menu(w: WebContents): void {
  w.on('context-menu', (_, p) => {
    const l = [
      { label: 'Voltar', enabled: w.navigationHistory.canGoBack(), click: () => w.navigationHistory.goBack() },
      { label: 'Avançar', enabled: w.navigationHistory.canGoForward(), click: () => w.navigationHistory.goForward() },
      { label: 'Recarregar', click: () => w.reload() },
      ...(p.selectionText || p.isEditable ? [{ type: 'separator' as const }, { label: 'Copiar', enabled: !!p.selectionText, click: () => { void copiou(); w.copy(); } }, ...(p.isEditable ? [{ label: 'Colar', role: 'paste' as const }] : [])] : []),
    ];
    Menu.buildFromTemplate(l).popup();
  });
}
function mostra(porCima: boolean): void { const w = janela; if (!w || w.isDestroyed()) return; clearTimeout(fecha); sumida = false; w.setAlwaysOnTop(porCima, 'screen-saver'); if (w.isMinimized()) w.restore(); w.show(); w.focus(); }
/** A lista fica pronta para "Trazer mais" por alguns minutos. Depois a página fecha: ninguém está vendo. */
function deixa(): void { clearTimeout(fecha); fecha = setTimeout(() => { if (janela && !janela.isDestroyed() && !janela.isVisible() && !trazendo) janela.destroy(); }, 5 * 60_000); }
/** `porCima`: a busca veio do painel, com o jogo aberto atrás. `fora`: abre no navegador comum. `so`: a lista vem sem a janela aparecer. */
export async function abreMercado(url: string, porCima: boolean, fora: (u: string) => void, mais = false, so = false, porPreco = false, aviso = ''): Promise<void> {
  if (!siteLiberado(url) || !paginaDoMercado(url)) throw new Error('Esse endereço não é do mercado oficial.');
  let w = janela;
  sumida = so; clearTimeout(fecha);
  if (so) escondeMercado();
  if (!w || w.isDestroyed() || !pagina()) {
    if (w && !w.isDestroyed()) w.destroy();
    const t = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, l = Math.min(1280, Math.round(t.width * 0.8)), a = Math.min(900, Math.round(t.height * 0.86));
    // a janela é uma tela da Forja, só com a barra; o site fica numa área própria embaixo, isolado dela
    const j = (w = janela = new BrowserWindow({
      width: l, height: a, x: t.x + Math.round((t.width - l) / 2), y: t.y + Math.round((t.height - a) / 2), minWidth: 720, minHeight: 420, title: 'Mercado oficial', autoHideMenuBar: true, backgroundColor: '#101114', show: false, webPreferences: pref(),
    }));
    tranca(j);
    j.setMenu(null);
    const site = (vista = new WebContentsView({ webPreferences: { session: sessao(), sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, spellcheck: false, backgroundThrottling: false, devTools: !app.isPackaged } })), c = site.webContents;
    site.setBackgroundColor('#0b0c0f');
    j.contentView.addChildView(site);
    const cabe = () => { const b = j.getContentBounds(); site.setBounds({ x: 0, y: ALTO, width: b.width, height: Math.max(0, b.height - ALTO) }); };
    cabe();
    j.on('resize', cabe);
    // fechar a janela não encerra a área do site: sem isto a página continuaria aberta, sem ninguém ver
    j.on('closed', () => { clearTimeout(ficou); if (janela === j) { janela = null; vista = null; } if (!c.isDestroyed()) c.close(); });
    menu(c);
    c.on('before-input-event', (_, i) => { if (i.type === 'keyDown' && !i.isAutoRepeat && (i.control || i.meta) && !i.alt && !i.shift && i.key.toLowerCase() === 'c') void copiou(); });
    const outra = (u: string) => { if (siteLiberado(u)) return fora(u); void dialog.showMessageBox(j, { type: 'info', title: 'Mercado oficial', message: 'Esta janela só abre o site do jogo.', detail: `${host(u) || 'O endereço'} não abre aqui. Se precisar dele para entrar na sua conta, escolha abrir o mercado no navegador, em Ajustes.` }); };
    c.setWindowOpenHandler(({ url: u }) => { if (paginaDoMercado(u)) void c.loadURL(u); else outra(u); return { action: 'deny' }; });
    const barra = (e: { preventDefault: () => void }, u: string) => { if (!paginaDoMercado(u)) { e.preventDefault(); outra(u); } };
    c.on('will-navigate', (e) => barra(e, e.url));
    c.on('will-redirect', (e) => { if (e.isMainFrame) barra(e, e.url); });
    c.on('will-attach-webview', (e) => e.preventDefault());
    c.on('did-navigate', (_, u, cod) => { chegou = true; resposta = cod; passou(c, u, cod); });
    c.on('did-navigate-in-page', (_, u, principal) => { if (principal) passou(c, u, 0); });
    c.on('did-start-navigation', (e) => { if (e.isMainFrame && !e.isSameDocument) diz(''); });
    for (const e of ['did-navigate', 'did-navigate-in-page', 'did-start-loading', 'did-stop-loading'] as const) c.on(e as 'did-stop-loading', conta);
    c.on('did-fail-load', (_, cod, __, ___, principal) => { if (principal && cod !== -3 && !c.isDestroyed()) void c.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<body style="background:#101114;color:#f2f0ec;font:15px Segoe UI;padding:40px"><p>O site oficial não abriu. Confira a internet, feche esta janela e pesquise de novo.</p>')); });
    j.once('ready-to-show', () => { if (!j.isDestroyed() && !sumida) j.show(); });
    void j.loadURL(BASE + 'index.html#/mercado');
  }
  const mesma = mais && pedido === url && pesquisaAberta() === url && naLista(pagina()?.getURL() ?? '');
  espreita++; recado = { texto: '', tom: '' }; pontos = somaPontos(url);
  if (so && mesma) return trazMais(pagina()!);
  if (!so) { w.setAlwaysOnTop(porCima, 'screen-saver'); if (w.isMinimized()) w.restore(); if (w.isVisible()) w.focus(); }
  if (mesma) { if (!w.isVisible()) w.show(); return conta(); }
  pedido = url; virou = ''; chegou = false; resposta = 0;
  if (!so && !w.isVisible() && w.webContents.getURL()) w.show();
  const abriu = pagina()!.loadURL(url).catch(() => undefined);
  await (so ? trazQuandoAbrir(porCima, pontos && !porPreco) : abriu);
  if (aviso && pedido === url && naLista(pagina()?.getURL() ?? '')) diz(aviso);
}
/** A pessoa cancelou: a página para de ser esperada. */
export const paraMercado = (): void => { espreita++; if (sumida) deixa(); };
/** Sai da frente sem fechar: a lista continua aberta para trazer mais. */
export const escondeMercado = (): void => { if (janela && !janela.isDestroyed()) { janela.setAlwaysOnTop(false); janela.hide(); deixa(); } };
export const fechaMercado = (): void => { if (janela && !janela.isDestroyed()) janela.destroy(); };
/** Apaga a entrada no site e tudo que ele guardou neste PC. */
export async function esqueceMercado(): Promise<void> { fechaMercado(); await sessao().clearStorageData(); await sessao().clearCache(); aoSaber?.(false); }
