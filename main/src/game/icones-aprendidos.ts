// Os desenhos de suporte que a pessoa já disse quais são. Ficam só no computador dela, como uma amostra borrada de 12 por 12 pontos, e valem para as próximas leituras.
import { grava, le } from '../database/arquivo';
import { type Aprendido, mesmoDesenho, vetorDe } from './icones-tela';

const MAX = 300;
interface Salvo { en: string; amostra: string }
export class IconesAprendidos {
  private l: Salvo[] = [];
  private pronto: Aprendido[] | null = null;
  constructor(private arq: string) {
    const l = le<unknown>(arq);
    if (Array.isArray(l)) this.l = (l as Salvo[]).filter((x) => typeof x?.en === 'string' && typeof x.amostra === 'string' && !!vetorDe(x.amostra));
  }
  lista(): Aprendido[] { return (this.pronto ??= this.l.map((x) => ({ en: x.en, v: vetorDe(x.amostra)! }))); }
  /** A última resposta vale: quem errou a gema corrige escolhendo de novo. */
  aprende(en: string, amostra: string): void {
    const v = vetorDe(amostra);
    if (!v) throw new Error('Não foi possível guardar este desenho.');
    this.l = [...this.l.filter((x) => !mesmoDesenho(vetorDe(x.amostra)!, v)), { en, amostra }].slice(-MAX);
    this.pronto = null;
    grava(this.arq, this.l);
  }
}
