// Monta a pasta portátil e o zip a partir de entrega/win-unpacked, e o arquivo de checksums dos dois pacotes.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const v = JSON.parse(readFileSync('package.json', 'utf8')).version, alvo = `entrega/ForjaPoE2-${v}`, zip = `${alvo}-portatil.zip`;
if (existsSync(alvo + '/usuario')) throw new Error(`A pasta ${alvo} tem builds salvas (usuario). Move ela antes de montar de novo.`);
// a arte é da GGG: nenhuma pode ir junto, nem a que vem no Path of Building
const arte = readdirSync('entrega/win-unpacked/resources', { recursive: true }).filter((f) => /\.(png|jpe?g|webp|dds|zst)$/i.test(f)); if (arte.length) throw new Error(`Imagem dentro do pacote: ${arte.slice(0, 5).join(', ')}`);
// o endereço falso do teste de atualização nunca pode ir num pacote de verdade
if (readFileSync('entrega/win-unpacked/resources/app.asar').includes('http://127.0.0.1')) throw new Error('Este pacote foi montado para teste (FORJA_GITHUB_TESTE). Rode npm run build.');
rmSync(alvo, { recursive: true, force: true }); rmSync(zip, { force: true });
cpSync('entrega/win-unpacked', alvo, { recursive: true });
writeFileSync(alvo + '/portatil.txt', 'Este arquivo diz que a Forja e a versao portatil. Nao apague.\r\nPersonagens e ajustes ficam em %APPDATA%\\Forja PoE2. Para guardar tudo aqui ao lado, crie um arquivo vazio chamado dados-aqui.txt.\r\n');
const r = spawnSync(process.env.SystemRoot + '\\System32\\tar.exe', ['-a', '-c', '-f', zip, '-C', 'entrega', `ForjaPoE2-${v}`], { stdio: 'inherit' });
if (r.status) throw new Error('não consegui compactar');
console.log(zip, (statSync(zip).size / 1048576).toFixed(1), 'MB');
const linhas = [`ForjaPoE2-${v}-instalador.exe`, `ForjaPoE2-${v}-portatil.zip`].filter((f) => existsSync('entrega/' + f)).map((f) => `${createHash('sha256').update(readFileSync('entrega/' + f)).digest('hex')}  ${f}`);
writeFileSync(`entrega/ForjaPoE2-${v}-SHA256.txt`, linhas.join('\n') + '\n'); console.log(linhas.join('\n'));
