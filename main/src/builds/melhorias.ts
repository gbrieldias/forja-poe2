// A busca de melhorias: recebe os anúncios que a pessoa trouxe do site, calcula cada um na build e guarda o resultado.
// Um por vez, pela mesma fila das outras contas: a tela continua livre e o resto do programa entra no meio.
import { randomUUID } from 'node:crypto';
import { PARADO } from '../pob/ajudante';
import { leSomas } from '../trade/busca';
import type { Candidato, Comparacao, EstadoBusca, ItemLido } from '../../../shared/tipos';

type Preco = Comparacao['preco'];
/** O que a busca precisa do resto do programa. `calcula` devolve só números; quem julga é `julga`, com o objetivo da hora. */
export interface Fonte<C> {
  separa: (texto: string) => Promise<ItemLido[]>;
  calcula: (texto: string, slot: string) => Promise<{ slot: string; c: C } | null>;
  julga: (c: C, preco: Preco, nao: string[]) => Comparacao;
  /** muda quando a build muda de um jeito que muda a conta */
  chave: () => string;
  diz: (e: Partial<EstadoBusca>) => void;
}
interface Pedido { texto: string; slot: string; nome: string; preco: Preco; nao: string[] }
interface Guardado<C> extends Pedido { id: string; lugar: string; c: C; chave: string; copiada: number }
const MAX = 300;
const vazio = (): Omit<EstadoBusca, 'itens' | 'velhos'> => ({ etapa: '', achados: 0, feitos: 0, repetidos: 0, fora: [], semOrdem: false });

export class Melhorias<C> {
  private itens: Guardado<C>[] = [];
  private fila: Pedido[] = [];
  private conta = vazio();
  private rodando = false;
  private lendo = 0;
  /** muda quando a pessoa para ou limpa: o que voltar depois disso não entra */
  private vez = 0;
  constructor(private readonly f: Fonte<C>) {}

  /** parada: a conta em curso ainda vai voltar, mas o que vier agora é outra busca */
  private get livre(): boolean { return !this.rodando || this.conta.etapa === 'parada'; }
  private mostra(x: Guardado<C>, k: string): Candidato { return { id: x.id, slot: x.lugar, c: this.f.julga(x.c, x.preco, x.nao), velho: x.chave !== k }; }
  private info(k = this.itens.length ? this.f.chave() : ''): Omit<EstadoBusca, 'itens'> { return { ...this.conta, fora: [...this.conta.fora], velhos: this.itens.filter((x) => x.chave !== k).length }; }
  estado(): EstadoBusca { const k = this.f.chave(); return { ...this.info(k), itens: this.itens.map((x) => this.mostra(x, k)) }; }
  /** Mudou a build, o objetivo ou a régua: os números guardados são julgados de novo. O que ficou velho aparece marcado. */
  reve(): void { if (this.itens.length) this.f.diz(this.estado()); }

  /** `slot` vazio: cada peça vai para o lugar em que mais ajuda. Devolve quantas peças novas entraram na conta. */
  async avalia(texto: string, slot: string): Promise<{ achados: number; novos: number; semOrdem: boolean }> {
    const vez = this.vez, { texto: limpo, emOrdem } = leSomas(texto), semOrdem = emOrdem === false;
    this.lendo++;
    if (this.livre) { this.conta = { ...vazio(), etapa: 'lendo' }; this.f.diz(this.info()); }
    let l: ItemLido[];
    try { l = await this.f.separa(limpo); } catch (e) { this.lendo--; if (!this.rodando) { this.conta.etapa = ''; this.f.diz(this.info()); } throw e; }
    this.lendo--;
    if (vez !== this.vez) return { achados: 0, novos: 0, semOrdem };
    if (!l.length) {
      if (!this.rodando) { this.conta.etapa = this.itens.length ? 'pronto' : ''; this.f.diz(this.info()); }
      throw new Error('Nenhuma peça encontrada. Espere a lista de anúncios abrir, clique numa parte vazia da página e tente de novo.');
    }
    const agora = Date.now(), k = this.f.chave();
    let novos = 0;
    for (const x of l) {
      const ja = this.itens.find((y) => y.texto === x.texto && y.slot === slot);
      const naFila = this.fila.find((y) => y.texto === x.texto && y.slot === slot);
      if (naFila) { naFila.preco = x.preco ?? naFila.preco; this.conta.repetidos++; continue; }
      // a mesma peça de novo: só o preço pode ter mudado
      if (ja && ja.chave === k) { ja.preco = x.preco ?? ja.preco; ja.copiada = agora; this.conta.repetidos++; continue; }
      this.fila.push({ texto: x.texto, slot, nome: x.nome || (x.base ?? ''), preco: x.preco, nao: x.nao });
      novos++;
    }
    this.conta.achados += l.length;
    this.conta.feitos += l.length - novos;
    this.conta.semOrdem = semOrdem;
    if (novos < l.length) this.f.diz(this.estado());
    void this.anda();
    return { achados: l.length, novos, semOrdem };
  }
  /** Calcula de novo o que foi feito com a build de antes. */
  refaz(): void {
    const k = this.f.chave(), l = this.itens.filter((x) => x.chave !== k && !this.fila.some((y) => y.texto === x.texto && y.slot === x.slot));
    if (!l.length) return;
    if (this.livre) this.conta = vazio();
    this.conta.achados += l.length;
    this.fila.push(...l.map(({ texto, slot, nome, preco, nao }) => ({ texto, slot, nome, preco, nao })));
    void this.anda();
  }
  para(): void {
    if (!this.rodando && !this.lendo) return;
    this.vez++; this.fila = []; this.conta.etapa = 'parada';
    this.f.diz(this.info());
  }
  tira(id: string | null): void {
    if (id === null) { this.vez++; this.fila = []; this.itens = []; this.conta = vazio(); } else this.itens = this.itens.filter((x) => x.id !== id);
    this.f.diz(this.estado());
  }

  private async anda(): Promise<void> {
    if (this.rodando) return;
    this.rodando = true;
    const vez = this.vez;
    this.conta.etapa = 'calculando';
    this.f.diz(this.info());
    try {
      for (let x = this.fila.shift(); x && vez === this.vez; x = this.fila.shift()) {
        const chave = this.f.chave();
        let novo: Guardado<C> | null = null, porque = '';
        try {
          const r = await this.f.calcula(x.texto, x.slot);
          if (vez !== this.vez) return;
          if (r) novo = { ...x, id: randomUUID(), lugar: r.slot, c: r.c, chave, copiada: Date.now() }; else porque = 'não entra nesse espaço da build';
        } catch (e) { if (vez !== this.vez) return; porque = (e as Error).message; if (porque === PARADO) { this.fila = []; this.conta.etapa = 'parada'; break; } }
        this.conta.feitos++;
        if (!novo) { this.conta.fora.push({ nome: x.nome, porque }); this.f.diz(this.info()); continue; }
        const era = this.itens.findIndex((y) => y.texto === x.texto && y.slot === x.slot);
        if (era >= 0) { novo.id = this.itens[era].id; this.itens[era] = novo; } else this.itens.push(novo);
        if (this.itens.length > MAX) { this.itens.sort((a, b) => a.copiada - b.copiada).splice(0, this.itens.length - MAX); this.f.diz(this.estado()); } else this.f.diz({ ...this.info(), novo: this.mostra(novo, this.f.chave()) });
      }
    } finally {
      this.rodando = false;
      if (vez === this.vez) { if (this.conta.etapa === 'calculando') this.conta.etapa = 'pronto'; this.f.diz(this.info()); }
      // chegou coisa depois que a pessoa parou ou limpou
      if (this.fila.length) void this.anda();
    }
  }
}
