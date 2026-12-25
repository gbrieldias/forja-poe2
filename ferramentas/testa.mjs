// Junta os testes com o esbuild e roda no Node. "npm test" roda os rápidos; "npm test -- motor" inclui os que usam o Path of Building.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { globSync, rmSync } from 'node:fs';
const motor = process.argv.includes('motor');
const l = globSync(motor ? 'tests/{unit,integration}/*.test.ts' : 'tests/unit/*.test.ts');
rmSync('out-tests', { recursive: true, force: true });
await build({ entryPoints: l, outdir: 'out-tests', outbase: 'tests', outExtension: { '.js': '.cjs' }, bundle: true, platform: 'node', target: 'node24', format: 'cjs', external: ['koffi', 'electron'], logLevel: 'warning' });
process.exit(spawnSync(process.execPath, ['--test', motor ? '--test-concurrency=2' : '--test-concurrency=4', 'out-tests/**/*.test.cjs'], { stdio: 'inherit' }).status ?? 1);
