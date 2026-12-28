import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { agora, etapas } from '../../../../shared/agora';
import { rotulo } from '../../../../shared/constantes';
import type { EstadoMoedas } from '../../../../shared/tipos';
import { minimosResist } from '../../../../shared/veredito';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';

const RES = [['fire', 'FireResist', 'fogo'], ['cold', 'ColdResist', 'frio'], ['lightning', 'LightningResist', 'raio'], ['chaos', 'ChaosResist', 'caos']] as const;
/** Os passos, do mais importante para o menos. A mesma lista na tela e no painel do jogo. */
@Component({
  selector: 'f-passos', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol>@for (p of passos().slice(0, max()); track p.id) { <li [class.um]="$first"><b class="num">{{ $index + 1 }}</b><div><strong>{{ p.titulo }}</strong>@if (p.porque) { <p>{{ p.porque }}</p> }
      @if (p.faz.length && ($first || !curto())) { <ul>@for (f of p.faz; track f) { <li>{{ f }}</li> }</ul> }</div>
      <span class="bts">@if (p.vai; as v) { <button class="bt" (click)="loja.tenta('janela.abre', { rota: v[0] })">{{ v[1] }}</button> }@if (p.marca; as id) { <button class="bt" (click)="loja.tenta('mapas.marca', { id })">Já fiz</button> }</span></li> }
    @empty { <li class="fraco">{{ m.e() ? 'Nada pendente pelo que a Forja consegue ver.' : 'Lendo o registro do jogo…' }}</li> }</ol>`,
  styles: `:host { display: block; container-type: inline-size; } ol > li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 2px 12px; align-items: start; padding: 12px 0; border-top: 1px solid var(--linha); &:first-child { border: 0; } > b { color: var(--fraco); text-align: center; } strong { color: var(--titulo); } p { margin: 2px 0 0; } }
    ul { margin: 6px 0 0; padding-left: 18px; list-style: disc; color: var(--texto-2); li + li { margin-top: 3px; } } .bts { display: grid; gap: 6px; }
    .um { > b { color: var(--ouro); } strong { font-size: 18px; color: var(--ouro-claro); } } ol > li:not(:has(> div)) { display: block; } @container (max-width: 520px) { ol > li { grid-template-columns: 20px minmax(0, 1fr); .bts { grid-column: 2; justify-self: start; display: flex; margin-top: 4px; &:empty { display: none; } } } .um strong { font-size: 16px; } }`,
})
export class Passos {
  protected readonly loja = inject(Loja);
  protected readonly m = inject(LojaMapas);
  readonly max = input(20);
  /** no painel do jogo, só o primeiro passo diz como fazer */
  readonly curto = input(false);
  private readonly moedas = signal<EstadoMoedas | null>(null);
  constructor() { void this.loja.pede('moedas.estado', null).then((v) => this.moedas.set(v), () => undefined); }
  /** as duas chaves do Arbiter of Divinity, na moeda que se usa para esse valor */
  private readonly entrada = computed(() => {
    const v = this.moedas(), a = v?.itens.find((x) => x.nome === 'Origin Spark'), b = v?.itens.find((x) => x.nome === 'Origin Cradle');
    if (!v || !a || !b) return '';
    const d = a.divine + b.divine, n = (x: number): string => x.toLocaleString('pt-BR', { maximumFractionDigits: x < 10 ? 1 : 0 });
    return d >= 1 ? `${n(d)} Divine Orb` : v.exalted ? `${n(d * v.exalted)} Exalted Orb` : '';
  });
  protected readonly passos = computed(() => {
    const e = this.loja.e(), f = this.loja.conta()?.ficha, g = this.loja.dif()?.prioridades[0];
    // peça do autor do guia ou personagem pela metade: a resistência da conta não é a da pessoa
    const minha = !!f && !!e.perfil && e.perfil.origem.tipo !== 'guia' && !(e.falta ?? []).some((x) => x.estado === 'pendente' || x.estado === 'parcial');
    const min = minimosResist(this.loja.aj().regua, e.perfil?.filtros?.resist);
    const resist = minha ? RES.flatMap(([k, c, nome]) => { const tem = f[c], x = min[k]; return x != null && tem != null && tem < x ? [{ nome, tem, min: x }] : []; }) : null;
    return agora({ mapas: this.m.e(), nivel: this.loja.nivel(), resist, entrada: this.entrada(), guia: g ? g.texto.replace(/ em (Weapon \d(?: Swap)?|Helmet|Body Armour|Gloves|Boots|Belt|Amulet|Ring \d)$/, (_, s: string) => ' em ' + rotulo(s)) : '' });
  });
}

@Component({
  selector: 'f-agora', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Passos],
  template: `<div class="pag"><div class="topo"><div><h1>O que fazer agora</h1><p>Do mais importante para o menos. Muda sozinho enquanto você joga.</p></div></div>
    @if (etapas(); as l) { <ol class="etapas" aria-label="Etapas do endgame">@for (e of l; track e.id) { <li [class]="e.estado" [attr.aria-current]="e.estado === 'agora' ? 'step' : null"><span>{{ e.nome }}</span><b class="num">{{ e.estado === 'feita' ? 'Feita' : e.de > 1 ? e.tem + ' de ' + e.de : e.estado === 'agora' ? 'Agora' : 'Depois' }}</b><i><b [style.width.%]="100 * e.tem / e.de"></b></i></li> }</ol> }
    <section class="quadro"><f-passos /></section>
    <p class="aux">A ordem do endgame é a do Fubgun na 1.0, e o Maxroll concorda com o começo. O resto sai do registro do jogo, das contas da sua build e do guia que você segue. O que a Forja não consegue ver, ela não supõe.</p></div>`,
  styles: `.quadro, .etapas, .aux { max-width: 960px; } .etapas { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-bottom: 12px; li { display: grid; gap: 2px; padding: 9px 12px; border: 1px solid var(--linha); border-radius: 8px; background: var(--painel); color: var(--texto-2); > b { font-size: 13px; font-weight: 500; } i { height: 4px; margin-top: 4px; border-radius: 2px; background: var(--campo); overflow: hidden; b { display: block; height: 100%; background: var(--ouro); } } }
    .agora { border-color: var(--ouro-escuro); > span { color: var(--ouro-claro); } } .feita { > b { color: var(--ganho); } i b { background: var(--ganho); } } }`,
})
export class Agora {
  private readonly m = inject(LojaMapas);
  protected readonly etapas = computed(() => { const e = this.m.e(); return e?.ligado && (e.lista.length || e.rota.paradas.some((p) => p.feita)) ? etapas(e) : null; });
}
