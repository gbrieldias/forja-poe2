/** Percebe a cópia que a pessoa fez no jogo. Olha só o contador do Windows, e lê o texto uma vez por cópia, na volta seguinte: até lá, a cópia feita por uma tecla da Forja já foi marcada como usada. Não gasta a cópia, que ainda vale para as teclas. */
export class Vigia {
  private olhada = -1;
  private chegando = -1;
  constructor(private vez: () => number, private nossa: (v: number) => boolean, private le: () => Promise<string>) {}
  /** Com o jogo atrás, o que se copia em outro programa não é assunto da Forja. */
  naoOlhes(): void { this.olhada = this.chegando = this.vez(); }
  async olha(): Promise<string> {
    const v = this.vez();
    if (v === this.olhada) return '';
    if (v !== this.chegando) { this.chegando = v; return ''; }
    this.olhada = v;
    return this.nossa(v) ? '' : this.le();
  }
}
