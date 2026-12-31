// Ajustes, Seus dados: onde ficam os personagens, levar para outro PC, e voltar no tempo com uma cópia de segurança.
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { InfoDados, MotivoCopia } from '../../../../shared/tipos';
import { NumPipe, QuandoPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { Janelinha } from '../shared/janelinha';

const MOTIVO: Record<MotivoCopia, string> = { dia: 'Automática', versao: 'Antes de uma versão nova', pedida: 'Feita por você', mudanca: 'Ao mudar os dados de pasta', 'antes-da-mudanca': 'Antes de mudar de pasta', 'antes-de-restaurar': 'Antes de uma restauração', 'antes-de-importar': 'Antes de uma importação' };
@Component({
  selector: 'f-dados', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Janelinha, NumPipe, QuandoPipe], host: { class: 'quadro' },
  template: `<header><h2>Seus dados</h2></header>
    @if (i()?.aviso; as x) { <p class="faixa perda" role="alert">{{ x }}</p> }
    <p class="aux">{{ i()?.junto ? 'Seus personagens e ajustes estão ao lado do programa.' : 'Seus personagens e ajustes ficam na pasta de dados do Windows, separados do programa: atualizar, mover ou apagar a Forja não mexe neles.' }} @if (ultima(); as u) { Última cópia de segurança: {{ u.quando | quando }}. } @else { A primeira cópia de segurança é feita sozinha, logo depois de abrir. }</p>
    <div class="fila"><button class="bt" [disabled]="!!loja.ocupado() || !loja.e().perfis.length" (click)="exporta()">Exportar personagens</button><button class="bt" [disabled]="!!loja.ocupado()" (click)="importa()">Importar personagens</button></div>
    <div class="fila"><button class="bt" [disabled]="!!loja.ocupado()" (click)="copia()">Criar backup</button><button class="bt" [disabled]="!i()?.copias?.length" (click)="aberta.set(true)">Restaurar backup</button><button class="leve" (click)="loja.tenta('dados.abre', null)">Abrir a pasta</button></div>
    @if (aberta()) { <f-janelinha titulo="Restaurar backup" sub="Personagens, ajustes, histórico e favoritos voltam ao que eram" (fecha)="aberta.set(false); certa.set('')">
      <ul class="copias">@for (c of i()!.copias; track c.arquivo) { <li><button type="button" role="radio" [attr.aria-checked]="certa() === c.arquivo" (click)="certa.set(c.arquivo)"><b class="num">{{ c.quando | quando }}</b><span>{{ motivo[c.motivo] }}</span><small class="num">{{ c.tamanho / 1024 | num }} KB</small></button></li> }</ul>
      <ng-container rodape><p class="aux cresce">O que existe agora é guardado antes, numa cópia nova. A Forja fecha e abre de novo.</p><button type="button" class="bt" (click)="aberta.set(false); certa.set('')">Cancelar</button><button type="button" class="bt prim" [disabled]="!certa() || !!loja.ocupado()" (click)="restaura()">Restaurar</button></ng-container></f-janelinha> }`,
  styles: `:host { display: grid; gap: 8px; justify-items: start; } header { justify-self: stretch; margin-bottom: 0 !important; } p.aux { max-width: 72ch; } .copias { display: grid; gap: 2px; button { display: grid; grid-template-columns: 96px minmax(0, 1fr) auto; gap: 12px; align-items: center; width: 100%; min-height: 36px; padding: 4px 10px; border: 0; border-radius: var(--raio); background: none; text-align: left; &:hover { background: var(--passa); } &[aria-checked='true'] { background: var(--marcado); box-shadow: inset 0 0 0 1px var(--borda-ouro); } b { font-weight: 600; } small { color: var(--fraco); } } }`,
})
export class Dados {
  protected readonly loja = inject(Loja); protected readonly motivo = MOTIVO;
  protected readonly i = signal<InfoDados | null>(null); protected readonly aberta = signal(false); protected readonly certa = signal('');
  protected readonly ultima = computed(() => this.i()?.copias[0] ?? null);
  constructor() { void this.le(); }
  private async le(): Promise<void> { await this.loja.pede('dados.info', null).then((x) => this.i.set(x), () => undefined); }
  protected async copia(): Promise<void> { const x = await this.loja.tenta('dados.copia', null, 'Criando o backup', () => 'Backup criado.'); if (x) this.i.set(x); }
  protected async exporta(): Promise<void> { await this.loja.tenta('dados.exporta', { ids: [] }, 'Exportando os personagens', (r) => (r.salvo ? (r.quantos === 1 ? 'Personagem exportado.' : `${r.quantos} personagens exportados.`) : '')); }
  protected async importa(): Promise<void> {
    await this.loja.tenta('dados.importa', null, 'Importando os personagens', (r) => (r.desistiu ? '' : [r.nomes.length ? `${r.nomes.length === 1 ? 'Entrou' : 'Entraram'}: ${r.nomes.join(', ')}.` : 'Nenhum personagem novo.', r.tinha ? `${r.tinha === 1 ? '1 já estava aqui' : `${r.tinha} já estavam aqui`}.` : ''].filter(Boolean).join(' ')));
    await this.le();
  }
  protected async restaura(): Promise<void> { await this.loja.tenta('dados.restaura', { arquivo: this.certa() }, 'Restaurando o backup'); }
}
