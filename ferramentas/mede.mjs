// Mede memória, processador e placa de vídeo de todos os processos da Forja. Uso: node ferramentas/mede.mjs <pasta de usuário de teste> [exe]
import { execFileSync } from 'node:child_process';
import { abre, espera } from './dirige.mjs';
const [usuario, exe] = process.argv.slice(2);
const ps = (c) => execFileSync('powershell', ['-NoProfile', '-Command', c], { encoding: 'utf8', maxBuffer: 1e7 });
const t0 = performance.now(), app = await abre({ usuario, porta: 9555, oculta: false, ...(exe ? { exe, args: [] } : {}) });
const familia = () => {
  const l = JSON.parse(ps(`Get-CimInstance Win32_Process | select ProcessId,ParentProcessId,CommandLine,Name | ConvertTo-Json -Compress`)), ids = new Set([app.p.pid]);
  for (let i = 0; i < 4; i++) l.forEach((x) => ids.has(x.ParentProcessId) && ids.add(x.ProcessId));
  return l.filter((x) => ids.has(x.ProcessId)).map((x) => ({ id: x.ProcessId, tipo: /--type=([\w-]+)/.exec(x.CommandLine ?? '')?.[1] ?? /--(motor|olho)/.exec(x.CommandLine ?? '')?.[1] ?? 'principal' }));
};
const foto = (f) => { const l = [].concat(JSON.parse(ps(`Get-CimInstance Win32_PerfRawData_PerfProc_Process | ? { ${f.map((x) => `$_.IDProcess -eq ${x.id}`).join(' -or ')} } | select IDProcess,WorkingSetPrivate,PercentProcessorTime | ConvertTo-Json -Compress`))); return new Map(l.map((x) => [x.IDProcess, { mb: x.WorkingSetPrivate / 1048576, cpu: Number(x.PercentProcessorTime) / 1e4 }])); };
const nucleos = Number(process.env.NUMBER_OF_PROCESSORS);
async function mede(nome, seg) {
  const f = familia(), a = foto(f), t = performance.now(); let gpu = 0;
  gpu = Number(ps(`$s=(Get-Counter '\\GPU Engine(*)\\Utilization Percentage' -SampleInterval 2 -MaxSamples ${Math.floor(seg / 2)} -ErrorAction SilentlyContinue).CounterSamples | ? { $_.InstanceName -match 'pid_(${f.map((x) => x.id).join('|')})_' }; if ($s) { (($s | Measure-Object CookedValue -Sum).Sum / ${Math.floor(seg / 2)}).ToString([cultureinfo]::InvariantCulture) } else { 0 }`));
  const b = foto(f), ms = performance.now() - t;
  const mb = {}; f.forEach((x) => (mb[x.tipo] = Math.round((mb[x.tipo] ?? 0) + (b.get(x.id)?.mb ?? 0))));
  const cpu = f.reduce((s, x) => s + ((b.get(x.id)?.cpu ?? 0) - (a.get(x.id)?.cpu ?? 0)), 0) / ms / nucleos * 100;
  console.log(nome, 'MB', Object.values(mb).reduce((x, y) => x + y, 0), JSON.stringify(mb), `processador ${cpu.toFixed(2)}% do PC, vídeo ${gpu.toFixed(2)}%`);
}
try {
  const j = await app.liga('index.html', 20000); console.log('janela pronta em', (performance.now() - t0).toFixed(0), 'ms');
  await j.ate('forja.pede("estado", null).then((e) => !e.calculando && !!e.resumo)'); console.log('build calculada em', (performance.now() - t0).toFixed(0), 'ms');
  await espera(4000); await mede('aberto parado', 10);
  await j.pede('janela.faz', { o: 'minimiza' }); await j.pede('motor.para').catch(() => 0); await espera(3000); await mede('minimizado, motor dormindo', 10);
} finally { await app.fecha(); } process.exit(0);
