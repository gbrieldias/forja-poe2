// A janela Mercado de Melhorar equipamento. Quem calcula os pesos, monta a pesquisa, avalia e ordena é o Path of Building original, num processo só dele
// (ajudante/crates/motor/src/mercado.lua). Aqui fica o caminho entre ele, a página oficial e a tela. Uma pesquisa por clique: nada se repete sozinho.
import type { Marco } from '../../../shared/andamento';
import { somasResist, type AchadoTrader, type EstadoTrader, type FichaTrader, type GuardaTrader, type LinhaTrader, type OpcoesTrader, type OrdemTrader, type PesoTrader, type ResultadoTrader, type SomaTrader, type ValoresTrader } from '../../../shared/trader';
import type { ItemLido, MinimosResist } from '../../../shared/tipos';
import { PARADO, type Ajudante } from '../pob/ajudante';
import { leSomas, link, semNenhum } from '../trade/busca';

export interface FonteTrader {
  /** a build aberta; `chave` muda quando a conta mudaria */
  build: () => { chave: string; nome: string; xml: () => Promise<string> };
  liga: () => string;
  /** unidades de cada moeda por Divine Orb */
  cotacao: () => Record<string, number>;
  separa: (texto: string) => Promise<{ l: ItemLido[]; total: number | null }>;
  /** o texto de cada peça no formato do Path of Building; nulo quando a base não é conhecida */
  crus: (textos: string[]) => Promise<(string | null)[]>;
  /** `frases`: atributos do site, com # no lugar do valor */
  traduz: (nomes: string[], frases: string[]) => Promise<{ nomes: string[]; frases: string[] }>;
  /** o mínimo de cada resistência nesta build */
  minimos: () => MinimosResist;
  guarda: () => GuardaTrader;
  salva: (g: GuardaTrader) => void;
  diz: (m: Marco | null) => void;
  /** abre a página oficial; termina quando a lista foi entregue em `recebe` */
  site: (url: string, mais: boolean) => Promise<void>;
}
interface Aberta { versao: string; habilidade: string; linhas: LinhaTrader[]; stats: EstadoTrader['metricas']; pesos: PesoTrader[]; paginas: number }
interface Avaliada { itens: Omit<AchadoTrader, 'preco' | 'anuncio'>[]; ordem: Partial<Record<OrdemTrader, number[]>>; fora: number; antes: FichaTrader }
interface Anuncio { id: string; item_string: string; preco: [number, string, string] | null }
interface Pesquisa { r: ResultadoTrader; consulta: string; valores: ValoresTrader; lidos: Anuncio[]; chave: string; /** quantos anúncios entram na conta: 10 por página pedida, como no original */ limite: number }

/** Uma pesquisa grande demora: quatro mil passivas no Megalomaniac levam um minuto. */
const PRAZO = 90_000;
const porMais = (v: Record<string, number>): Record<string, number> => Object.fromEntries(Object.entries(v).filter(([, x]) => x > 0).map(([k, x]) => [k, 1 / x]));

export class Trader {
  private aberta: { chave: string; geracao: number; a: Aberta } | null = null;
  private pesquisas = new Map<number, Pesquisa>();
  /** os campos que a janela de cada espaço tem */
  private campos = new Map<number, string[]>();
  private esperando: { linha: number; mais: boolean } | null = null;
  private vez = 0;
  private fila: Promise<unknown> = Promise.resolve();
  constructor(private readonly aj: Ajudante, private readonly f: FonteTrader) {}

  /** O que muda a conta: a build, a liga, os pesos e o tipo de venda. */
  private chave(): string { const g = this.f.guarda(); return JSON.stringify([this.f.build().chave, this.f.liga(), g.pesos ?? null, g.venda ?? 1, g.paginas ?? 2]); }
  /** Um pedido por vez, na ordem: o motor guarda o que está aberto. */
  private emFila<T>(f: () => Promise<T>): Promise<T> { const p = this.fila.then(f, f); this.fila = p.catch(() => undefined); return p; }

  private async abreMotor(): Promise<Aberta> {
    const b = this.f.build(), chave = this.chave(), g = this.f.guarda(), era = this.aberta;
    if (era?.chave === chave && era.geracao === this.aj.geracao && this.aj.pid) return era.a;
    const mesma = era && era.geracao === this.aj.geracao && this.aj.pid && JSON.parse(era.chave)[0] === b.chave;
    this.aberta = null;
    const a = await this.aj.pede<Aberta>('abre', { ...(mesma ? {} : { xml: await b.xml() }), liga: this.f.liga(), divines: porMais(this.f.cotacao()), pesos: g.pesos ?? [], tipoDeVenda: g.venda ?? 1, ...(g.paginas ? { paginas: g.paginas } : {}) }, PRAZO);
    const com = a.linhas.filter((l) => l.peca), t = await this.f.traduz(com.flatMap((l) => [l.peca!.nome, l.peca!.base]), []).catch(() => null);
    if (t) com.forEach((l, i) => { const p = l.peca!; p.nomePt = p.rar === 'UNIQUE' || p.rar === 'RELIC' ? t.nomes[2 * i] : p.nome; p.basePt = t.nomes[2 * i + 1]; });
    this.aberta = { chave, geracao: this.aj.geracao, a };
    return a;
  }
  /** Os mínimos que a proteção usa agora; vazio com ela desligada. */
  private trava(): string { const m = this.f.minimos(); return this.f.guarda().resist && Object.values(m).some((x) => x != null) ? JSON.stringify(m) : ''; }
  private porVez(): number { return 10 * (this.f.guarda().paginas ?? 2); }
  private valores(l: LinhaTrader): ValoresTrader { const g = this.f.guarda(); return { ...g.comum, ...g.mods?.[l.unico ? l.nome : l.slot] }; }
  private linha(a: Aberta, linha: number): LinhaTrader { const l = a.linhas.find((x) => x.linha === linha); if (!l) throw new Error('Esse espaço não existe mais nesta build. Abra a tela de novo.'); return l; }
  private monta(a: Aberta): EstadoTrader {
    const b = this.f.build(), g = this.f.guarda(), chave = this.chave(), trava = this.trava();
    return { resist: !!g.resist, minimos: this.f.minimos(), versao: a.versao, liga: this.f.liga(), build: b.nome, habilidade: a.habilidade, linhas: a.linhas, metricas: a.stats, pesos: a.pesos, venda: g.venda ?? 1, paginas: g.paginas ?? a.paginas, ordem: g.ordem ?? 'StatValue',
      valores: Object.fromEntries(a.linhas.map((l) => [l.linha, this.valores(l)])), resultados: [...this.pesquisas.values()].map((p) => ({ ...p.r, velho: p.chave !== chave, travaVelha: p.r.trava !== trava })) };
  }

  /** Outra build aberta: as linhas e os resultados são outros. */
  esquece(): void { this.para(); this.pesquisas.clear(); this.aberta = null; }
  abre(): Promise<EstadoTrader> { return this.emFila(async () => this.monta(await this.abreMotor())); }
  opcoes(linha: number, tipoJoia?: number): Promise<OpcoesTrader> {
    return this.emFila(async () => {
      this.linha(await this.abreMotor(), linha);
      const o = await this.aj.pede<OpcoesTrader>('opcoes', { linha, ...(tipoJoia ? { tipoJoia } : {}) }), limpa = (t: string) => t.replace(/ \(Pseudo\)$/, '');
      if (o.mods) { const t = await this.f.traduz([], o.mods.map((m) => limpa(m.t))).catch(() => null); if (t) o.mods.forEach((m, i) => { m.pt = t.frases[i] + (/ \(Pseudo\)$/.test(m.t) ? ' (soma)' : ''); }); }
      this.campos.set(linha, [...Object.keys(o.marcas), ...Object.keys(o.escolhas), ...Object.keys(o.numeros)]);
      return o;
    });
  }
  /** Pesos, tipo de venda, páginas e ordem. Trocar os pesos refaz a conta do que já veio, como no original. */
  ajusta(x: Pick<GuardaTrader, 'resist' | 'pesos' | 'venda' | 'paginas' | 'ordem'>): Promise<EstadoTrader> {
    return this.emFila(async () => {
      const g = { ...this.f.guarda(), ...x };
      if (x.pesos && !x.pesos.length) delete g.pesos;
      this.f.salva(g);
      const a = await this.abreMotor();
      if (x.pesos) for (const p of this.pesquisas.values()) await this.avalia(p);
      return this.monta(a);
    });
  }

  /** "Pesquisar": pesos, consulta, página oficial, conta e ordem. */
  async busca(linha: number, valores: ValoresTrader): Promise<ResultadoTrader> {
    const vez = ++this.vez, parou = () => { if (vez !== this.vez) throw new Error(PARADO); };
    try {
      const p = await this.emFila(async (): Promise<Pesquisa> => {
        parou();
        this.f.diz({ texto: 'Abrindo a build no Path of Building.', de: 0, ate: 0.12 });
        const a = await this.abreMotor(), l = this.linha(a, linha);
        parou();
        const { exige, bloqueia, ...comum } = valores, g = this.f.guarda(), onde = l.unico ? l.nome : l.slot;
        // campo que este espaço não tem fica como estava para os outros
        const antes = Object.fromEntries(Object.entries(g.comum ?? {}).filter(([k]) => !this.campos.get(linha)?.includes(k)));
        this.f.salva({ ...g, comum: { ...antes, ...comum }, mods: { ...g.mods, [onde]: { ...(exige?.length ? { exige } : {}), ...(bloqueia?.length ? { bloqueia } : {}) } } });
        const trava = this.trava();
        let somas: SomaTrader[] = [];
        if (trava) {
          this.f.diz({ texto: 'Vendo quanto de resistência o item precisa ter.', de: 0.08, ate: 0.12 });
          const x = await this.aj.pede<{ antes?: FichaTrader; sem?: FichaTrader; com?: FichaTrader }>('lisa', { linha, valores }, PRAZO);
          if (x.antes && x.sem && x.com) somas = somasResist(x.antes, x.sem, x.com, this.f.minimos());
          parou();
        }
        const { total } = await this.aj.pede<{ total: number }>('executa', { linha, valores, ...(somas.length ? { somas } : {}) });
        for (;;) {
          const x = await this.aj.pede<{ feitos: number; total: number; consulta?: string }>('anda', { ms: 250 }, PRAZO);
          if (vez !== this.vez) { await this.aj.pede('para', {}); parou(); }
          if (x.consulta) return { consulta: x.consulta, valores, lidos: [], limite: this.porVez(), chave: this.chave(), r: { linha, url: link(this.f.liga(), JSON.parse(x.consulta)), total: null, lidos: 0, fora: 0, itens: [], ordem: {}, semOrdem: false, ajuste: '', antes: {}, somas, trava } };
          const n = Math.max(1, total);
          this.f.diz({ texto: `Calculando o peso de cada modificador: ${Math.min(x.feitos, n)} de ${n}.`, de: 0.12 + 0.33 * Math.min(1, x.feitos / n), ate: 0.45 });
        }
      });
      return await this.vai(p, false, vez);
    } finally { if (vez === this.vez) { this.f.diz(null); this.esperando = null; } }
  }
  /** Mais anúncios da mesma pesquisa: a página desce uma vez. */
  async mais(linha: number): Promise<ResultadoTrader> {
    const p = this.pesquisas.get(linha), vez = ++this.vez;
    if (!p) throw new Error('Pesquise este espaço primeiro.');
    try {
      p.limite += this.porVez();
      // a página costuma trazer mais do que foi pedido: o que já veio não precisa dela de novo
      if (p.lidos.length >= p.limite) { await this.emFila(async () => { await this.abreMotor(); await this.avalia(p); }); return p.r; }
      return await this.vai(p, true, vez);
    } finally { if (vez === this.vez) { this.f.diz(null); this.esperando = null; } }
  }
  /** O passo seguinte de SearchWithQueryWeightAdjusted, com outro mínimo de pontos. No original ele se repete sozinho; aqui, a cada clique. */
  async refina(linha: number): Promise<ResultadoTrader> {
    const p = this.pesquisas.get(linha), vez = ++this.vez;
    if (!p) throw new Error('Pesquise este espaço primeiro.');
    try {
      const c = await this.emFila(async () => { await this.abreMotor(); return this.proxima(p); });
      if (!c) throw new Error('Esta pesquisa já está no ponto: não há o que ajustar.');
      return await this.vai({ ...p, consulta: c, lidos: [], limite: this.porVez(), r: { ...p.r, url: link(this.f.liga(), JSON.parse(c)), itens: [], ordem: {} } }, false, vez);
    } finally { if (vez === this.vez) { this.f.diz(null); this.esperando = null; } }
  }
  private maior = new Map<number, number>();
  private async proxima(p: Pesquisa): Promise<string | null> { return (await this.aj.pede<{ consulta?: string }>('ajusta', { consulta: p.consulta, total: p.r.total ?? 0, maior: this.maior.get(p.r.linha) ?? 0 })).consulta ?? null; }

  private async vai(p: Pesquisa, mais: boolean, vez: number): Promise<ResultadoTrader> {
    if (vez !== this.vez) throw new Error(PARADO);
    const era = this.pesquisas.get(p.r.linha);
    this.pesquisas.set(p.r.linha, p);
    this.esperando = { linha: p.r.linha, mais };
    try { await this.f.site(p.r.url, mais); } catch (e) { if (era && !p.lidos.length && this.pesquisas.get(p.r.linha) === p) this.pesquisas.set(p.r.linha, era); throw e; }
    if (vez !== this.vez) throw new Error(PARADO);
    return this.pesquisas.get(p.r.linha)!.r;
  }
  /** O andamento da página, no trecho dela na barra. */
  marca(m: Marco | null): void { this.f.diz(m && { texto: m.texto, de: 0.45 + 0.4 * m.de, ate: 0.45 + 0.4 * m.ate }); }
  /** A lista de anúncios, uma vez por clique. `linha` diz de qual espaço; sem ela, vale o da última pesquisa. */
  async recebe(texto: string, linha = this.esperando?.linha): Promise<{ novos: number; r: ResultadoTrader }> {
    const p = linha == null ? undefined : this.pesquisas.get(linha);
    if (!p) throw new Error('Escolha um espaço e pesquise primeiro.');
    const { texto: limpo, emOrdem, maior } = leSomas(texto), nenhum = semNenhum(texto);
    this.f.diz({ texto: 'Separando os anúncios.', de: 0.86, ate: 0.9 });
    const { l, total } = nenhum ? { l: [], total: 0 } : await this.f.separa(limpo);
    if (!l.length && !nenhum) throw new Error('Nenhuma peça encontrada. Espere a lista de anúncios abrir e tente de novo.');
    const crus = await this.f.crus(l.map((x) => x.texto)), tem = new Map(p.lidos.map((x) => [x.item_string, x]));
    if (maior != null) this.maior.set(p.r.linha, maior);
    let novos = 0;
    l.forEach((x, i) => { const c = crus[i]; if (!c) return; const ja = tem.get(c); if (ja) { ja.preco = x.preco ?? ja.preco; return; } novos++; const a: Anuncio = { id: `${p.r.linha}-${p.lidos.length + 1}`, item_string: c, preco: x.preco }; tem.set(c, a); p.lidos.push(a); });
    p.r = { ...p.r, total: total ?? p.r.total, lidos: p.lidos.length + crus.filter((c) => !c).length, semOrdem: emOrdem === false };
    this.f.diz({ texto: `Calculando ${Math.min(p.limite, p.lidos.length)} de ${p.lidos.length} anúncios na sua build.`, de: 0.9, ate: 1 });
    await this.emFila(async () => { await this.abreMotor(); await this.avalia(p); });
    return { novos, r: p.r };
  }
  /** Filtra, põe a qualidade, copia as runas, calcula e ordena: tudo no código original. */
  private async avalia(p: Pesquisa): Promise<void> {
    const itens = p.lidos.slice(0, p.limite);
    const v = await this.aj.pede<Avaliada>('avalia', { linha: p.r.linha, valores: p.valores, consulta: p.consulta, itens: itens.map((x) => ({ id: x.id, item_string: x.item_string, ...(x.preco ? { amount: x.preco[0], currency: x.preco[1] } : {}) })) }, PRAZO);
    const lido = new Map(p.lidos.map((x) => [x.id, x])), t = await this.f.traduz(v.itens.flatMap((x) => [x.nome, x.base]), []).catch(() => null);
    const total = p.r.total, prox = total == null ? null : await this.proxima(p);
    p.chave = this.chave();
    p.r = { ...p.r, ordem: v.ordem, fora: v.fora, antes: v.antes, ajuste: !prox || total == null ? '' : total >= 10_000 ? 'muitos' : 'poucos',
      itens: v.itens.map((x, i) => ({ ...x, preco: lido.get(x.id)?.preco ?? null, anuncio: lido.get(x.id)!.item_string, ...(t ? { nomePt: x.rar === 'UNIQUE' ? t.nomes[2 * i] : x.nome, basePt: t.nomes[2 * i + 1] } : {}) })) };
  }
  item(linha: number, id: string): AchadoTrader { const x = this.pesquisas.get(linha)?.r.itens.find((y) => y.id === id); if (!x) throw new Error('Essa peça saiu da lista. Pesquise de novo.'); return x; }
  url(linha: number): string { const p = this.pesquisas.get(linha); if (!p) throw new Error('Pesquise este espaço primeiro.'); return p.r.url; }
  tira(linha: number): Promise<EstadoTrader> { this.pesquisas.delete(linha); return this.abre(); }
  /** Cancela o que estiver em curso, sem perder os resultados que já vieram. */
  para(): void { this.vez++; this.esperando = null; this.f.diz(null); }
}
