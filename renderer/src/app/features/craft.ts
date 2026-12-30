import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { reserva, rotulo } from '../../../../shared/constantes';
import type { AvisoCraft } from '../../../../shared/pronto';
import type { AlvoCraft, AlvoGuardado, BaseCraft, OficinaCraft, PedidoCraft } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { nomePeca, tipoPeca } from '../shared/pecas';
import { VistaPronto } from '../shared/pronto';
import { dobra } from '../../../../shared/texto';

type Escolha = Pick<PedidoCraft, 'alvo' | 'nivel' | 'sai' | 'nova'>;
const VAZIA: Escolha = { sai: [], nova: false };
const TIPOS = /^(Weapon|Helmet|Body Armour|Gloves|Boots|Belt|Amulet|Ring)/;
/** o que a base dá, como o Path of Building a separa */
const DEFESAS = (s: string): string => s.split('/').map((x) => ({ Armour: 'Armadura', Evasion: 'Evasão', 'Energy Shield': 'Energy shield' })[x] ?? x).join(' e ');
/** Do atributo desejado aos caminhos até ele: que currency usar, em que ordem, quanto custa e o que pode dar errado. */
@Component({
  selector: 'f-oficina', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, VistaPronto],
  template: `<div class="pag"><div class="topo"><div><h1>Craft</h1><p>Escolha uma peça sua, ou uma base para fazer do zero, e o prefixo ou sufixo que você quer.</p></div></div>
    <div class="tres">
      <div class="col">
        <section class="quadro"><header><h2>Peça</h2></header>
          <div class="pecas">@for (p of pecas(); track p.slot) { <button [attr.aria-pressed]="!colada() && !base() && slot() === p.slot" (click)="abre(p.slot)"><f-arte class="caixinha" [peca]="p.peca" [t]="36" /><span><small>{{ rotulo(p.slot) }}</small><b class="corta" [class]="p.peca.rar">{{ nomePeca(p.peca) }}</b></span></button> } @empty { <p class="fraco">Traga a sua build em Builds salvas, cole uma peça ou escolha uma base aqui embaixo.</p> }</div>
          <label class="rot zero">Fazer do zero<select #b (change)="doZero(b.value)"><option value="" [selected]="!base()">Escolha a base</option>@for (g of bases(); track g.tipo) { <optgroup [label]="g.tipo">@for (x of g.l; track x.nome) { <option [value]="x.nome" [selected]="x.nome === base()">{{ x.rotulo }}</option> }</optgroup> }</select></label>
          <textarea #t rows="2" spellcheck="false" placeholder="Ou cole uma peça copiada no jogo com Ctrl+C" aria-label="Peça copiada no jogo" (input)="cola(t.value)"></textarea>@if (colada()) { <button class="bt" (click)="t.value = ''; colada.set('')">Voltar às minhas peças</button> }</section>
        @if (o(); as o) { <section class="quadro"><header><h2 [class]="o.rar">{{ o.nome }}</h2></header>
          <p class="fraco num">@if (!base()) { {{ o.base }}, }nível do item {{ o.ilvl }}. Prefixos {{ o.prefixos }}, sufixos {{ o.sufixos }}.</p>
          @if (!base()) { <label class="lin"><input type="checkbox" [checked]="esc().nova" (change)="muda({ nova: !esc().nova })">Aceito começar de outra base</label> }
          @if (!esc().nova && !base()) { <h3>O que pode sair da peça</h3><ul class="mods">@for (m of o.mods; track m.id + $index) { <li><button [disabled]="m.estado === 2" [attr.aria-pressed]="m.estado === 1" (click)="solta(m.id)"><span class="chip">{{ m.estado === 2 ? 'travado' : m.estado === 1 ? 'pode sair' : 'fica' }}</span><span>{{ m.texto }}<small class="fraco">{{ m.lado }}{{ m.tier ? ', ' + m.tier : '' }}{{ m.marca ? ', ' + m.marca : '' }}</small></span></button></li> } @empty { <li class="fraco">Esta peça não tem modificador.</li> }</ul> }
          @if (o.aviso) { <p class="aux">{{ o.aviso }}</p> }</section> }
      </div>
      <section class="quadro col atr"><header><h2>Atributo desejado</h2></header><input placeholder="Procurar atributo" aria-label="Procurar atributo" [value]="busca()" (input)="busca.set($any($event.target).value)">
        <div class="rolagem">@for (g of grupos(); track g.nome) { <h3>{{ g.nome }}</h3>@for (a of g.l; track a.id) { <button class="atrib" [attr.aria-pressed]="esc().alvo === a.id" (click)="muda({ alvo: a.id, nivel: undefined })"><span><b>{{ a.nome }}</b><small class="fraco">até {{ a.ate }}</small></span><span class="lado"><small>{{ a.lado }}{{ a.so ? ', ' + a.so : '' }}</small><small [class]="a.rende.includes('+') ? 'ganho' : 'fraco'">{{ a.tem ? 'já tem' : a.rende }}</small></span></button> } } @empty { <p class="fraco">{{ o() ? 'Nada com esse nome nesta base.' : indo() ? 'A lista aparece quando a peça for medida.' : 'Escolha uma peça.' }}</p> }</div></section>
      <div class="col">
        @if (loja.aj().meta; as m) { <section class="quadro meta"><header><h2>Avisar quando sair</h2><button class="bt" (click)="loja.tenta('ajustes.muda', { meta: null })">Limpar</button></header>
          <ul>@for (x of m.alvos; track x.id) { <li><span class="cresce"><b>{{ x.nome }}</b><small class="fraco num">T{{ x.tier }} ou melhor</small></span><button class="leve" [attr.aria-label]="'Tirar ' + x.nome" (click)="tira(x.id)">Tirar</button></li> }</ul>
          @if (m.alvos.length > 1) { <label class="lin">Parar quando tiver<select (change)="precisa(+$any($event.target).value)">@for (n of vezes(m.alvos.length); track n) { <option [value]="n" [selected]="n === m.precisa">{{ n === m.alvos.length ? 'todos' : n + ' deles' }}</option> }</select></label> }
          <p class="fraco">No jogo, depois de cada currency: mouse na peça, Ctrl+C e <b>{{ loja.aj().teclas.craft || 'a tecla do craft' }}</b>. A resposta é "pare, saiu" ou "continue".</p>
          <textarea rows="2" spellcheck="false" placeholder="Ou cole aqui a peça copiada, para conferir sem a tecla" aria-label="Peça para conferir" (paste)="confere($event)"></textarea>
          @if (visto(); as v) { <f-pronto [aviso]="v" /> }</section> }
        @if (o(); as o) {
          @if (o.alvo; as a) { <section class="quadro"><header><h2>{{ a.nome }}</h2><button class="bt so" title="Aceitar um tier mais fraco" aria-label="Aceitar um tier mais fraco" (click)="passo(1)">−</button><b class="num">T{{ a.tier }} de {{ a.de }}</b><button class="bt so" title="Exigir um tier mais forte" aria-label="Exigir um tier mais forte" (click)="passo(-1)">+</button></header><p>Quero pelo menos <b class="ouro">{{ a.texto }}</b>.</p>@if (a.recado) { <p class="alerta">{{ a.recado }}</p> }<button class="bt prim avisa" [disabled]="!!loja.ocupado()" (click)="avisa(o)">{{ marcado() ? 'Guardar este tier' : 'Avisar quando sair' }}</button></section>
            @if (!base()) { @for (c of o.caminhos; track $index) { <details class="quadro cam" [open]="$index === 0"><summary><b class="chance num" [class.ganho]="c.garantido">{{ c.chance }}</b><span class="cresce"><strong>{{ c.nome }}</strong>@if (c.variante) { <small class="fraco">{{ c.variante }}</small> }</span>@if (c.nova) { <span class="chip">outra base</span> }<span class="num ouro">{{ c.custo }}</span></summary>
              <ol>@for (p of c.passos; track $index) { <li><b class="num">{{ $index + 1 }}</b><span>{{ p.texto }}</span><span class="num fraco">{{ p.custo }}</span></li> }</ol>
              @for (x of c.riscos; track $index) { <p class="alerta">{{ x }}</p> }@for (x of c.notas; track $index) { <p class="fraco">{{ x }}</p> }
              @if (c.outras.length) { <h3>Mais barato ou mais fraco</h3>@for (x of c.outras; track $index) { <p class="aux num">{{ x }}</p> } }
              <p class="aux">Chance: {{ c.fonte }}. Regra: {{ c.confianca }}.@if (c.falta) { {{ c.falta }} }</p></details> } }
            @if (o.situacoes.length) { <details class="quadro sit" [open]="!!base()"><summary><h2>Melhor caminho em cada situação</h2></summary>
              @for (s of o.situacoes; track s.nome) { <section><h3>{{ s.nome }}</h3><p class="fraco">{{ s.texto }}</p>
                @for (f of s.l; track $index) { <div class="forma"><p class="val"><b class="chance num" [class.ganho]="f.garantido">{{ f.chance }}</b><small class="fraco">{{ f.qual }}</small></p>
                  <div><ol>@for (x of f.passos; track $index) { <li>{{ x }}</li> }</ol><p class="aux num">@if (f.vezes > 1) { Cerca de {{ f.vezes }} tentativas. }@if (f.ilvl) { Nível do item ideal: {{ f.ilvl }}. }Regra: {{ f.confianca }}. {{ f.aviso }}</p></div>
                  <p class="preco num"><b class="ouro">{{ f.medio || f.custo }}</b><small class="fraco">{{ f.medio ? 'em média até sair' : f.garantido ? 'uma vez' : 'por tentativa' }}</small>@if (f.medio) { <small class="fraco">{{ f.custo }} por tentativa</small> }</p></div> }
                @if (s.travas.length) { <details class="tr"><summary>O que dá para travar antes ({{ s.travas.length }})</summary><div class="rola"><table><tr><th>Modificador</th><th>Currency</th><th class="d">Média até travar</th></tr>@for (x of s.travas; track $index) { <tr><td>{{ x.texto }}<small class="fraco">{{ x.lado }}</small></td><td>{{ x.nome }}</td><td class="num d">{{ x.custo }}</td></tr> }</table></div></details> }
                @if (s.todas.length) { <details class="tr"><summary>Todas as formas ({{ s.todas.length }})</summary><div class="rola"><table><tr><th>Currency, na ordem</th><th class="d">Chance</th><th class="d">Custo médio</th><th class="d">Nível</th></tr>@for (x of s.todas; track $index) { <tr><td>{{ x.passos }}</td><td class="num d">{{ x.chance }}@if (x.vezes > 1) { <small class="fraco">{{ x.vezes }} vezes</small> }</td><td class="num d">{{ x.medio || x.custo }}<small class="fraco">{{ x.medio ? x.custo + ' cada' : 'cada' }}</small></td><td class="num d">{{ x.ilvl }}</td></tr> }</table></div></details> }</section> }
              <p class="aux">{{ o.pesos }} O custo não inclui as bases.</p></details> } }
          @else { <section class="quadro"><p class="fraco">Escolha um atributo na lista do meio para ver como chegar nele.</p></section> }
          <section class="quadro"><header><h2>Truques que funcionam</h2><span class="aux">os que servem aqui vêm primeiro</span></header>@for (x of truques(); track x.nome) { <details class="tr"><summary><span [class.ouro]="x.serve">{{ x.nome }}</span></summary><p>{{ x.texto }}</p><p class="aux">{{ x.confianca }}</p></details> }</section>
          <section class="quadro"><header><h2>Não funciona mais</h2></header>@for (x of o.mortos; track x.nome) { <details class="tr"><summary class="fraco">{{ x.nome }}</summary><p>{{ x.texto }}</p></details> }</section>
        } @else if (erro()) { <p class="faixa alerta">{{ erro() }}</p> } @else if (indo()) { <section class="quadro"><p class="fraco" role="status">Medindo cada atributo na sua build…</p></section> }
      </div>
    </div></div>`,
  styles: `.meta { display: grid; gap: 8px; > header { margin-bottom: 0; } li { display: flex; align-items: center; gap: 8px; padding: 5px 0; border-top: 1px solid var(--linha); } } .avisa { margin-top: 8px; } .tres { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); } @media (min-width: 900px) { .tres { grid-template-columns: minmax(0, 300px) minmax(0, 1fr); > :last-child { grid-column: 1 / -1; } } } @media (min-width: 1360px) { .tres { grid-template-columns: 290px minmax(0, 5fr) minmax(0, 7fr); > :last-child { grid-column: auto; } } } .col { display: grid; gap: 12px; min-width: 0; } .atr { gap: 8px; > header { margin-bottom: 0; } }
    small { display: block; } .pecas { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 2px; margin-bottom: 8px; button { display: flex; gap: 8px; align-items: center; padding: 4px 6px; border: 0; border-radius: 4px; background: none; text-align: left; min-width: 0; > span { min-width: 0; } b { display: block; } &:hover { background: var(--passa); } &[aria-pressed='true'] { background: var(--marcado); } } } textarea + .bt { margin-top: 8px; }
    h3 { margin: 10px 0 4px; } .mods button { display: flex; gap: 8px; align-items: baseline; width: 100%; padding: 4px; border: 0; border-radius: 4px; background: none; text-align: left; &:hover:enabled { background: var(--passa); } .chip { flex: none; width: 66px; justify-content: center; text-align: center; } &[aria-pressed='true'] .chip { background: var(--marcado); color: var(--ouro-claro); } }
    .rolagem { max-height: 760px; overflow: auto; } .atrib { display: flex; gap: 12px; justify-content: space-between; width: 100%; padding: 5px 8px; border: 0; border-radius: 4px; background: none; text-align: left; &:hover { background: var(--passa); } &[aria-pressed='true'] { background: var(--marcado); } .lado { flex: none; max-width: 42%; text-align: right; } }
    .cam summary { display: flex; gap: 12px; align-items: center; cursor: pointer; list-style: none; } .chance { flex: none; min-width: 74px; font-size: 16px; } .cam ol { margin: 10px 0 6px; li { display: grid; grid-template-columns: 22px 1fr auto; gap: 8px; padding: 4px 0; border-top: 1px solid var(--linha); } } .cam p { margin-top: 4px; } .sit { summary { cursor: pointer; h2 { display: inline; } } section { padding: 10px 0; border-top: 1px solid var(--linha); &:first-of-type { margin-top: 10px; } h3 { margin-top: 0; } } } .forma { display: grid; grid-template-columns: 88px minmax(0, 1fr) 104px; gap: 4px 12px; padding: 8px 0 0; ol { margin: 0; padding-left: 18px; list-style: decimal; } .val b { display: block; } .preco { text-align: right; } } @media (max-width: 700px) { .forma { grid-template-columns: minmax(0, 1fr); .preco { text-align: left; } } } .zero { margin-bottom: 8px; } .rola { overflow-x: auto; max-height: 420px; } table { width: 100%; border-collapse: collapse; th, td { padding: 4px 8px; border-top: 1px solid var(--linha); text-align: left; vertical-align: top; } th { color: var(--fraco); font-weight: 400; } .d { text-align: right; white-space: nowrap; } } .tr { padding: 4px 0; border-top: 1px solid var(--linha); summary { cursor: pointer; } p { margin: 4px 0 0 16px; } }`,
})
export class OficinaCraftTela {
  protected readonly loja = inject(Loja);
  protected readonly rotulo = rotulo;
  protected readonly nomePeca = nomePeca;
  protected readonly pecas = computed(() => { const c = this.loja.conta()?.conjunto ?? 1; return (this.loja.e().minha?.pecas ?? []).filter((p) => TIPOS.test(p.slot) && p.rar !== 'UNIQUE').map((p) => ({ slot: p.slot, peca: p })).sort((a, b) => Number(reserva(a.slot, c)) - Number(reserva(b.slot, c))); });
  private readonly minha = computed(() => this.loja.e().minha);
  private readonly pedido = signal('');
  protected readonly slot = computed(() => { const l = this.pecas(); return l.some((p) => p.slot === this.pedido()) ? this.pedido() : (l[0]?.slot ?? ''); });
  protected readonly colada = signal('');
  /** cada peça lembra o que foi escolhido para ela */
  private readonly escolhas = signal<Record<string, Escolha>>({});
  private readonly chave = computed(() => (this.base() ? `base:${this.base()}` : this.colada() ? 'colada' : this.slot()));
  /** a base escolhida para fazer do zero; vazia quando se parte de uma peça */
  protected readonly base = signal('');
  private readonly cruas = signal<BaseCraft[]>([]);
  protected readonly bases = computed(() => {
    const m = new Map<string, { nome: string; rotulo: string }[]>();
    for (const b of this.cruas()) { const t = tipoPeca({ tipo: b.tipo }); m.set(t, [...(m.get(t) ?? []), { nome: b.nome, rotulo: b.unico && b.sub ? DEFESAS(b.sub) : this.cruas().filter((x) => x.tipo === b.tipo).length === 1 ? t : `${b.nome}${b.n > 1 ? ` e mais ${b.n - 1}` : ''}` }]); }
    return [...m].map(([tipo, l]) => ({ tipo, l })).sort((a, b) => a.tipo.localeCompare(b.tipo, 'pt-BR'));
  });
  protected readonly esc = computed(() => this.escolhas()[this.chave()] ?? VAZIA);
  protected readonly o = signal<OficinaCraft | null>(null);
  protected readonly erro = signal('');
  protected readonly indo = signal(false);
  protected readonly busca = signal('');
  protected readonly grupos = computed(() => { const q = dobra(this.busca().trim()); return (this.o()?.grupos ?? []).map((g) => ({ nome: g.nome, l: g.l.filter((a: AlvoCraft) => !q || dobra(`${a.nome} ${a.ate}`).includes(q)) })).filter((g) => g.l.length); });
  protected readonly truques = computed(() => [...(this.o()?.truques ?? [])].sort((a, b) => Number(b.serve) - Number(a.serve)));
  private vez = 0;
  protected readonly visto = signal<AvisoCraft | null>(null);
  protected readonly marcado = computed(() => !!this.loja.aj().meta?.alvos.some((x) => x.id === this.o()?.alvo?.id));
  protected vezes(n: number): number[] { return Array.from({ length: n }, (_, i) => n - i); }
  /** Uma peça de cada vez: um atributo de outro tipo de peça começa a lista de novo. */
  protected avisa(o: OficinaCraft): void {
    const a = o.alvo!, x = o.grupos.flatMap((g) => g.l).find((l) => l.id === a.id), m = this.loja.aj().meta, antes = m?.tipo === o.tipo ? m.alvos.filter((l) => l.id !== a.id) : [];
    if (!x || o.nivel == null) return;
    if (antes.length >= 6) return this.loja.diz('Uma peça tem no máximo seis modificadores. Tire um antes.', 'perda');
    const novo: AlvoGuardado = { id: a.id, nome: a.nome, ate: x.ate, nivel: o.nivel, tier: a.tier }, alvos = [...antes, novo], todos = !m || m.tipo !== o.tipo || m.precisa === m.alvos.length;
    this.visto.set(null);
    void this.loja.tenta('ajustes.muda', { meta: { alvos, tipo: o.tipo, precisa: todos ? alvos.length : Math.min(m.precisa, alvos.length) } }, '', () => 'Guardado. No jogo, a tecla do craft diz se já saiu.');
  }
  protected tira(id: string): void { const m = this.loja.aj().meta!, alvos = m.alvos.filter((x) => x.id !== id); this.visto.set(null); void this.loja.tenta('ajustes.muda', { meta: alvos.length ? { ...m, alvos, precisa: Math.min(m.precisa, alvos.length) } : null }); }
  protected precisa(precisa: number): void { this.visto.set(null); void this.loja.tenta('ajustes.muda', { meta: { ...this.loja.aj().meta!, precisa } }); }
  protected async confere(e: ClipboardEvent): Promise<void> { e.preventDefault(); const texto = e.clipboardData?.getData('text').trim(); if (texto) this.visto.set((await this.loja.tenta('craft.pronto', { texto: texto.slice(0, 20_000) }, 'Lendo a peça')) ?? null); }
  constructor() {
    let antes = '';
    effect(() => {
      const c = this.chave(), e = this.esc(), raw = this.colada(), base = this.base(), slot = this.slot(); this.minha(); this.loja.conta();
      if (c !== antes) { antes = c; untracked(() => this.o.set(null)); }
      untracked(() => { if (c) void this.pede({ slot, ...(base ? { base } : raw ? { raw } : {}), ...e }); });
    });
    void this.loja.pede('craft.bases', undefined).then((l) => this.cruas.set(l)).catch(() => {});
  }
  private async pede(a: PedidoCraft): Promise<OficinaCraft | null> {
    const v = ++this.vez; this.indo.set(true); this.erro.set('');
    try { const r = await this.loja.pede('craft.caminhos', JSON.parse(JSON.stringify(a)) as PedidoCraft); if (v !== this.vez) return null; this.o.set(r); return r; }
    catch (e) { if (v === this.vez) { this.erro.set((e as Error).message); this.o.set(null); } return null; } finally { if (v === this.vez) this.indo.set(false); }
  }
  protected doZero(b: string): void { this.base.set(b); }
  protected abre(s: string): void { this.base.set(''); this.colada.set(''); this.pedido.set(s); }
  protected cola(t: string): void { if (/^(Item Class|Rarity): /m.test(t)) { this.escolhas.update((x) => ({ ...x, colada: VAZIA })); this.base.set(''); this.colada.set(t); } }
  protected muda(p: Partial<Escolha>): void { const k = this.chave(); this.escolhas.update((x) => ({ ...x, [k]: { ...(x[k] ?? VAZIA), ...p } })); }
  protected solta(id: string): void { const l = this.esc().sai; this.muda({ sai: l.includes(id) ? l.filter((x) => x !== id) : [...l, id] }); }
  /** a lista de tiers vem do mais forte para o mais fraco */
  protected async passo(passo: 1 | -1): Promise<void> { const raw = this.colada(), base = this.base(), r = await this.pede({ slot: this.slot(), ...(base ? { base } : raw ? { raw } : {}), ...this.esc(), passo }); if (r?.nivel != null) this.muda({ nivel: r.nivel }); }
}
