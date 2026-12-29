// As habilidades do personagem montado na Forja: gema, nível, qualidade, suportes e qual delas entra na conta.
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { NIVEL_GEMA } from '../../../../shared/constantes';
import type { Gema, GemaLista, HabilidadeJogo, ParteSkill, Registrado } from '../../../../shared/tipos';
import { NumPipe, entre } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { ComDica } from '../shared/dica';
import { Icone } from '../shared/icone';
import { Registro } from '../shared/registro';
import { dobra } from '../../../../shared/texto';

const MAX = 5;
@Component({
  selector: 'f-montar-skills', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, ComDica, Icone, NumPipe, Registro],
  template: `
    <div class="pilha">
      <section class="quadro"><header><h2>Suas habilidades</h2><span class="aux num">{{ l().length }}</span></header>
        <ul class="linhas">@for (s of l(); track s.en) { @let g = de(s.en); <li [class.aqui]="s.en === aberta()"><button class="ab" [attr.aria-expanded]="s.en === aberta()" (click)="abre(s.en)"><f-arte [gema]="{ nome: s.en, suporte: false }" [t]="38" /><span class="nm"><b [class]="'gem c-' + g.cor">{{ g.pt }}</b><small class="aux">{{ s.dada ? 'Vem de peça ou passiva' : 'nível ' + s.nivel }}{{ s.qualidade ? ', ' + s.qualidade + '%' : '' }}{{ s.suportes.length ? '' : ', sem suporte' }}</small></span></button>
            <span class="sups">@for (x of s.suportes; track x) { <f-arte [gema]="{ nome: x, suporte: true }" [t]="24" [title]="de(x).pt" /> }</span>@if (principal() === s.en) { <span class="marca ouro">principal</span> }</li> } @empty { <li class="fraco">Nenhuma ainda. Cole uma gema do jogo ou procure pelo nome.</li> }</ul>
        @if (dadas().length) { <h3>Vêm das suas peças ou passivas</h3><div class="chips">@for (g of dadas(); track g.nome) { <button class="chip" (click)="poe(g.nome, true)"><f-arte [gema]="{ nome: g.nome, suporte: false }" [t]="22" />{{ g.pt }}</button> }</div><p class="aux">Já estão na conta. Clique para dizer os suportes delas.</p> }
      </section>
      <section class="quadro"><header><h2>Ler tudo de uma vez</h2></header><p class="fraco prosa">No jogo, abra o painel de habilidades e aperte <kbd>{{ loja.aj().teclas.ler || 'a tecla de ler a tela' }}</kbd>. A Forja tira uma foto da janela, reconhece as habilidades, o nível e os suportes, e você só confere.@if (!loja.aj().teclas.ler) { Escolha a tecla em Painéis no jogo. }</p></section>
      <section class="quadro"><header><h2>Adicionar pelo nome</h2></header><input class="busca" placeholder="Nome da habilidade, em português ou inglês" aria-label="Procurar habilidade" [value]="busca()" (input)="busca.set($any($event.target).value)">
        @if (busca().trim().length > 1) { <ul class="linhas ach">@for (g of achadas(); track g.en) { <li><f-arte [gema]="{ nome: g.en, suporte: false }" [t]="30" /><span class="cresce nm"><b [class]="'gem c-' + g.cor">{{ g.pt }}</b>@if (g.pt !== g.en) { <small class="aux">{{ g.en }}</small> }</span><button class="bt" (click)="poe(g.en, false)">Adicionar</button></li> } @empty { <li class="fraco">Nenhuma habilidade com esse nome.</li> }</ul> }</section>
    </div>
    <div class="pilha">
      @if (sel(); as s) { @let g = de(s.en);
        <section class="quadro"><header><h2 class="tit"><f-arte [gema]="{ nome: s.en, suporte: false }" [t]="34" />{{ g.pt }}</h2><button class="leve so" title="Tirar esta habilidade" [attr.aria-label]="'Tirar ' + g.pt" (click)="tira()"><f-icone n="lixo" [t]="15" /></button></header>
          <div class="fila campos">
            @if (!s.dada) { <label class="rot">Nível da gema<input type="number" min="1" max="40" [value]="s.nivel" (change)="muda({ nivel: entre(+$any($event.target).value, 1, 40), total: undefined, exato: true })"></label>
              <label class="rot">Qualidade<input type="number" min="0" max="100" [value]="s.qualidade" (change)="muda({ qualidade: entre(+$any($event.target).value, 0, 100) })"></label> }
            <label class="rot">Conjunto de armas<select (change)="muda({ conjunto: $any(+$any($event.target).value) })"><option value="0" [selected]="!s.conjunto">Qualquer um</option><option value="1" [selected]="s.conjunto === 1">Só o 1</option><option value="2" [selected]="s.conjunto === 2">Só o 2</option>@if (s.conjunto === 3) { <option value="3" selected>Só o 3</option> }</select></label>
            @if (!s.dada) { <label class="lin"><input type="checkbox" [checked]="!!s.corr" (change)="muda({ corr: !s.corr })">Corrompida</label> }
          </div>
          @if (s.total) { <p class="alerta aux">O jogo mostra nível {{ s.total }}, e as peças registradas não chegam nele. A conta já usa o {{ s.total }}. Registre a peça que dá nível, e a Forja separa o bônus sozinha. Se a gema é corrompida, marque acima.</p> }
          <p class="aux">Use o nível da gema sem o bônus das peças: a Forja soma o bônus delas.@if (s.de === 'mao' && !s.dada) { O {{ s.nivel }} é o maior que o seu personagem usa, ou o que você digitou: confira no jogo. }</p>
          @if (calcula(); as id) { @if (principal() !== s.en) { <button class="bt" (click)="loja.tenta('build.ajusta', { skill: id })">Usar esta na conta do dano</button> } }
          @if (partes().length > 1) { <label class="rot parte">O que calcular nesta habilidade<select (change)="parte(+$any($event.target).value)">@for (p of partes(); track $index; let i = $index) { <option [value]="i" [selected]="s.parte?.i === p.i && s.parte?.id === p.id && s.parte?.s === p.s">{{ p.nome }}{{ p.dps > 0 ? ': ' + (p.dps | num) + ' DPS' : '' }}</option> }</select></label> }
        </section>
        <section class="quadro"><header><h2>Suportes</h2><span class="aux num">{{ s.suportes.length }} de {{ MAX }}</span></header>
          <ul class="linhas">@for (x of s.suportes; track x) { <li><f-arte [gema]="{ nome: x, suporte: true }" [t]="32" [fDica]="{ gema: comoGema(x) }" /><span class="cresce" [class]="'gem c-' + de(x).cor">{{ de(x).pt }}</span>@if (servem().size && !servem().has(x)) { <span class="marca alerta">não combina</span> }<button class="leve so" [attr.aria-label]="'Tirar ' + de(x).pt" title="Tirar" (click)="muda({ suportes: sem(s, x) })"><f-icone n="fecha" [t]="14" /></button></li> } @empty { <li class="fraco">Escolha abaixo os suportes que estão ligados nela no jogo.</li> }</ul>
          <div class="fila proc"><input class="cresce" placeholder="Procurar suporte por nome ou tipo" aria-label="Procurar suporte" [value]="buscaS()" (input)="buscaS.set($any($event.target).value)"><label class="lin"><input type="checkbox" [checked]="soServem()" (change)="soServem.set(!soServem())">Só os que combinam</label></div>
          @if (lendo()) { <p class="fraco">Vendo quais suportes combinam…</p> }
          <ul class="grade">@for (x of suportes(); track x.en) { <li><button [disabled]="s.suportes.length >= MAX" [fDica]="{ gema: comoGema(x.en) }" (click)="muda({ suportes: [...s.suportes, x.en] })"><f-arte [gema]="{ nome: x.en, suporte: true }" [t]="34" /><span [class]="'gem c-' + x.cor">{{ x.pt }}</span></button></li> } @empty { <li class="fraco">Nenhum suporte com esse nome{{ soServem() ? ' que combine com esta habilidade' : '' }}.</li> }</ul>
          @if (sobram() > 0) { <button class="leve" (click)="mais.set(mais() + 60)">Mostrar mais {{ sobram() }}</button> }
        </section>
        @if (meta(s)) { <section class="quadro"><header><h2>Habilidades dentro dela</h2></header><p class="fraco">Esta gema usa outras habilidades sozinha. Diga quais estão ligadas nela.</p>
          <ul class="linhas">@for (d of s.dentro ?? []; track d.en) { <li><f-arte [gema]="{ nome: d.en, suporte: false }" [t]="30" /><span class="cresce">{{ de(d.en).pt }}</span><label class="lin aux">nível<input type="number" min="1" max="40" [value]="d.nivel" (change)="nivelDentro(s, d.en, +$any($event.target).value)"></label><button class="leve so" [attr.aria-label]="'Tirar ' + de(d.en).pt" (click)="muda({ dentro: s.dentro!.filter((y) => y.en !== d.en) })"><f-icone n="fecha" [t]="14" /></button></li> }</ul>
          <input class="busca" placeholder="Procurar habilidade para ligar" aria-label="Procurar habilidade para ligar" [value]="buscaD()" (input)="buscaD.set($any($event.target).value)">
          <div class="chips">@for (x of dentro(); track x.en) { <button class="chip" (click)="liga(s, x.en)"><f-arte [gema]="{ nome: x.en, suporte: false }" [t]="22" />{{ x.pt }}</button> }</div></section> }
      } @else { <f-registro modo="gema" (feito)="veio($event)" /><section class="quadro"><p class="fraco prosa">A cópia do jogo traz a gema, o nível e a qualidade. Os suportes ligados nela não vêm junto: clique na habilidade e escolha.</p></section> }
    </div>`,
  styles: `:host { display: grid; gap: 12px; align-items: start; } @container (min-width: 780px) { :host { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); } }
    .ab { display: flex; flex: 1; gap: 10px; align-items: center; min-width: 0; padding: 2px 4px; background: none; border: 0; text-align: left; border-radius: 4px; &:hover { background: var(--passa); } } .nm { display: grid; min-width: 0; line-height: 1.25; } .aqui { background: var(--marcado); } .sups { display: flex; gap: 3px; flex-wrap: wrap; justify-content: flex-end; } .chips { display: flex; flex-wrap: wrap; gap: 5px; margin: 6px 0; } .chip:hover { border-color: var(--ouro); } h3 { margin-top: 12px; }
    .busca { width: 100%; } .ach { max-height: 340px; overflow: auto; margin-top: 6px; } .tit { display: flex; align-items: center; gap: 10px; } .campos { align-items: end; margin-bottom: 6px; } .parte { margin-top: 10px; } .bt { margin-top: 6px; } .linhas .bt { margin: 0; } .proc { margin: 10px 0 8px; }
    .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 5px; max-height: 420px; overflow: auto; button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 42px; padding: 3px 7px; text-align: left; line-height: 1.2; background: var(--fundo-2); border: 1px solid var(--linha); border-radius: 4px; &:hover:not(:disabled) { border-color: var(--ouro); background: var(--passa); } &:disabled { opacity: .5; } } }`,
})
export class MontarSkills {
  protected readonly loja = inject(Loja);
  protected readonly MAX = MAX;
  private readonly registro = viewChild(Registro);
  private readonly gemas = signal<GemaLista[]>([]);
  private readonly por = computed(() => new Map(this.gemas().map((g) => [g.en, g])));
  protected readonly l = computed(() => this.loja.e().perfil?.jogo?.skills ?? []);
  private readonly deQuem = computed(() => this.loja.e().perfil?.id ?? '');
  protected readonly aberta = linkedSignal<string, string>({ source: this.deQuem, computation: () => '' });
  protected readonly sel = computed((): HabilidadeJogo | null => this.l().find((s) => s.en === this.aberta()) ?? null);
  protected readonly busca = signal(''); protected readonly buscaS = signal(''); protected readonly buscaD = signal('');
  protected readonly soServem = signal(true); protected readonly mais = signal(60); protected readonly lendo = signal(false);
  protected readonly servem = signal(new Set<string>()); protected readonly partes = signal<(ParteSkill & { dps: number })[]>([]);
  protected readonly principal = computed(() => this.loja.skill()?.gema || this.loja.skill()?.nome || '');
  /** a habilidade aberta tem número na conta: dá para usá-la como principal */
  protected readonly calcula = computed(() => { const s = this.sel(); return s ? (this.loja.resumo()?.skills.find((x) => (x.gema || x.nome) === s.en)?.id ?? '') : ''; });
  protected readonly dadas = computed(() => { const tem = new Set(this.l().map((s) => s.en)), v = new Map<string, Gema>(); for (const g of this.loja.e().minha?.grupos ?? []) if (g.fonte) { const s = g.gemas.find((x) => !x.suporte); if (s && !tem.has(s.nome)) v.set(s.nome, s); } return [...v.values()]; });
  private acha(q: string, sup: boolean): GemaLista[] {
    const t = dobra(q.trim());
    const l = this.gemas().filter((g) => g.sup === sup && (!t || dobra(`${g.pt} ${g.en} ${g.jogo} ${sup ? g.marcas : ''}`).includes(t)));
    return t ? l.sort((a, b) => Number(!dobra(a.pt).startsWith(t)) - Number(!dobra(b.pt).startsWith(t))) : l;
  }
  protected readonly achadas = computed(() => { const tem = new Set(this.l().map((s) => s.en)); return this.acha(this.busca(), false).filter((g) => !tem.has(g.en)).slice(0, 40); });
  protected readonly dentro = computed(() => (this.buscaD().trim().length < 2 ? [] : this.acha(this.buscaD(), false).slice(0, 12)));
  private readonly todosS = computed(() => { const s = this.sel(), v = this.servem(); return this.acha(this.buscaS(), true).filter((g) => !s?.suportes.includes(g.en) && (!this.soServem() || !v.size || v.has(g.en))); });
  protected readonly suportes = computed(() => this.todosS().slice(0, this.mais()));
  protected readonly sobram = computed(() => this.todosS().length - this.mais());
  constructor() { void this.loja.pede('gemas.lista', null).then((l) => this.gemas.set(l), (e: Error) => this.loja.diz(e.message, 'perda')); }
  protected de(en: string): GemaLista { return this.por().get(en) ?? { en, pt: en, jogo: en, sup: false, cor: '' as never, marcas: '' }; }
  protected comoGema(en: string): Gema { const g = this.de(en); return { nome: en, pt: g.pt, suporte: g.sup, nivel: null, qualidade: 0, cor: g.cor, familia: en, grau: 0, ligada: true }; }
  protected meta(s: HabilidadeJogo): boolean { return !!s.dentro?.length || /\bMeta\b/.test(this.de(s.en).marcas); }
  protected readonly entre = (v: number, a: number, b: number): number => Math.round(entre(v || a, a, b, a));
  protected sem(s: HabilidadeJogo, x: string): string[] { return s.suportes.filter((y) => y !== x); }
  protected abre(en: string): void {
    if (this.aberta() === en) return this.aberta.set('');
    this.aberta.set(en); this.servem.set(new Set()); this.partes.set([]); this.buscaS.set(''); this.buscaD.set(''); this.mais.set(60);
    void this.confere();
  }
  /** O que combina quem diz é o Path of Building, com a habilidade já na build. */
  private async confere(): Promise<void> {
    const en = this.sel()?.en;
    if (!en) return;
    this.lendo.set(true);
    const [s, p] = await Promise.all([this.loja.pede('jogo.suportes', { en }).catch(() => []), this.loja.pede('jogo.partes', { en }).catch(() => [])]);
    // a pessoa já abriu outra habilidade: quem desliga o aviso é a conferência dela
    if (this.sel()?.en !== en) { if (!this.sel()) this.lendo.set(false); return; }
    this.lendo.set(false);
    this.servem.set(new Set(s)); this.partes.set(p);
    // a primeira parte não causa dano e outra causa: começa nessa, e a escolha fica à vista para a pessoa trocar
    const com = p.find((x) => x.dps > 0);
    if (com && !this.sel()!.parte && !(p[0].dps > 0)) this.muda({ parte: { i: com.i, id: com.id, s: com.s, nome: com.nome } });
  }
  private async guarda(skills: HabilidadeJogo[]): Promise<boolean> { return (await this.loja.tenta('jogo.skills', { skills })) !== null; }
  protected muda(a: Partial<HabilidadeJogo>): void { const en = this.aberta(); void this.guarda(this.l().map((s) => (s.en === en ? { ...s, ...a } : s))); }
  protected tira(): void { const en = this.aberta(); this.aberta.set(''); void this.guarda(this.l().filter((s) => s.en !== en)); }
  protected async poe(en: string, dada: boolean): Promise<void> {
    this.busca.set('');
    if (await this.guarda([...this.l(), { en, nivel: dada ? 1 : this.sugere(), qualidade: 0, suportes: [], conjunto: 0, de: 'mao', ...(dada ? { dada: true } : {}) }])) this.abre(en);
  }
  /** Ponto de partida, que a pessoa corrige: o maior nível de gema que um personagem deste nível usa. */
  private sugere(): number { return NIVEL_GEMA.filter((n) => n <= this.loja.nivel()).length; }
  protected parte(i: number): void { const p = this.partes()[i]; if (p) this.muda({ parte: { i: p.i, id: p.id, s: p.s, nome: p.nome }, parteDe: 'mao' }); }
  protected liga(s: HabilidadeJogo, en: string): void { this.buscaD.set(''); if (!s.dentro?.some((x) => x.en === en)) this.muda({ dentro: [...(s.dentro ?? []), { en, nivel: s.nivel, qualidade: 0 }] }); }
  protected nivelDentro(s: HabilidadeJogo, en: string, v: number): void { this.muda({ dentro: s.dentro!.map((x) => (x.en === en ? { ...x, nivel: this.entre(v, 1, 40) } : x)) }); }
  protected veio(r: Registrado): void {
    if (r.tipo !== 'gema') return;
    if (r.suporte) return this.registro()?.diz('fraco', 'Clique na habilidade em que ele está ligado e escolha-o na lista de suportes.');
    if (this.aberta() !== r.en) this.abre(r.en);
  }
}
