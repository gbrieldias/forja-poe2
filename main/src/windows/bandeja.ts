// O ícone perto do relógio. Fechar a janela não pode levar junto as teclas e os painéis que a pessoa está usando no jogo.
import { app, Menu, nativeImage, Tray } from 'electron';
import path from 'node:path';

let icone: Tray | null = null;
export function bandeja(abre: () => void, sai: () => void): void {
  if (icone) return;
  icone = new Tray(nativeImage.createFromPath(path.join(app.getAppPath(), 'dist', 'tela', 'browser', 'arte', 'marca', 'forja-32.png')).resize({ width: 16, height: 16 }));
  icone.setToolTip('Forja PoE2: as teclas no jogo continuam valendo');
  icone.setContextMenu(Menu.buildFromTemplate([{ label: 'Abrir a Forja', click: abre }, { type: 'separator' }, { label: 'Sair da Forja', click: sai }]));
  icone.on('click', abre);
}
export function avisaBandeja(): void {
  icone?.displayBalloon({ title: 'A Forja continua aberta', content: 'As teclas no jogo seguem valendo. Para abrir de novo ou sair, use o ícone dela perto do relógio.', iconType: 'info' });
}
