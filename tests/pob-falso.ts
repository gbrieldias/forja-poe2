// Grava em <pasta> arquivos do Path of Building a partir de builds de exemplo. Usado por ferramentas/aviso-pob.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { decodifica } from '../main/src/pob/build-xml';
const B = JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>, [pasta, ...l] = process.argv.slice(2);
for (const x of l) { const [nome, id, nivel] = x.split('='), xml = decodifica(B[id]); writeFileSync(path.join(pasta, `${nome}.xml`), nivel ? xml.replace(/(<Build\b[^>]*\blevel=")\d+/, `$1${nivel}`) : xml); }
writeFileSync(path.join(pasta, 'codigo.txt'), B[l[0].split('=')[1]]);
