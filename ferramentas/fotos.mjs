// Fotografa as telas. Uso: node ferramentas/fotos.mjs <pasta> <build.xml> [largura altura] [referência] [rotas,separadas]
import { readFileSync, rmSync } from 'node:fs';
import { abre, espera } from './dirige.mjs';
const [pasta, xml, l = '1440', a = '940', ref = '', rotas = 'resumo,equipamento,gemas,numeros,builds,referencia,progressao,diferencas,arvore,comparar,melhorar,runas,precos,historico,overlay,ajustes,sobre'] = process.argv.slice(2);
const app = await abre({ usuario: pasta + '/usuario', porta: +(process.env.PORTA || 9333), ...(process.env.FORJA_EXE ? { exe: process.env.FORJA_EXE, args: [] } : {}) });
try {
  const j = await app.liga('index.html');
  await j.tamanho(+l, +a);
  await j.ate('!!document.querySelector("main *")');
  const e = await j.pede('estado');
  if (!e.perfis.length) { await j.foto(`${pasta}/vazio-${l}.png`); console.log(await j.pede('build.importa', { texto: readFileSync(xml, 'utf8') })); }
  if (ref && !e.referencias.length) console.log(await j.pede('ref.importa', { texto: ref === 'xml' ? readFileSync(xml, 'utf8') : ref }));
  await j.ate('forja.pede("estado", null).then((e) => !e.calculando && (!!e.resumo || !!e.erro))');
  for (const r of rotas.split(',')) { await j.rota(r); if (r === 'arvore') await espera(700);
    // a conta da tela termina antes da foto; o que passar de 25 s sai como estiver
    for (let i = 0; i < 50 && await j.ate('!/Lendo as suas|Medindo cada|Abrindo |Calculando: /.test(document.querySelector("main").innerText)', 500).then(() => false, () => true); i++); await j.foto(`${pasta}/${r}-${l}.png`); }
  console.log('erros', j.erros);
} finally { await app.fecha(); if (app.log()) console.log(app.log().slice(0, 1500)); }
