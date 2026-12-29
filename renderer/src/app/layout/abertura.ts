import { ChangeDetectionStrategy, Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import LOGO from '../../../public/arte/marca/logo.svg' with { loader: 'text' };

/** Cada faísca: para onde vai, a partir da bigorna, e quando sai. */
const FAISCAS = [[-150, -70, 0], [-96, -128, 39], [-34, -150, 13], [38, -146, 52], [104, -118, 0], [156, -60, 32], [-122, -24, 58], [128, -18, 65]];
const DURA = 2560, SAI = 480;
/** Enquanto o logo se forma, nada abre por cima dele. */
export const abrindo = signal(new URLSearchParams(location.search).has('abre') && !matchMedia('(prefers-reduced-motion: reduce)').matches);

/** O logo se formando quando o programa abre. A janela só pede (`?abre`) na primeira vez, com as animações ligadas; clique ou tecla pula. */
@Component({
  selector: 'f-abertura', changeDetection: ChangeDetectionStrategy.OnPush, encapsulation: ViewEncapsulation.None,
  host: { '(window:keydown)': 'sai()' },
  template: `@if (ve()) { <div class="abertura" [class.indo]="indo()" role="img" aria-label="Forja" (click)="sai()"><div class="cena"><div class="desenho" [innerHTML]="logo"></div><i class="clarao"></i>@for (f of faiscas; track $index) { <i class="faisca" [style.--x.px]="f[0]" [style.--y.px]="f[1]" [style.animation-delay.ms]="560 + f[2]"></i> }</div></div> }`,
  styles: `
    .abertura { position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center; background: linear-gradient(145deg, #191b20, #0b0c0f); cursor: pointer; -webkit-app-region: no-drag;
      &.indo { opacity: 0; transition: opacity ${SAI}ms ease-in !important; pointer-events: none; }
      .cena { position: relative; width: min(560px, 62vw); aspect-ratio: 1912 / 322; } .desenho, svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .p { opacity: 0; transform-box: fill-box; animation: ab-letra .65s cubic-bezier(.2, .7, .2, 1) both; }
      .bigorna { transform-origin: 50% 100%; animation: ab-cai .60s cubic-bezier(.5, 0, .9, .6) both, ab-bate .31s ease-out .60s; }
      .chama { transform-origin: 50% 100%; animation: ab-chama .91s ease-out .61s both; }
      .f { animation-delay: .73s; } .o { animation-delay: .83s; } .r { animation-delay: .94s; } .j { animation-delay: 1.04s; } .a { animation-delay: 1.14s; }
      .gema { transform-origin: 50% 50%; animation: ab-gema .55s cubic-bezier(.2, 1.4, .4, 1) 1.46s both; } .luz { transform-origin: 50% 50%; animation: ab-luz 1.04s ease-out 1.51s both; }
      .clarao { position: absolute; left: 15%; top: 50%; width: 46%; aspect-ratio: 1; translate: -50% -50%; border-radius: 50%; background: radial-gradient(closest-side, rgb(255 190 92 / .5), transparent); opacity: 0; animation: ab-clarao .78s ease-out .55s; }
      .faisca { position: absolute; left: 20%; top: 7%; width: 7px; height: 7px; border-radius: 50%; background: #ffd58a; opacity: 0; animation: ab-faisca .81s cubic-bezier(.1, .7, .5, 1); }
    }
    @keyframes ab-cai { from { opacity: 0; transform: translateY(-60%) scale(1.06); } 50% { opacity: 1; } to { opacity: 1; transform: none; } }
    @keyframes ab-bate { 35% { transform: scale(1.03, .93); } }
    @keyframes ab-chama { from { opacity: 0; transform: scale(.6, .1); filter: brightness(6); } 35% { opacity: 1; transform: scale(1.04, 1.12); filter: brightness(5); } to { opacity: 1; transform: none; filter: none; } }
    @keyframes ab-letra { from { opacity: 0; transform: translateX(-26px); } to { opacity: 1; transform: none; } }
    @keyframes ab-gema { from { opacity: 0; transform: scale(.2); } to { opacity: 1; transform: none; } }
    @keyframes ab-luz { from { opacity: 0; transform: scale(.3); } 45% { opacity: 1; transform: scale(1.7); } to { opacity: 1; transform: none; } }
    @keyframes ab-clarao { from { opacity: 1; transform: scale(.4); } to { opacity: 0; transform: scale(1.25); } }
    @keyframes ab-faisca { from { opacity: 1; transform: none; } to { opacity: 0; transform: translate(var(--x), var(--y)) scale(.3); } }
  `,
})
export class Abertura {
  protected readonly faiscas = FAISCAS;
  protected readonly logo = inject(DomSanitizer).bypassSecurityTrustHtml(LOGO);
  protected readonly ve = abrindo;
  protected readonly indo = signal(false);
  constructor() {
    if (!this.ve()) return;
    // recarregar a janela não repete a abertura
    history.replaceState(history.state, '', location.pathname + location.hash);
    setTimeout(() => this.sai(), DURA);
  }
  protected sai(): void { if (!this.ve() || this.indo()) return; this.indo.set(true); setTimeout(() => this.ve.set(false), SAI); }
}
