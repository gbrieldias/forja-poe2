// Compila o ajudante em Rust sem o nome de quem compilou: o Rust grava o caminho das pastas dentro do programa.
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import path from 'node:path';
const raiz = path.resolve('ajudante'), casa = homedir();
const flags = [`--remap-path-prefix=${casa}=casa`, `--remap-path-prefix=${raiz}=ajudante`].join('\x1f');
const r = spawnSync('cargo', ['build', '--release', '-j', '8', ...process.argv.slice(2)], { cwd: raiz, stdio: 'inherit', env: { ...process.env, CARGO_ENCODED_RUSTFLAGS: flags } });
process.exit(r.status ?? 1);
