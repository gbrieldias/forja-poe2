// Grava um Client.txt inventado e as peças de exemplo de uma build de dados/builds.json. Usado por ferramentas/assistente.mjs.
import { readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { paraJogo } from '../tests/personagem'; import { decodifica } from '../main/src/pob/build-xml'; import { pontosDe } from '../main/src/pob/build-nova'; import { logFalso } from '../tests/log-falso';
const d = path.resolve('dados'), B = JSON.parse(readFileSync('dados/builds.json','utf8')), t = pontosDe(d), [saida, ...ids] = process.argv.slice(2);
const js = ids.map((i) => paraJogo(decodifica(B[i])));
writeFileSync(path.join(saida, 'Client.txt'), logFalso(js.map((j, i) => ({ nome: ['Heroi_Inventado', 'Outra_Inventada'][i], classe: j.asc, nivel: j.nivel, nos: j.nos, desde: i ? 60 : 2 })), t));
writeFileSync(path.join(saida, 'pecas.json'), JSON.stringify(js[0]));
