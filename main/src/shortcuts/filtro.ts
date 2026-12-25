// Impede que o atalho da Forja chegue também ao jogo. Quem segura a tecla é um processo à parte (ajudante, --teclas), por fora do jogo:
// se ele travar ou o antivírus barrar, a digitação do PC não é afetada, e o atalho comum do Windows continua valendo.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import { anota } from '../database/registro';

const MODS: Record<string, number> = { Ctrl: 1, Alt: 2, Shift: 4 };
/** "Ctrl+D" vira [1, 68]: os modificadores somados e o código da tecla no Windows. */
export function codigo(t: string): [number, number] {
  const p = t.split('+'), k = p.pop()!;
  return [p.reduce((s, m) => s + MODS[m], 0), k.length > 1 ? 0x6f + Number(k.slice(1)) : k.charCodeAt(0)];
}
export class Filtro {
  private filho: ChildProcessWithoutNullStreams | null = null;
  private quedas = 0;
  constructor(private exe: string, private aperta: (nome: string) => void) {}
  segura(janela: number, l: [string, string][]): void {
    if (l.length && !this.filho && this.quedas < 3) this.liga();
    this.filho?.stdin.write(JSON.stringify({ janela, teclas: l.map(([nome, t]) => [nome, ...codigo(t)]) }) + '\n');
  }
  private liga(): void {
    let f: ChildProcessWithoutNullStreams;
    try { f = spawn(this.exe, ['--teclas'], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); } catch (e) { this.quedas++; return anota(`teclas: não liguei o filtro (${(e as Error).message}), e os atalhos seguem pelo modo comum`); }
    this.filho = f;
    const caiu = () => { if (this.filho !== f) return; this.filho = null; this.quedas++; anota('teclas: o filtro parou, e os atalhos seguem pelo modo comum'); };
    f.on('error', caiu);
    f.on('exit', caiu);
    f.stdin.on('error', () => undefined);
    f.stderr.on('data', (d: Buffer) => anota(String(d).trim()));
    createInterface({ input: f.stdout }).on('line', (n) => this.aperta(n));
  }
  desliga(): void { const f = this.filho; this.filho = null; f?.stdin.end(); f?.kill(); }
}
