import { globalShortcut } from 'electron';
import type { Acao } from '../../../shared/tipos';
import { arrumaTecla, repetidas } from '../../../shared/teclas';
import { Filtro } from './filtro';

/** As teclas só existem com o jogo na frente: fora dele, cada programa usa as suas. */
export class Teclas {
  private presas = new Map<Acao, string>();
  private ultima = new Map<Acao, number>();
  private filtro: Filtro;
  constructor(private aperta: (a: Acao) => void, exe: string) { this.filtro = new Filtro(exe, (n) => { if (this.presas.has(n as Acao)) this.chama(n as Acao); }); }
  /**
   * Devolve as que outro programa já usa. `janela`: a do jogo, para a tecla não chegar também a ele; 0 deixa chegar.
   * O atalho comum fica registrado junto: ele só dispara se o filtro não segurou a tecla antes.
   */
  prende(t: Record<Acao, string>, janela: number): Acao[] {
    this.solta();
    const ruins = new Set(repetidas(t));
    for (const [a, bruta] of Object.entries(t) as [Acao, string][]) {
      const k = bruta && arrumaTecla(bruta);
      if (!k || ruins.has(a)) continue;
      let ok = false;
      try { ok = globalShortcut.register(k, () => this.chama(a)); } catch { /* tecla que o Windows não aceita */ }
      if (ok) this.presas.set(a, k); else ruins.add(a);
    }
    this.filtro.segura(janela, janela ? [...this.presas] : []);
    return [...ruins];
  }
  /** Tecla segurada repete: só o primeiro toque vale. */
  private chama(a: Acao): void {
    const agora = Date.now(), antes = this.ultima.get(a) ?? 0;
    this.ultima.set(a, agora);
    if (agora - antes > 220) this.aperta(a);
  }
  solta(): void { for (const k of this.presas.values()) globalShortcut.unregister(k); this.presas.clear(); this.filtro.segura(0, []); }
  desliga(): void { this.solta(); this.filtro.desliga(); }
}
