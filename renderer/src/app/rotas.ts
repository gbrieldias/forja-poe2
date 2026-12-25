import type { Routes } from '@angular/router';

export const ROTAS: Routes = [
  { path: 'painel', loadComponent: () => import('./overlay/painel').then((m) => m.PainelJogo) },
  { path: 'mercado', loadComponent: () => import('./features/mercado').then((m) => m.Mercado) },
  { path: 'arvore-jogo', loadComponent: () => import('./overlay/arvore-jogo').then((m) => m.ArvoreJogo) },
  {
    path: '', loadComponent: () => import('./layout/casca').then((m) => m.Casca),
    children: [
      { path: 'resumo', loadComponent: () => import('./features/resumo').then((m) => m.Resumo) },
      { path: 'equipamento', loadComponent: () => import('./features/equipamento').then((m) => m.Equipamento) },
      { path: 'gemas', loadComponent: () => import('./features/gemas').then((m) => m.Gemas) },
      { path: 'montar', loadComponent: () => import('./features/montar').then((m) => m.Montar) },
      { path: 'importar', loadComponent: () => import('./features/importar').then((m) => m.Importar) },
      { path: 'numeros', loadComponent: () => import('./features/numeros').then((m) => m.Numeros) },
      { path: 'builds', loadComponent: () => import('./features/builds').then((m) => m.Builds) },
      { path: 'referencia', loadComponent: () => import('./features/referencia').then((m) => m.Referencia) },
      { path: 'progressao', loadComponent: () => import('./features/progressao').then((m) => m.Progressao) },
      { path: 'diferencas', loadComponent: () => import('./features/diferencas').then((m) => m.Diferencas) },
      { path: 'arvore', loadComponent: () => import('./features/arvore').then((m) => m.Arvore) },
      { path: 'comparar', loadComponent: () => import('./features/comparar').then((m) => m.Comparar) },
      { path: 'melhorar', loadComponent: () => import('./features/melhorar').then((m) => m.Melhorar) },
      { path: 'precos', loadComponent: () => import('./features/precos').then((m) => m.Precos) },
      { path: 'historico', loadComponent: () => import('./features/historico').then((m) => m.Historico) },
      { path: 'overlay', loadComponent: () => import('./features/overlay').then((m) => m.Overlay) },
      { path: 'ajustes', loadComponent: () => import('./features/ajustes').then((m) => m.Ajustes) },
      { path: 'sobre', loadComponent: () => import('./features/sobre').then((m) => m.Sobre) },
      { path: '**', redirectTo: 'resumo' },
    ],
  },
];
