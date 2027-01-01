import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { MECANICAS, type Mecanica } from '../../../../shared/atlas-rota';
import { ETAPAS, GRUPOS, INVESTE, PRIORIDADES, type Etapa, type GrupoObjetivo, type Investe, type Objetivo, type Prioriza } from '../../../../shared/estrategias';
import { PAPEL } from '../../../../shared/conselho-farm';
import { LojaNav } from '../core/nav';

/** "O que você quer fazer?": o objetivo, sempre à vista, e os ajustes, escondidos até alguém querer. */
@Component({
  selector: 'f-objetivo-nav', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="quadro">
    @if (!aberto()) { <div class="atual"><div><span class="aux">Seu objetivo</span><h2>{{ nav.nome() }}</h2><p class="fraco">{{ nav.objetivo()?.d }}@if (nav.feitos(); as n) { {{ n === 1 ? '1 mapa feito' : n + ' mapas feitos' }} desde que você escolheu. }</p></div>@if (!nav.perfil().objetivo) { <p class="aux">Você ainda não escolheu. A Forja está seguindo {{ nav.escolhido()?.farm ? 'o seu farm' : 'a progressão do Atlas' }}.</p> }<button class="bt prim" (click)="abre.set(true)">{{ nav.perfil().objetivo ? 'Trocar objetivo' : 'Escolher objetivo' }}</button></div> }
    @else { <header><div><h2>O que você quer fazer?</h2><p class="aux">Escolha um objetivo para receber uma rota personalizada.</p></div>@if (nav.perfil().objetivo) { <button class="leve" (click)="abre.set(false)">Fechar</button> }</header>
      <div class="grupos">@for (g of grupos(); track g.id) { <div role="radiogroup" [attr.aria-label]="g.nome"><h3>{{ g.nome }}</h3>@for (o of g.l; track o.id) { <button role="radio" [attr.aria-checked]="o.id === nav.escolhido()?.id" (click)="escolhe(o)"><b>{{ o.nome }}</b><small>{{ o.d }}</small></button> }</div> }</div> }
    @if (nav.escolhido()?.escolhe === 'mecanica') { <label class="rot">Mecânica<select (change)="nav.muda({ mecanica: $any($event.target).value || null })"><option value="">Escolha</option>@for (m of mecs; track m[0]) { <option [value]="m[0]" [selected]="m[0] === nav.perfil().mecanica">{{ m[1] }}</option> }</select></label> }
    @if (nav.escolhido()?.conselho) { @if (nav.sugeridos().length) { <div class="sug" role="radiogroup" aria-label="Estratégias sugeridas">@for (s of nav.sugeridos(); track s.o.id) { <button role="radio" [attr.aria-checked]="s.o.id === nav.objetivo()?.id" (click)="nav.muda({ mecanica: s.o.mecanica ?? null })"><span class="aux">{{ papel[s.c.papel] }}</span><b>{{ s.c.nome }}</b><small>{{ s.o.d }}</small><small>{{ s.c.porque[0] }}</small>@if (tipo(s.o.farm); as t) { <small>Rende: {{ t }}</small> }@if (s.c.atencao) { <small class="alerta">{{ s.c.atencao }}</small> }</button> }</div> } @else { <p class="aux">{{ nav.fa.espera() ? 'Esperando a conta da sua build…' : 'Ainda não há conselho de farm. Escolha uma mecânica na lista.' }}</p> } }
    <details><summary>Ajustes: {{ resumo() }}</summary>
      <div class="aj"><label class="rot">Prioridade<select (change)="nav.muda({ prioridade: $any($event.target).value })">@for (p of prios; track p[0]) { <option [value]="p[0]" [selected]="p[0] === nav.perfil().prioridade">{{ p[1].nome }}</option> }</select></label>
        <label class="rot">Investimento<select (change)="nav.muda({ investe: $any($event.target).value })">@for (p of investes; track p[0]) { <option [value]="p[0]" [selected]="p[0] === nav.perfil().investe">{{ p[1] }}</option> }</select></label>
        <label class="rot">Tempo para jogar<select (change)="nav.muda({ tempo: +$any($event.target).value })">@for (t of tempos; track t[0]) { <option [value]="t[0]" [selected]="t[0] === nav.perfil().tempo">{{ t[1] }}</option> }</select></label>
        <label class="rot">Rota de até<select (change)="nav.muda({ mapas: +$any($event.target).value })">@for (n of limites; track n) { <option [value]="n" [selected]="n === nav.perfil().mapas">{{ n }} {{ n === 1 ? 'mapa' : 'mapas' }}</option> }</select></label>
        <label class="rot">Maior tier já feito<select (change)="nav.muda({ etapa: $any($event.target).value })"><option value="" [selected]="!nav.perfil().etapa">{{ nav.lido().etapa ? 'Pelo registro: ' + etapas[nav.lido().etapa!] : 'Não sei' }}</option>@for (e of listaEtapas; track e[0]) { <option [value]="e[0]" [selected]="e[0] === nav.perfil().etapa">{{ e[1] }}</option> }</select></label>
        <label class="rot">Árvore principal do Atlas<select (change)="nav.muda({ atlas: $any($event.target).value })"><option value="" [selected]="!nav.perfil().atlas">{{ nav.lido().atlas ? 'Pelo registro: ' + nav.lido().atlas!.tem + ' de ' + nav.lido().atlas!.de : 'Não sei' }}</option><option value="falta" [selected]="nav.perfil().atlas === 'falta'">Ainda faltam pontos</option><option value="cheio" [selected]="nav.perfil().atlas === 'cheio'">Completa</option></select></label></div>
      <p class="aux">{{ prioridade() }}@if (nav.perfil().tempo && !nav.situacao().porMapa) { A Forja ainda não sabe o seu ritmo: o tempo passa a valer depois de alguns mapas no registro do jogo. }</p>
      <label class="lin"><input type="checkbox" [checked]="nav.perfil().guardar" (change)="nav.muda({ guardar: $any($event.target).checked })">Desviar do que vale mais deixar para depois</label>
      <h3>Não passar por</h3><div class="mecs">@for (m of mecs; track m[0]) { <button class="bt" [attr.aria-pressed]="nav.perfil().evitar.includes(m[0])" (click)="evita(m[0])">{{ m[1] }}</button> }</div></details></section>`,
  styles: `.quadro { display: grid; gap: 10px; > header { margin-bottom: 0; } header p { margin: 0; } } .atual { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; > :first-child { margin-right: auto; } h2 { font-size: 18px; color: var(--ouro-claro); } p { margin: 0; } }
    .grupos { display: grid; gap: 14px 18px; grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); > div { display: grid; gap: 2px; align-content: start; } h3 { padding: 0 9px 3px; } }
    [role=radio] { display: grid; gap: 1px; text-align: left; padding: 6px 9px; background: none; border: 1px solid transparent; border-radius: var(--raio); small { color: var(--fraco); font-size: 12px; line-height: 1.3; } &:hover { background: rgb(255 255 255 / .05); } &[aria-checked=true] { background: var(--marcado); border-color: var(--borda-ouro); b { color: var(--ouro-claro); } } }
    .sug { display: grid; gap: 8px; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); [role=radio] { border-color: var(--linha-2); align-content: start; } .alerta { color: var(--alerta); } } summary { cursor: pointer; color: var(--texto-2); font-size: 13px; } details[open] { display: grid; gap: 10px; summary { margin-bottom: 10px; } } details p, details h3, details .lin { margin-top: 8px; }
    .aj { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); } .mecs { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 5px; .bt { min-height: 27px; padding: 1px 9px; font-size: 12.5px; } }`,
})
export class ObjetivoNav {
  protected readonly nav = inject(LojaNav);
  readonly mudou = output<void>();
  protected readonly abre = signal(false);
  protected readonly aberto = computed(() => this.abre() || (!this.nav.perfil().objetivo && !this.nav.fa.atlas()));
  protected readonly etapas = ETAPAS; protected readonly papel = PAPEL;
  protected readonly listaEtapas = Object.entries(ETAPAS) as [Etapa, string][];
  protected readonly prios = Object.entries(PRIORIDADES) as [Prioriza, { nome: string; d: string }][];
  protected readonly investes = Object.entries(INVESTE) as [Investe, string][];
  protected readonly mecs = (Object.entries(MECANICAS) as [Mecanica, string][]).filter(([m]) => m !== 'outro' && m !== 'especial');
  protected readonly limites = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20];
  protected readonly tempos: [number, string][] = [[0, 'Sem limite'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas']];
  protected readonly grupos = computed(() => (Object.entries(GRUPOS) as [GrupoObjetivo, string][]).map(([id, nome]) => ({ id, nome, l: (this.nav.base()?.objetivos ?? []).filter((o) => o.grupo === id) })));
  protected readonly prioridade = computed(() => PRIORIDADES[this.nav.perfil().prioridade].d + ' ');
  protected readonly resumo = computed(() => { const p = this.nav.perfil(), t = this.tempos.find((x) => x[0] === p.tempo); return [PRIORIDADES[p.prioridade].nome.toLowerCase(), `investimento ${INVESTE[p.investe].toLowerCase()}`, p.tempo ? (t?.[1] ?? `${p.tempo} minutos`) : `até ${p.mapas} ${p.mapas === 1 ? 'mapa' : 'mapas'}`, p.evitar.length ? `sem ${p.evitar.map((m) => MECANICAS[m]).join(', ')}` : ''].filter(Boolean).join(', '); });
  protected escolhe(o: Objetivo): void { this.abre.set(false); void this.nav.escolhe(o.id); this.mudou.emit(); }
  protected evita(m: Mecanica): void { const l = this.nav.perfil().evitar; this.nav.muda({ evitar: l.includes(m) ? l.filter((x) => x !== m) : [...l, m] }); }
  /** O que o farm rende, tirado do guia dele. */
  protected tipo(farm = ''): string { const v = this.nav.fa.farms()?.farms.find((f) => f.id === farm)?.niveis.find((x) => x.id === this.nav.nivel()); return v ? v.rende.split(/\. /)[0].replace(/\.$/, '') : ''; }
}
