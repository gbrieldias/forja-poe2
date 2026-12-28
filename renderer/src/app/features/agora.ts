import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { agora } from '../../../../shared/agora';
import { rotulo } from '../../../../shared/constantes';
import { minimosResist } from '../../../../shared/veredito';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';

const RES = [['fire', 'FireResist', 'fogo'], ['cold', 'ColdResist', 'frio'], ['lightning', 'LightningResist', 'raio'], ['chaos', 'ChaosResist', 'caos']] as const;
/** Os passos, do mais importante para o menos. A mesma lista na tela e no painel do jogo. */
@Component({
  selector: 'f-passos', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol>@for (p of passos().slice(0, max()); track p.id) { <li [class.um]="$first"><b class="num">{{ $index + 1 }}</b><div><strong>{{ p.titulo }}</strong>@if (p.porque) { <p>{{ p.porque }}</p> }@if (p.como) { <p class="fraco">{{ p.como }}</p> }</div>@if (p.vai; as v) { <button class="bt" (click)="loja.tenta('janela.abre', { rota: v[0] })">{{ v[1] }}</button> }</li> }
    @empty { <li class="fraco">{{ m.e() ? 'Nada pendente pelo que a Forja consegue ver.' : 'Lendo o registro do jogo…' }}</li> }</ol>`,
  styles: `:host { display: block; container-type: inline-size; } li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 2px 12px; align-items: start; padding: 11px 0; border-top: 1px solid var(--linha); &:first-child { border: 0; } > b { color: var(--fraco); text-align: center; } strong { color: var(--titulo); } p { margin: 2px 0 0; } }
    .um { > b { color: var(--ouro); } strong { font-size: 18px; color: var(--ouro-claro); } } li:not(:has(> div)) { display: block; } @container (max-width: 520px) { li { grid-template-columns: 20px minmax(0, 1fr); .bt { grid-column: 2; justify-self: start; margin-top: 4px; } } .um strong { font-size: 16px; } }`,
})
export class Passos {
  protected readonly loja = inject(Loja);
  protected readonly m = inject(LojaMapas);
  readonly max = input(20);
  protected readonly passos = computed(() => {
    const e = this.loja.e(), f = this.loja.conta()?.ficha, g = this.loja.dif()?.prioridades[0];
    // peça do autor do guia ou personagem pela metade: a resistência da conta não é a da pessoa
    const minha = !!f && !!e.perfil && e.perfil.origem.tipo !== 'guia' && !(e.falta ?? []).some((x) => x.estado === 'pendente' || x.estado === 'parcial');
    const min = minimosResist(this.loja.aj().regua, e.perfil?.filtros?.resist);
    const resist = minha ? RES.flatMap(([k, c, nome]) => { const tem = f[c], x = min[k]; return x != null && tem != null && tem < x ? [{ nome, tem, min: x }] : []; }) : null;
    return agora({ mapas: this.m.e(), nivel: this.loja.nivel(), resist, guia: g ? g.texto.replace(/ em (Weapon \d(?: Swap)?|Helmet|Body Armour|Gloves|Boots|Belt|Amulet|Ring \d)$/, (_, s: string) => ' em ' + rotulo(s)) : '' });
  });
}

@Component({
  selector: 'f-agora', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Passos],
  template: `<div class="pag"><div class="topo"><div><h1>O que fazer agora</h1><p>Do mais importante para o menos. Muda sozinho enquanto você joga.</p></div></div>
    <section class="quadro"><f-passos /></section>
    <p class="aux">Sai do registro do jogo, da Rota e do Atlas, das contas da sua build e do guia que você segue. O que a Forja não consegue ver, ela não supõe.</p></div>`,
  styles: '.quadro { max-width: 900px; }',
})
export class Agora {}
