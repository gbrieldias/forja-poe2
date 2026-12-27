import { computed, Injectable, signal } from '@angular/core';
import type { EstadoVersao } from '../../../../shared/tipos';

/** A versão em uso e se há outra mais nova. Quem procura, baixa e troca é o programa. */
@Injectable({ providedIn: 'root' })
export class VersaoNova {
  readonly e = signal<EstadoVersao | null>(null);
  readonly ocupada = computed(() => ['procurando', 'baixando', 'instalando'].includes(this.e()?.etapa ?? ''));
  /** curto, para o pé do menu */
  readonly chamada = computed(() => { const e = this.e(); return !e ? '' : e.etapa === 'tem' ? `Atualizar para ${e.nova}` : e.etapa === 'baixando' ? `Baixando, ${Math.floor(e.progresso * 100)}%` : e.etapa === 'instalando' ? 'Instalando' : e.etapa === 'erro' ? (e.nova ? 'Não atualizou, tentar de novo' : 'Deu erro, tentar de novo') : e.etapa === 'procurando' ? 'Verificando' : `Versão ${e.atual}`; });
  constructor() {
    window.forja.ouve('versao', (e) => this.e.set(e));
    void window.forja.pede('versao.estado', null).then((e) => { if (!this.e()) this.e.set(e); }, () => undefined);
  }
  /** o que o botão do menu faz e como está a versão */
  readonly dica = computed(() => { const e = this.e(); return !e ? '' : this.ocupada() && e.etapa !== 'procurando' ? 'A Forja fecha e abre de novo sozinha quando terminar.' : e.etapa === 'tem' ? `Clique para atualizar da ${e.atual} para a ${e.nova}. A Forja baixa, fecha e abre de novo sozinha.` : e.etapa === 'emdia' ? `Você está na versão mais nova. Verificado às ${new Date(e.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Clique para verificar de novo.` : e.etapa === 'erro' ? e.texto : e.publicada ? 'Clique para procurar versão nova.' : 'Esta cópia não tem de onde buscar versão nova.'; });
  /** Um clique no menu: com versão nova, atualiza; sem, procura. */
  toca(): void { const e = this.e(); if (!e || this.ocupada()) return; if (e.nova && (e.etapa === 'tem' || e.etapa === 'erro')) this.instala(); else this.procura(); }
  procura(): void { void window.forja.pede('versao.procura', null).catch(() => undefined); }
  instala(): void { void window.forja.pede('versao.instala', null).catch(() => undefined); }
}
