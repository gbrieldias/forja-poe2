// O que se sabe da janela do jogo, sempre por fora: se ela está na frente e onde fica na tela.
// O Windows avisa quando a janela da frente muda (SetWinEventHook fora do processo do jogo). Nada lê a memória dele nem roda dentro dele.
import koffi from 'koffi';
import { EventEmitter } from 'node:events';

export interface Quadro { x: number; y: number; l: number; a: number }
const user = koffi.load('user32.dll'), kernel = koffi.load('kernel32.dll'), dwm = koffi.load('dwmapi.dll'), shell = koffi.load('shell32.dll');
koffi.struct('RETANGULO', { left: 'int32_t', top: 'int32_t', right: 'int32_t', bottom: 'int32_t' });
koffi.struct('PONTO', { x: 'int32_t', y: 'int32_t' });
const proto = koffi.proto('void __stdcall AvisoJanela(intptr_t gancho, uint32_t evento, intptr_t janela, int32_t objeto, int32_t filho, uint32_t linha, uint32_t quando)');
const Frente = user.func('intptr_t __stdcall GetForegroundWindow()');
const PoeFrente = user.func('bool __stdcall SetForegroundWindow(intptr_t j)');
const Dono = user.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t j, _Out_ uint32_t* pid)');
const Gancho = user.func('intptr_t __stdcall SetWinEventHook(uint32_t a, uint32_t b, intptr_t m, AvisoJanela* f, uint32_t p, uint32_t t, uint32_t o)');
const SoltaGancho = user.func('bool __stdcall UnhookWinEvent(intptr_t g)');
const AreaUtil = user.func('bool __stdcall GetClientRect(intptr_t j, _Out_ RETANGULO* r)');
const NaTela = user.func('bool __stdcall ClientToScreen(intptr_t j, _Inout_ PONTO* p)');
const Icone = user.func('bool __stdcall IsIconic(intptr_t j)');
const Existe = user.func('bool __stdcall IsWindow(intptr_t j)');
const Mouse = user.func('bool __stdcall GetCursorPos(_Out_ PONTO* p)');
const Tecla = user.func('int16_t __stdcall GetAsyncKeyState(int k)');
const Aperta = user.func('void __stdcall keybd_event(uint8_t vk, uint8_t scan, uint32_t f, uintptr_t e)');
const Codigo = user.func('uint32_t __stdcall MapVirtualKeyW(uint32_t c, uint32_t t)');
const VezCopia = user.func('uint32_t __stdcall GetClipboardSequenceNumber()');
const FormatoCopia = user.func('uint32_t __stdcall RegisterClipboardFormatW(str16 nome)');
const TemFormato = user.func('bool __stdcall IsClipboardFormatAvailable(uint32_t f)');
const AbreCopia = user.func('bool __stdcall OpenClipboard(intptr_t j)');
const FechaCopia = user.func('bool __stdcall CloseClipboard()');
const DadoCopia = user.func('void* __stdcall GetClipboardData(uint32_t f)');
const Prende = kernel.func('void* __stdcall GlobalLock(void* h)');
const Solta = kernel.func('bool __stdcall GlobalUnlock(void* h)');
const Moldura = dwm.func('int32_t __stdcall DwmGetWindowAttribute(intptr_t j, uint32_t a, _Out_ RETANGULO* r, uint32_t t)');
const Abre = kernel.func('intptr_t __stdcall OpenProcess(uint32_t a, bool h, uint32_t pid)');
const Fecha = kernel.func('bool __stdcall CloseHandle(intptr_t h)');
const Caminho = kernel.func('bool __stdcall QueryFullProcessImageNameW(intptr_t h, uint32_t f, _Out_ uint16_t* b, _Inout_ uint32_t* n)');
const Aviso = shell.func('int32_t __stdcall SHQueryUserNotificationState(_Out_ int32_t* e)');

/** Nome do executável dono da janela. Pede ao Windows só o nome (PROCESS_QUERY_LIMITED_INFORMATION). */
function programa(j: number): { nome: string; caminho: string } {
  const pid = [0];
  Dono(j, pid);
  const h = pid[0] ? Number(Abre(0x1000, false, pid[0])) : 0;
  if (!h) return { nome: '', caminho: '' };
  try {
    const b = new Uint16Array(520), n = [b.length];
    if (!Caminho(h, 0, b, n)) return { nome: '', caminho: '' };
    const c = String.fromCharCode(...b.subarray(0, n[0]));
    return { nome: c.split('\\').pop()!.toLowerCase(), caminho: c };
  } finally { Fecha(h); }
}
export const ehJogo = (exe: string): boolean => /^pathofexile.*\.exe$/.test(exe);

class Jogo extends EventEmitter<{ frente: [boolean]; andou: [] }> {
  /** janela do jogo, mesmo atrás de outra; 0 quando não foi vista ou fechou */
  janela = 0;
  naFrente = false;
  /** painel da Forja com o teclado, por escolha da pessoa: enquanto isso o jogo continua valendo como o da frente */
  nossa = 0;
  /** Se a janela é um pedaço de um painel no jogo, como a lista que se abre dele. Quem sabe é o foco.ts. */
  pedaco: (j: number) => boolean = () => false;
  pasta = '';
  /** até quando a Forja ainda está devolvendo o teclado para o jogo */
  private voltando = 0;
  private vazias = 0;
  saiuPara = '';
  private ganchos: number[] = [];
  private cb: unknown = null;
  private passos = 0;
  private pausa: NodeJS.Timeout | null = null;

  liga(): void {
    if (this.ganchos.length) return;
    this.cb = koffi.register((_: number, evento: number, j: number, objeto: number) => {
      if (evento === 0x800b) { if (objeto === 0 && Number(j) === this.janela) this.mexeu(); return; }
      // fora do aviso do Windows: a resposta mexe em janelas
      setImmediate(() => this.confere());
    }, koffi.pointer(proto));
    // janela que passou para a frente, e janela que voltou de minimizada
    for (const e of [0x0003, 0x0017]) this.ganchos.push(Number(Gancho(e, e, 0, this.cb as never, 0, 0, 0)));
    this.confere();
  }
  desliga(): void {
    this.segue(false);
    this.ganchos.forEach((g) => SoltaGancho(g));
    this.ganchos = [];
    if (this.cb) koffi.unregister(this.cb as never);
    this.cb = null;
    if (this.naFrente) { this.naFrente = false; this.emit('frente', false); }
  }
  confere(): void {
    if (!this.ganchos.length) return;
    const j = Number(Frente());
    // o painel no jogo está com o teclado: nada mudou
    if (j && j === this.nossa && this.naFrente && Existe(this.janela)) return;
    // no meio da troca o Windows diz que não há janela na frente, ou põe outra na frente por um instante: insiste no jogo antes de concluir que a pessoa saiu
    if (this.naFrente && Existe(this.janela)) {
      const devolvendo = Date.now() < this.voltando && j !== this.janela;
      if (devolvendo || (j === 0 && this.vazias++ < 3)) { if (devolvendo) this.poe(); setTimeout(() => this.confere(), 100); return; }
    }
    if (j) this.vazias = 0;
    // a lista de um campo é outra janela da Forja: escolher nela não é sair do jogo, e esconder o painel perderia a escolha
    if (j && j !== this.janela && this.naFrente && Existe(this.janela) && this.minha(j) && this.pedaco(j)) return;
    const p = j && j !== this.janela ? programa(j) : null;
    const sim = j !== 0 && (j === this.janela || ehJogo(p!.nome));
    if (sim && p) { this.janela = j; this.pasta = p.caminho.replace(/\\[^\\]*$/, ''); }
    const fechou = !sim && this.janela !== 0 && !Existe(this.janela);
    if (fechou) this.janela = 0;
    // fechado por trás de outra janela também conta: sem isto a Forja seguia achando que ele estava aberto
    // sem o nome do programa: para o diário basta saber se foi a própria Forja
    if (!sim) this.saiuPara = j === 0 ? 'nenhuma janela' : this.minha(j) ? 'uma janela da Forja' : 'outro programa';
    if (sim !== this.naFrente || fechou) { this.naFrente = sim; this.emit('frente', sim); }
  }
  private minha(j: number): boolean { const pid = [0]; Dono(j, pid); return pid[0] === process.pid; }
  /** Com um painel aberto, acompanha a janela do jogo quando ela anda. O aviso é só do processo dele. */
  segue(sim: boolean): void {
    if (!sim) { if (this.passos) SoltaGancho(this.passos); this.passos = 0; return; }
    if (this.passos || !this.janela || !this.cb) return;
    const pid = [0];
    Dono(this.janela, pid);
    this.passos = Number(Gancho(0x800b, 0x800b, 0, this.cb as never, pid[0], 0, 0));
  }
  /** Devolve o teclado para o jogo. Só funciona quando quem está na frente é a própria Forja. */
  volta(): void { this.voltando = Date.now() + 700; this.poe(); }
  devolveuAgora(): boolean { return this.nossa !== 0 || Date.now() < this.voltando + 2000; }
  private poe(): void { if (this.janela && Existe(this.janela) && !Icone(this.janela)) PoeFrente(this.janela); }
  /** O teclado está mesmo no jogo, e não num painel da Forja. */
  get comTeclado(): boolean { return this.janela !== 0 && Number(Frente()) === this.janela; }
  private mexeu(): void { this.pausa ??= setTimeout(() => { this.pausa = null; this.emit('andou'); }, 60); }

  /** Área do jogo sem a moldura, em pontos físicos da tela. */
  area(): Quadro | null {
    if (!this.janela || !Existe(this.janela) || Icone(this.janela)) return null;
    const r = { left: 0, top: 0, right: 0, bottom: 0 }, p = { x: 0, y: 0 };
    if (!AreaUtil(this.janela, r) || !NaTela(this.janela, p) || r.right <= 0 || r.bottom <= 0) return null;
    return { x: p.x, y: p.y, l: r.right, a: r.bottom };
  }
  /** Janela com moldura: é a que a foto registra. */
  quadro(): Quadro | null {
    const r = { left: 0, top: 0, right: 0, bottom: 0 };
    return this.janela && Moldura(this.janela, 9, r, 16) === 0 ? { x: r.left, y: r.top, l: r.right - r.left, a: r.bottom - r.top } : null;
  }
  estorvo(): string {
    const e = [0];
    return Aviso(e) === 0 && e[0] === 3 ? 'O jogo está em tela cheia exclusiva, e aí nenhum painel aparece por cima. Nas opções de vídeo do jogo, escolha "Janela sem bordas".' : '';
  }
}
export const jogo = new Jogo();
export function mouse(): { x: number; y: number } { const p = { x: 0, y: 0 }; Mouse(p); return p; }
export const apertada = (vk: number): boolean => (Tecla(vk) & 0x8000) !== 0;
export const vezDaCopia = (): number => Number(VezCopia());
/** Marcas que os gerenciadores de senha põem no que copiam, para o Windows não guardar no histórico (Win+V) nem mandar para a nuvem. */
export const copiaSecreta = (): boolean => ['ExcludeClipboardContentFromMonitorProcessing', 'Clipboard Viewer Ignore'].some((n) => TemFormato(FormatoCopia(n)))
  // estas duas trazem um número: 0 proíbe e 1 permite. Sem conseguir ler, vale o mais seguro
  || ['CanIncludeInClipboardHistory', 'CanUploadToCloudClipboard'].some((n) => { const f = FormatoCopia(n); return TemFormato(f) && !numeroCopiado(f); });
/** O número de 32 bits de um formato da área de transferência; null se o Windows não entregar. */
export function numeroCopiado(f: number): number | null {
  if (!AbreCopia(0)) return null;
  try { const h = DadoCopia(f), p = h && Prende(h); if (!p) return null; try { return koffi.decode(p, 'uint32_t') as number; } finally { Solta(h); } } finally { FechaCopia(); }
}

/** Um Ctrl+C, por um toque da pessoa, só com o jogo na frente e só com esse ajuste ligado. */
export function copiaNoJogo(): boolean {
  jogo.confere();
  if (!jogo.naFrente || !jogo.comTeclado) return false;
  const k = (vk: number, f: number) => Aperta(vk, Codigo(vk, 0) & 0xff, f, 0);
  // Alt e Shift ainda apertados mudariam a cópia: soltos antes
  for (const m of [0x12, 0x10]) if (apertada(m)) k(m, 2);
  const ctrl = !apertada(0x11);
  if (ctrl) { k(0x11, 0); setTimeout(() => k(0x11, 2), 12); }
  k(0x43, 0);
  k(0x43, 2);
  return true;
}
/**
 * Um comando do chat do jogo, por um toque da pessoa: Enter, colar, Enter. É uma ação só no servidor, que é o que a GGG permite por tecla.
 * O texto já tem que estar copiado. Entre um passo e outro confere se o teclado continua no jogo. Sequência do Guia do Exilado (MIT, ver THIRD_PARTY_NOTICES.md).
 */
export async function colaNoChat(): Promise<boolean> {
  const k = (vk: number, f: number) => Aperta(vk, Codigo(vk, 0) & 0xff, f, 0), espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const pode = (): boolean => { jogo.confere(); return jogo.naFrente && jogo.comTeclado; };
  if (!pode()) return false;
  // Ctrl, Alt e Shift do próprio atalho mudariam o Enter e o colar
  for (const m of [0x12, 0x10, 0x11]) if (apertada(m)) k(m, 2);
  k(0x0d, 0); k(0x0d, 2);
  await espera(60);
  if (!pode()) return false;
  k(0x11, 0); k(0x56, 0); k(0x56, 2); k(0x11, 2);
  await espera(60);
  if (!pode()) return false;
  k(0x0d, 0); k(0x0d, 2);
  return true;
}
