/** "ctrl + shift+c" vira "Ctrl+Shift+C"; null quando não dá para usar como tecla. */
export function arrumaTecla(s: string): string | null {
  const partes = s.split('+').map((p) => p.trim()).filter(Boolean);
  const mods = new Set<string>();
  let tecla = '';
  for (const p of partes) {
    const m = { ctrl: 'Ctrl', control: 'Ctrl', alt: 'Alt', shift: 'Shift' }[p.toLowerCase()];
    if (m) { mods.add(m); continue; }
    if (tecla) return null;
    const u = p.toUpperCase();
    if (!/^([A-Z0-9]|F([1-9]|1\d|2[0-4]))$/.test(u)) return null;
    tecla = u;
  }
  if (!tecla) return null;
  // letra ou número sozinho, ou só com Shift, roubaria tecla do jogo e do bate-papo
  if (tecla.length === 1 && !mods.has('Ctrl') && !mods.has('Alt')) return null;
  // Ctrl+C é a cópia do jogo, e Alt+F4 fecha a janela
  const t = [...['Ctrl', 'Alt', 'Shift'].filter((m) => mods.has(m)), tecla].join('+');
  return t === 'Ctrl+C' || t === 'Alt+F4' ? null : t;
}
/** Ações que ficaram com a mesma tecla. */
export function repetidas<K extends string>(t: Record<K, string>): K[] {
  const v = Object.entries(t) as [K, string][];
  return v.filter(([a, x]) => x && v.some(([b, y]) => a !== b && x === y)).map(([a]) => a);
}
