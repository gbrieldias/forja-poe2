import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Loja } from '../core/loja';
import { LojaMapas, relogio } from '../core/mapas';
import { SemRegistro } from '../features/tempos';

/** O tempo do mapa aberto e a próxima parada da Rota, por cima do jogo. */
@Component({
  selector: 'f-vista-mapa', changeDetection: ChangeDetectionStrategy.OnPush, imports: [SemRegistro],
  template: `<f-sem-registro />
    @if (m.e()) {
      @if (m.aqui(); as a) { <div class="linha"><div><strong>{{ a.nome }}</strong><p class="fraco num">T{{ a.tier }}{{ a.mortes ? ', ' + a.mortes + (a.mortes === 1 ? ' morte' : ' mortes') : '' }}{{ a.desde == null ? ', parado em AFK' : '' }}</p></div><b class="num" [class.ganho]="media() && m.tempo(a) <= media()">{{ r(m.tempo(a)) }}</b></div>
        @if (media()) { <p class="aux num">Sua média no T{{ a.tier }}: {{ r(media()) }}</p> } }
      @else { <div class="linha"><p class="fraco">Fora de mapa.@if (ultimo(); as u) { Último: {{ u.nome }} T{{ u.tier }}. }</p>@if (ultimo(); as u) { <b class="num">{{ r(u.tempo) }}</b> }</div> }
      @if (m.proxima(); as p) { <div class="prox"><p class="aux">Próxima parada do Atlas</p><strong class="ouro">{{ p.nome }}{{ p.tier ? ', T' + p.tier + ' ou maior' : '' }}</strong><p>{{ p.texto }}</p></div> }
      <button class="bt" (click)="loja.tenta('janela.abre', { rota: 'tempos' })">Ver todos os tempos</button>
    }`,
  styles: `:host { display: grid; gap: 10px; justify-items: start; } .linha { display: flex; align-items: center; gap: 12px; width: 100%; > :first-child { margin-right: auto; } > b { font-size: 26px; line-height: 1; } } .prox { display: grid; gap: 2px; border-top: 1px solid var(--linha); padding-top: 8px; width: 100%; }`,
})
export class VistaMapa {
  protected readonly loja = inject(Loja);
  protected readonly m = inject(LojaMapas);
  protected readonly r = relogio;
  protected readonly ultimo = computed(() => this.m.e()?.lista.at(-1) ?? null);
  protected readonly media = computed(() => { const t = this.m.aqui()?.tier, v = (this.m.e()?.lista ?? []).filter((x) => x.tier === t && x.vale); return v.length ? v.reduce((s, x) => s + x.tempo, 0) / v.length : 0; });
}
