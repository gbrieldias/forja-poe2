// O vidro fosco das janelas. Quem desfoca o que está atrás é o Windows (Acrylic), na composição dele: a Forja não captura a tela nem toca no jogo.
// O desfoque por CSS só alcança o conteúdo da própria janela. Onde o Windows não sabe fazer, a transparência é simples.
import { nativeTheme, type BrowserWindow } from 'electron';
import { release } from 'node:os';
import type { Aparencia } from '../../../shared/tipos';

/** O material de janela existe a partir do Windows 11 22H2. FORJA_SEM_VIDRO=1 mostra como fica nos outros. */
const SABE = process.platform === 'win32' && Number(release().split('.')[2]) >= 22621 && process.env['FORJA_SEM_VIDRO'] !== '1';
/** Desligar os efeitos de transparência no Windows também vale aqui. */
export const temVidro = (): boolean => SABE && !nativeTheme.prefersReducedTransparency;
export const SOLIDO = '#101114';
/** A linha em volta da janela, que o Windows 11 desenha já com os cantos redondos. */
const BORDA = '#6f6146';

const como = new WeakMap<BrowserWindow, string>();
export function poeVidro(w: BrowserWindow, a: Aparencia, qual: 'janela' | 'painel'): void {
  const t = a[qual], fosco = a.vidro && t > 0 && temVidro(), nada = !fosco && t > 0 ? 1 - (t / 100) * 0.6 : 1, chave = `${fosco} ${nada}`;
  if (como.get(w) === chave) return;
  if (!como.has(w)) w.setAccentColor(BORDA);
  como.set(w, chave);
  w.setBackgroundMaterial(fosco ? 'acrylic' : 'none');
  w.setBackgroundColor(fosco ? '#00000000' : SOLIDO);
  w.setOpacity(nada);
}
