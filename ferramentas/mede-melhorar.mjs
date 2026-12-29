// Mede o otimizador contra a resposta certa. Não entra no npm test: cada cena leva até um minuto.
//   node ferramentas/mede-melhorar.mjs motor b20 "Ring 1" "Boots"                                   um espaço, com o mercado simulado inteiro calculado
//   node ferramentas/mede-melhorar.mjs combina b20 "Body Armour,Boots,Ring 1,Gloves" 7 5            conjuntos: 7 peças por espaço, sorteio 5
import { spawnSync } from 'node:child_process';
import { buildSync } from 'esbuild';
const [qual, ...resto] = process.argv.slice(2);
if (!['motor', 'combina'].includes(qual) || resto.length < 2) { console.log('Uso: node ferramentas/mede-melhorar.mjs motor|combina <build> <espaços>'); process.exit(1); }
const saida = `out-tests/mede-${qual}.cjs`;
buildSync({ entryPoints: [`tests/mede-${qual}.ts`], bundle: true, platform: 'node', target: 'node24', format: 'cjs', external: ['koffi', 'electron'], outfile: saida, logLevel: 'error' });
process.exit(spawnSync(process.execPath, [saida, ...resto], { stdio: 'inherit' }).status ?? 1);
