// Conversa com o processo auxiliar (forja-ajudante.exe): uma linha JSON vai, uma volta, um pedido por vez.
// O Path of Building (Lua) e o leitor de tela rodam lá, nunca no processo da janela.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { appendFileSync, existsSync, statSync, unlinkSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { semNome } from '../database/registro';

interface Pedido { op: string; a: unknown; prazo: number; ok: (v: any) => void; ruim: (e: Error) => void }
export const PARADO = 'Parado.';

export class Ajudante {
  private filho: ChildProcessWithoutNullStreams | null = null;
  private fila: Pedido[] = [];
  private agora: Pedido | null = null;
  private relogio: NodeJS.Timeout | null = null;
  private sono: NodeJS.Timeout | null = null;
  private n = 0;
  /** muda a cada processo novo: quem guarda o que o motor tem aberto sabe que perdeu */
  geracao = 0;

  constructor(private exe: string, private modo: '--motor' | '--olho' | '--mercado', private dados: string, private registro: string, public ociosoMs: number) {}

  get pid(): number | null { return this.filho?.pid ?? null; }

  pede<T>(op: string, a: unknown = {}, prazo = 60_000): Promise<T> {
    return new Promise<T>((ok, ruim) => { this.fila.push({ op, a, prazo, ok, ruim }); this.anda(); });
  }
  /** Interrompe a conta em curso e as da fila. */
  para(): void {
    const l = [this.agora, ...this.fila].filter((p) => p != null);
    this.fila = [];
    this.desliga();
    l.forEach((p) => p.ruim(new Error(PARADO)));
  }
  desliga(): void {
    this.solta();
    this.agora = null;
    const f = this.filho;
    this.filho = null;
    if (this.sono) clearTimeout(this.sono);
    f?.removeAllListeners();
    f?.kill();
  }
  private solta() { if (this.relogio) clearTimeout(this.relogio); this.relogio = null; }

  private anda(): void {
    if (this.agora || !this.fila.length) return;
    if (this.sono) clearTimeout(this.sono);
    const p = (this.agora = this.fila.shift()!);
    const novo = !this.filho;
    if (novo && !this.liga()) return this.falha('Não foi possível ligar o motor de cálculo. O antivírus pode ter bloqueado o forja-ajudante.exe.');
    // a primeira conta espera o Path of Building carregar
    this.relogio = setTimeout(() => this.falha('A conta demorou demais e foi interrompida.', true), p.prazo + (novo ? 60_000 : 0));
    this.filho!.stdin.write(JSON.stringify({ op: p.op, a: p.a, n: ++this.n }) + '\n');
  }
  private liga(): boolean {
    if (!existsSync(this.exe)) return false;
    let f: ChildProcessWithoutNullStreams;
    // um .exe estragado ou barrado pelo antivírus faz o spawn falhar na hora, sem o evento 'error'
    try { f = spawn(this.exe, [this.modo, this.dados], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); } catch (e) { this.anota(Buffer.from(`não liguei o ajudante: ${(e as Error).message}\n`)); return false; }
    this.filho = f;
    this.geracao++;
    const caiu = () => { if (this.filho === f) { this.filho = null; this.falha('O motor de cálculo parou. Tente de novo: ele liga sozinho.'); } };
    f.on('error', caiu);
    f.on('exit', caiu);
    f.stdin.on('error', () => undefined);
    f.stderr.on('data', (d: Buffer) => this.anota(d));
    createInterface({ input: f.stdout }).on('line', (l) => { if (this.filho === f) this.recebe(l); });
    return true;
  }
  private recebe(l: string): void {
    const p = this.agora;
    if (!p) return;
    let r: { ok?: unknown; erro?: string; n?: number };
    try { r = JSON.parse(l); } catch { return this.falha('O motor de cálculo deu uma resposta inválida.', true); }
    if (r.n !== this.n) return;
    this.solta();
    this.agora = null;
    if (r.erro != null) p.ruim(new Error(r.erro)); else p.ok(r.ok);
    this.descansa();
    this.anda();
  }
  private falha(m: string, mata = false): void {
    const p = this.agora;
    if (mata) this.desliga();
    this.solta();
    this.agora = null;
    p?.ruim(new Error(m));
    this.anda();
  }
  /** Parado há um tempo, o processo é desligado e devolve a memória. */
  private descansa(): void {
    if (this.sono) clearTimeout(this.sono);
    this.sono = setTimeout(() => { if (!this.agora && !this.fila.length) this.desliga(); }, this.ociosoMs);
  }
  private anota(d: Buffer): void {
    try {
      if (existsSync(this.registro) && statSync(this.registro).size > 500_000) unlinkSync(this.registro);
      appendFileSync(this.registro, semNome(d.toString('utf8')));
    } catch { /* registro é opcional */ }
  }
}
