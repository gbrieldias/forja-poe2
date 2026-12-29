import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ESPACOS, rotulo } from '../../../../shared/constantes';
import { pontos } from '../../../../shared/objetivos';
import type { Efeito, Medidas, PecaRef } from '../../../../shared/tipos';
import { PctPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { ComDica } from '../shared/dica';
import { Falta, Item, Lado, nomePeca, SeletorFase } from '../shared/pecas';

/** Lugar de cada espaço na figura, como no inventário do jogo. Os que quase ninguém tem só aparecem com peça dentro. */
const LUGAR: Record<string, string> = { 'Weapon 1': 'a1', Helmet: 'el', 'Weapon 2': 'a2', 'Body Armour': 'pe', Amulet: 'am', 'Ring 1': 'r1', 'Ring 2': 'r2', Gloves: 'lu', Belt: 'ci', Boots: 'bo', 'Flask 1': 'f1', 'Flask 2': 'f2', 'Charm 1': 'c1', 'Charm 2': 'c2', 'Charm 3': 'c3' };
const SEGUNDO: Record<string, string> = { ...LUGAR, 'Weapon 1 Swap': 'a1', 'Weapon 2 Swap': 'a2' };
const RAROS = ['Ring 3', 'Weapon 1 Set 3', 'Weapon 2 Set 3'];
/** Onde está a peça que a referência usa em outro espaço. */
export const noConjunto = (s: string): string => `${/Swap$/.test(s) ? 'no set 2' : /Set 3$/.test(s) ? 'no set 3' : /^Weapon/.test(s) ? 'no set 1' : 'em ' + rotulo(s).toLowerCase()}`;
@Component({
  selector: 'f-vista-pecas', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Item, Arte, ComDica, PctPipe], host: { '[class.mini]': 'mini()', '[class.duas]': '!outra() && !compara()' },
  template: `
    <section class="quadro bon" aria-label="Equipamento">
      @if (temSegundo()) { <div class="grupo" role="group" aria-label="Conjunto de armas"><button [attr.aria-pressed]="!dois()" (click)="troca(false)">Armas 1</button><button [attr.aria-pressed]="dois()" (click)="troca(true)">Armas 2</button></div> }
      <div class="boneco">
      @for (e of espacos(); track e.slot) {
        <button class="nicho" [style.grid-area]="e.area" [class]="e.p?.rar ?? 'nada'" [class.mini-nicho]="e.pequeno" [attr.aria-pressed]="e.slot === aberto()" [attr.aria-label]="rotulo(e.slot) + ': ' + e.nome" [fDica]="e.dica" (click)="aberto.set(e.slot)">
          @if (e.p) { <f-arte [peca]="e.p" [l]="1" [a]="1" [diz]="semFigura(e.slot, e.p)" /> } @else { <small>{{ rotulo(e.slot) }}</small> }
          @if (e.marca) { <b class="marca" [class]="e.tom" [title]="e.marca">{{ e.marca }}</b> }
        </button>
      }</div>
      @if (joias().length) { <div class="joias" aria-label="Jewels">@for (j of joias(); track j.no) { <button class="nicho joia" [class]="j.peca.rar" [attr.aria-label]="j.nome" [fDica]="{ peca: j.peca, slot: 'Jewel' }" [attr.aria-pressed]="aberto() === 'joia ' + j.no" (click)="aberto.set('joia ' + j.no)"><f-arte [peca]="j.peca" [t]="mini() ? 26 : 34" [diz]="mini() ? '' : 'Jewel'" /></button> }</div> }
    </section>
    <section class="quadro">
      <header><h2>{{ aberto().startsWith('joia') ? 'Jewel' : rotulo(aberto()) }}</h2>@if (!mini() && !ref() && peca() && trocavel()) { <button class="bt" (click)="vai('/comparar')">Comparar</button><button class="bt" [disabled]="!!loja.ocupado()" (click)="preco()">Consultar preço</button><button class="bt" (click)="vai('/melhorar')">Melhorar</button>@if (aceitaRuna()) { <button class="bt" (click)="vai('/runas')">Trocar runas</button> } }</header>
      @if (inteira(); as p) {
        <f-item [peca]="p" />
        @if (!mini()) {
          <div class="fila acoes">@if (!loja.simples()) { <button class="bt" [disabled]="!!loja.ocupado()" (click)="pesa()">Quanto cada atributo pesa</button> }
          @if (loja.e().perfil?.pecas?.[aberto()]) { <button class="bt" (click)="loja.tenta('build.larga', { slot: aberto() }, '', $any(voltou))">Voltar à peça da build</button> }</div>
          @if (efeitos(); as l) { <table class="num"><thead><tr><th>Atributo</th><th class="n">No objetivo</th><th class="n">DPS</th><th class="n">EHP</th></tr></thead><tbody>@for (x of l; track $index) { <tr><td>{{ x.pt || x.t }}</td><td class="n" [class]="tom(ganho(x.v))"><b>{{ ganho(x.v) | pct }}</b></td><td class="n" [class]="tom(x.v.dps ?? 0)">{{ x.v.dps ?? 0 | pct }}</td><td class="n" [class]="tom(x.v.ehp ?? 0)">{{ x.v.ehp ?? 0 | pct }}</td></tr> } @empty { <tr><td class="fraco" colspan="4">Nenhum atributo desta peça muda a conta.</td></tr> }</tbody></table> }
        }
      } @else if (peca(); as p) { <div class="cabe"><f-arte [peca]="p" [l]="70" [a]="88" /><div><strong [class]="p.rar">{{ p.nome || nomePeca(p) }}</strong>@if (p.basePt && p.basePt !== p.nome) { <span class="fraco">{{ p.basePt }}</span> }</div></div><ul class="mods">@for (l of p.pt; track $index) { <li>{{ l }}</li> }</ul>
      } @else { <p class="fraco">Nada equipado aqui.</p> }
    </section>
    @if (outra() || compara()) { <section class="quadro">
      <header><h2>{{ ref() ? 'A sua' : 'Na referência' }}</h2></header>
      @if (outra(); as o) { <div class="cabe"><f-arte [peca]="o" [l]="70" [a]="88" /><div><strong [class]="o.rar">{{ nomePeca(o) }}</strong>@if (o.basePt && o.basePt !== nomePeca(o)) { <span class="fraco">{{ o.basePt }}</span> }</div></div><ul class="mods">@for (l of o.pt; track $index) { <li>{{ l }}</li> }</ul> }
      @else { <p class="fraco">{{ ref() ? 'Você não tem peça neste espaço, ou ela é igual.' : loja.fase() ? 'A referência não traz outra peça para este espaço.' : '' }}</p> }
    </section> }`,
  styles: `
    :host { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); align-items: start; }
    @container (min-width: 780px) { :host { grid-template-columns: 432px minmax(0, 1fr); } } @container (min-width: 1180px) { :host(:not(.duas)) { grid-template-columns: 432px minmax(0, 1fr) minmax(0, 1fr); } }
    :host(.duas) f-item { max-width: 560px; }
    .bon { display: grid; gap: 10px; justify-items: center; padding: 10px; }
    .boneco { display: grid; gap: 6px; justify-content: center; grid-template-columns: repeat(8, var(--c)); grid-auto-rows: var(--c); --c: 46px; grid-template-areas: 'a1 a1 . el el . a2 a2' 'a1 a1 . el el am a2 a2' 'a1 a1 r1 pe pe r2 a2 a2' 'a1 a1 . pe pe . a2 a2' 'lu lu . pe pe . bo bo' 'lu lu . ci ci . bo bo' 'f1 . c1 c2 c3 . . f2' 'f1 . . . . . . f2'; }
    .nicho { position: relative; display: grid; place-items: center; padding: 3px; border: 1px solid var(--linha-2); border-radius: 4px; background: var(--campo); min-width: 0; min-height: 0; overflow: hidden;
      &:not(.joia) f-arte { width: 100% !important; height: 100% !important; } small { color: var(--apagado); font-size: 11.5px; text-align: center; line-height: 1.2; } b { position: absolute; left: 3px; right: 3px; bottom: 3px; font-size: 11px; line-height: 16px; font-weight: 500; padding: 0 4px; overflow: hidden; text-overflow: ellipsis; text-align: center; }
      &:hover { background: var(--passa); } &[aria-pressed='true'] { background: var(--marcado); outline: 1px solid var(--ouro); outline-offset: -1px; } }
    .mini-nicho { small { font-size: 10px; } b { display: none; } } .joias { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; border-top: 1px solid var(--linha); padding-top: 10px; width: 100%; }
    .nada { background: var(--fundo-2); border-style: dashed; border-color: var(--linha); } .UNIQUE { border-color: var(--l-unico); } .RARE { border-color: var(--l-raro); } .MAGIC { border-color: var(--l-magico); }
    .cabe { display: flex; gap: 14px; align-items: center; > div { display: grid; min-width: 0; } strong { font-size: 15px; } }
    .mods { margin-top: 4px; li { color: var(--explicito); padding: 1px 0; } } .acoes { margin: 10px 0 6px; }
    :host(.mini) { grid-template-columns: 316px minmax(0, 1fr); gap: 10px; .bon { grid-row: span 2; } .boneco { --c: 32px; gap: 4px; } small { display: none; } } @container (max-width: 560px) { :host(.mini) { grid-template-columns: minmax(0, 1fr); } }`,
})
export class VistaPecas {
  protected readonly loja = inject(Loja);
  private readonly rota = inject(Router);
  readonly slot = input('');
  protected readonly nomePeca = nomePeca;
  readonly ref = input(false);
  readonly mini = input(false);
  /** sem imagem: o nome nas caixas grandes, o espaço nas pequenas */
  protected semFigura(slot: string, p: PecaRef): string { return /Ring|Amulet|Charm|Flask/.test(slot) ? rotulo(slot) : nomePeca(p); }
  protected readonly rotulo = rotulo;
  protected readonly tom = tom;
  protected readonly aberto = linkedSignal(() => this.slot() || 'Weapon 1');
  private readonly peso = signal<{ de: string; l: Efeito[] } | null>(null);
  /** a medida só vale para esta peça, nesta build, com esta conta */
  private readonly deQuem = computed(() => JSON.stringify([this.aberto(), this.inteira()?.linhas, this.loja.e().perfil?.id, this.loja.conta()?.dps, this.loja.conta()?.ficha['TotalEHP']]));
  private readonly fase = computed(() => (this.ref() ? this.loja.fase() : this.loja.e().minha));
  /** qual par de armas está na figura */
  protected readonly dois = linkedSignal(() => /Swap$/.test(this.slot()));
  protected readonly temSegundo = computed(() => !!this.fase()?.pecas.some((p) => /Swap$/.test(p.slot)));
  protected troca(sim: boolean): void { this.dois.set(sim); if (/^Weapon/.test(this.aberto())) this.aberto.set(sim ? 'Weapon 1 Swap' : 'Weapon 1'); }
  protected readonly espacos = computed(() => {
    const f = this.fase(), segundo = this.dois() && this.temSegundo(), lugar = segundo ? Object.entries(SEGUNDO).filter(([s]) => !/^Weapon \d$/.test(s)) : Object.entries(LUGAR);
    return [...lugar, ...RAROS.filter((s) => f?.pecas.some((x) => x.slot === s)).map((s) => [s, 'auto'])].map(([slot, area]) => {
      const p = f?.pecas.find((x) => x.slot === slot) ?? null, d = this.loja.dif()?.pecas.find((x) => x.slot === slot), i = this.ref() ? null : (this.loja.resumo()?.pecas[slot] ?? null), unica = p?.rar === 'UNIQUE';
      const trocada = !this.ref() && !!this.loja.e().perfil?.pecas[slot], falta = this.ref() && !!d && !d.igual && unica, onde = this.ref() && d?.onde && unica ? noConjunto(d.onde) : '';
      return { slot, area, p, nome: i?.nomePt ?? (p ? nomePeca(p) : 'vazio'), pequeno: /^(Ring|Amulet|Belt|Flask|Charm)/.test(slot), dica: p ? { peca: i ?? p, slot } : null, marca: trocada ? 'trocada' : falta ? 'você não tem' : onde, tom: trocada ? 'ouro' : falta ? 'alerta' : 'ganho' };
    });
  });
  protected readonly peca = computed((): PecaRef | null => this.joias().find((j) => 'joia ' + j.no === this.aberto())?.peca ?? this.fase()?.pecas.find((x) => x.slot === this.aberto()) ?? null);
  protected readonly inteira = computed(() => (this.ref() ? null : this.loja.resumo()?.pecas[this.aberto()] ?? null));
  /** sem referência escolhida não há o que pôr na terceira coluna, e a peça fica com o espaço */
  protected readonly compara = computed(() => !this.mini() && (this.ref() || !!this.loja.fase()));
  protected readonly outra = computed(() => (this.ref() ? this.loja.e().minha : this.loja.fase())?.pecas.find((x) => x.slot === this.aberto() && x.linhas.join() !== this.peca()?.linhas.join()) ?? null);
  protected readonly joias = computed(() => (this.fase()?.passivas?.joias ?? []).map((j) => ({ ...j, peca: { slot: 'Jewel', nome: j.nome, base: j.base, basePt: j.base, rar: j.rar ?? '', linhas: j.linhas, pt: j.pt, runas: 0 } satisfies PecaRef })));
  protected readonly efeitos = computed(() => (this.peso()?.de === this.deQuem() ? this.peso()!.l : null));
  /** Comparar e melhorar só existem para os espaços que a conta troca. */
  protected readonly trocavel = computed(() => (ESPACOS as readonly string[]).includes(this.aberto()));
  /** Só arma e armadura ganham encaixe; joia só quando já veio com runa. */
  protected readonly aceitaRuna = computed(() => /^(Weapon|Helmet|Body Armour|Gloves|Boots)/.test(this.aberto()) || !!this.peca()?.runas);
  protected ganho(v: Medidas): number { return pontos(v, this.loja.objetivo()); }
  protected readonly voltou = (): string => 'Voltou a peça da build.';
  protected vai(r: string): void { void this.rota.navigate([r], { queryParams: { slot: this.aberto() } }); }
  protected async preco(): Promise<void> { const a = await this.loja.tenta('item.atual', { slot: this.aberto() }); if (a?.raw) { this.loja.paraPreco.set(a.raw); void this.rota.navigate(['/precos']); } }
  protected async pesa(): Promise<void> {
    const slot = this.aberto(), de = this.deQuem(), a = await this.loja.tenta('item.atual', { slot });
    const l = a?.raw ? await this.loja.tenta('item.linhas', { slot, raw: a.raw }, 'Medindo cada atributo') : null;
    if (l) this.peso.set({ de, l });
  }
}
@Component({
  selector: 'f-equipamento', changeDetection: ChangeDetectionStrategy.OnPush, imports: [VistaPecas, Falta, Lado, SeletorFase, RouterLink],
  template: `<div class="pag"><div class="topo"><div><h1>Equipamento</h1><p>{{ ref() ? 'As peças que o guia usa nesta fase.' : 'As peças que entram na conta agora.' }}</p></div>@if (ref()) { <f-fase /> } @else if (loja.e().perfil?.jogo) { <a class="bt" routerLink="/montar" [queryParams]="{ passo: 'pecas' }">Registrar peças</a> }<f-lado [ref]="ref()" (muda)="ref.set($event)" /></div>@if (ref() ? loja.fase() : loja.e().minha) { <f-vista-pecas [ref]="ref()" [slot]="slot()" /> } @else { <f-falta /> }</div>`,
})
export class Equipamento { protected readonly loja = inject(Loja); readonly slot = input(''); protected readonly ref = signal(false); }
