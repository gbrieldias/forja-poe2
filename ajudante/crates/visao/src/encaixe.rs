//! Acha onde a árvore passiva do jogo está na foto: posição e zoom.
//! Primeiro separa os traços finos da cor das ligações. Depois cada traço vota, em cada zoom possível, nos lugares onde
//! a árvore teria de estar para passar por ele. Os mais votados são afinados e vence o que cobre mais ligações.
use crate::imagem::Imagem;

/// Pontos ao longo das ligações, em unidades da árvore, um a cada `PASSO`.
pub struct Desenho(Vec<[f32; 2]>);
const PASSO: f32 = 12.0;
/// Lado do quadradinho da votação: 16 pontos numa tela de 1440, na mesma proporção nas outras.
fn cel(a: usize) -> usize {
    (a / 90).max(6)
}
const ZOOM: (f32, f32) = (0.9, 6.0);

#[derive(Debug, Clone, Copy)]
pub struct Encaixe {
    /// 1 é a árvore inteira em 10 mil unidades por altura de tela, a mesma medida do desenho por cima
    pub escala: f32,
    /// onde o ponto (0, 0) da árvore caiu na foto
    pub x: f32,
    pub y: f32,
    /// parte das ligações visíveis que tem um traço embaixo, de 0 a 1
    pub cobre: f32,
}

impl Desenho {
    /// `ligacoes`: retas (x0, y0, x1, y1) e arcos (cx, cy, raio, começo, fim, anti-horário).
    pub fn novo(retas: &[[f32; 4]], arcos: &[([f32; 5], bool)]) -> Self {
        use std::f32::consts::TAU;
        let mut p = vec![];
        for r in retas {
            let n = ((r[2] - r[0]).hypot(r[3] - r[1]) / PASSO).ceil().max(1.0);
            p.extend((0..=n as usize).map(|i| i as f32 / n).map(|t| [r[0] + (r[2] - r[0]) * t, r[1] + (r[3] - r[1]) * t]));
        }
        for &([cx, cy, raio, a, b], anti) in arcos {
            let d = if anti { -(a - b).rem_euclid(TAU) } else { (b - a).rem_euclid(TAU) };
            let n = (d.abs() * raio / PASSO).ceil().max(1.0);
            p.extend((0..=n as usize).map(|i| a + d * i as f32 / n).map(|t| [cx + raio * t.cos(), cy + raio * t.sin()]));
        }
        Self(p)
    }

    /// Do arquivo da árvore que a interface também usa. As ascendências ficam de fora: o jogo as mostra em outro lugar.
    pub fn abre(arquivo: &std::path::Path) -> Result<Self, String> {
        let j: serde_json::Value = std::fs::read(arquivo).map_err(|e| e.to_string()).and_then(|b| serde_json::from_slice(&b).map_err(|e| e.to_string()))?;
        let f = |v: &serde_json::Value| v.as_f64().unwrap_or(0.0) as f32;
        let vazia = vec![];
        let nos: std::collections::HashMap<i64, [f32; 2]> =
            j["nos"].as_array().unwrap_or(&vazia).iter().filter(|n| n["a"].is_null()).map(|n| (n["i"].as_i64().unwrap_or(0), [f(&n["x"]), f(&n["y"])])).collect();
        let (mut retas, mut arcos) = (vec![], vec![]);
        for l in j["ligacoes"].as_array().unwrap_or(&vazia) {
            let no = |i: usize| l[i].as_i64().and_then(|i| nos.get(&i));
            let (Some(a), Some(b)) = (no(0), no(1)) else { continue };
            if l[2].is_null() {
                retas.push([a[0], a[1], b[0], b[1]]);
            } else {
                arcos.push(([f(&l[2]), f(&l[3]), f(&l[4]), f(&l[5]), f(&l[6])], f(&l[7]) != 0.0 || l[7] == true));
            }
        }
        Ok(Self::novo(&retas, &arcos))
    }

    pub fn acha(&self, img: &Imagem) -> Option<Encaixe> {
        if img.l < 400 || img.a < 300 {
            return None;
        }
        let (m, usa) = tracos(img);
        let votos = marcas(&m, img.l, img.a);
        if votos.len() < 60 {
            return None;
        }
        let zooms: Vec<f32> = (0..).map(|i| ZOOM.0 * 1.02f32.powi(i)).take_while(|z| *z <= ZOOM.1).collect();
        let n = std::thread::available_parallelism().map_or(2, |n| n.get() / 2).clamp(1, 6);
        let mut achados: Vec<(f32, Encaixe)> = std::thread::scope(|s| {
            let partes: Vec<_> = (0..n)
                .map(|k| {
                    let (zooms, votos) = (&zooms, &votos);
                    s.spawn(move || zooms.iter().skip(k).step_by(n).map(|z| self.vota(*z, votos, img.l, img.a)).collect::<Vec<_>>())
                })
                .collect();
            partes.into_iter().flat_map(|p| p.join().unwrap_or_default()).collect()
        });
        achados.sort_by(|a, b| b.0.total_cmp(&a.0));
        // vizinhos do mesmo lugar contam uma vez só: assim os quatro são palpites diferentes
        let mut palpites: Vec<(f32, Encaixe)> = vec![];
        for x in achados {
            let repete = |p: &(f32, Encaixe)| (p.1.escala / x.1.escala).ln().abs() < 0.05 && (p.1.x - x.1.x).hypot(p.1.y - x.1.y) < 60.0;
            if palpites.len() < 4 && !palpites.iter().any(repete) {
                palpites.push(x);
            }
        }
        let campo = Campo { m: &m, usa: &usa, l: img.l, a: img.a };
        // nas telas de verdade o lugar certo fez 13 ou mais votos acima do acaso e cobriu 76% ou mais; o errado, menos de 9 e de 60%
        palpites
            .into_iter()
            .filter(|p| p.0 >= 9.0)
            .map(|(_, e)| self.afina(e, &campo))
            .filter(|e| e.cobre >= 0.62)
            .max_by(|a, b| a.cobre.total_cmp(&b.cobre))
    }

    fn vota(&self, escala: f32, votos: &[[i32; 2]], l: usize, a: usize) -> (f32, Encaixe) {
        let cel = cel(a);
        let u = a as f32 / 10_000.0 * escala / cel as f32;
        let mut q: Vec<[i32; 2]> = self.0.iter().map(|p| [(p[0] * u).round() as i32, (p[1] * u).round() as i32]).collect();
        q.sort_unstable();
        q.dedup();
        let (rx, ry) = q.iter().fold((0, 0), |m, p| (m.0.max(p[0].abs()), m.1.max(p[1].abs())));
        let (w, h) = ((l / cel) as i32, (a / cel) as i32);
        let larga = w + 2 * rx + 1;
        let mut c = vec![0u16; (larga * (h + 2 * ry + 1)) as usize];
        for v in votos {
            let base = (v[1] + ry) * larga + v[0] + rx;
            for p in &q {
                c[(base - p[1] * larga - p[0]) as usize] += 1;
            }
        }
        let (i, n) = c.iter().enumerate().max_by_key(|x| x.1).map_or((0, 0), |(i, n)| (i as i32, *n));
        let (x, y) = (i % larga - rx, i / larga - ry);
        // com o zoom longe há mais linhas na tela e qualquer lugar ganha votos: a conta compara com o que se espera do acaso
        let vistas = q.iter().filter(|p| (0..w).contains(&(p[0] + x)) && (0..h).contains(&(p[1] + y))).count().max(1) as f32;
        let meio = cel as f32 / 2.0;
        let (total, chance) = (votos.len() as f32, (vistas / (w * h) as f32).min(0.9));
        ((n as f32 - total * chance) / (total * chance * (1.0 - chance)).sqrt(), Encaixe { escala, x: x as f32 * cel as f32 + meio, y: y as f32 * cel as f32 + meio, cobre: 0.0 })
    }

    fn afina(&self, mut e: Encaixe, c: &Campo) -> Encaixe {
        let (mx, my) = (c.l as f32 / 2.0, c.a as f32 / 2.0);
        // primeiro com folga, que mostra para que lado ir mesmo longe do lugar; no fim só vale o traço embaixo
        for (passo, folga) in [(12.0f32, 10), (6.0, 6), (3.0, 3), (1.5, 2), (0.75, 2)] {
            e.cobre = self.cobre(&e, c, folga);
            for _ in 0..12 {
                let z = passo / 900.0;
                // o zoom muda em volta do meio e de cada quarto da tela: às vezes só um canto tem linhas à vista
                let muda = |f: f32, px: f32, py: f32| Encaixe { escala: e.escala * f, x: px + (e.x - px) * f, y: py + (e.y - py) * f, ..e };
                let zooms = [(1.0, 1.0), (0.5, 0.5), (1.5, 0.5), (0.5, 1.5), (1.5, 1.5)].into_iter().flat_map(|(a, b)| [1.0 + z, 1.0 / (1.0 + z)].map(|f| muda(f, mx * a, my * b)));
                let anda = |x: f32, y: f32| Encaixe { x: e.x + x, y: e.y + y, ..e };
                let melhor = [anda(passo, 0.0), anda(-passo, 0.0), anda(0.0, passo), anda(0.0, -passo)]
                    .into_iter()
                    .chain(zooms)
                    .map(|t| Encaixe { cobre: self.cobre(&t, c, folga), ..t })
                    .max_by(|a, b| a.cobre.total_cmp(&b.cobre))
                    .unwrap();
                if melhor.cobre <= e.cobre {
                    break;
                }
                e = melhor;
            }
        }
        e
    }
    fn cobre(&self, e: &Encaixe, c: &Campo, folga: usize) -> f32 {
        let u = c.a as f32 / 10_000.0 * e.escala;
        let (mut n, mut ok) = (0u32, 0u32);
        for p in self.0.iter().step_by(2) {
            let (x, y) = (e.x + p[0] * u, e.y + p[1] * u);
            let f = folga as f32;
            if x < f || y < f || x >= c.l as f32 - f || y >= c.a as f32 - f {
                continue;
            }
            let i = y as usize * c.l + x as usize;
            if !c.usa[i] {
                continue;
            }
            n += 1;
            let perto = |k: usize| c.m[i - k] || c.m[i + k] || c.m[i - k * c.l] || c.m[i + k * c.l];
            ok += (c.m[i] || (2..=folga).step_by(2).any(perto)) as u32;
        }
        if n < 300 {
            0.0
        } else {
            ok as f32 / n as f32
        }
    }
}

struct Campo<'a> {
    m: &'a [bool],
    usa: &'a [bool],
    l: usize,
    a: usize,
}

/// Traços finos com a cor das ligações, e onde a foto vale: os painéis do jogo cobrem a árvore nos cantos.
fn tracos(img: &Imagem) -> (Vec<bool>, Vec<bool>) {
    let (l, a, k) = (img.l, img.a, img.a as f32 / 1440.0);
    let (mut m, mut usa) = (vec![false; l * a], vec![false; l * a]);
    let d = ((7.0 * k).round() as usize).max(3);
    let e = ((5.0 * k).round() as usize).max(2);
    let px = |v: f32| (v * k) as usize;
    let v = |i: usize| img.px[i * 4 + 2] as i32 + img.px[i * 4 + 1] as i32;
    for y in d..a - d {
        for x in d..l - d {
            let direita = x + px(330.0) > l && y < px(575.0);
            let baixo = y > px(1130.0) && (x < px(890.0) || x + px(720.0) > l);
            let conversa = y > px(960.0) && x < px(890.0);
            if direita || baixo || conversa {
                continue;
            }
            let i = y * l + x;
            usa[i] = true;
            let [b, g, r] = [0, 1, 2].map(|c| img.px[i * 4 + c] as i32);
            if r <= 30 || r < g - 2 || g < b || (r - b) * 100 <= r * 18 || (r - b) * 100 >= r * 75 {
                continue;
            }
            m[i] = [d, d * l, e * l + e, e * l - e].iter().any(|s| r + g - v(i - s).max(v(i + s)) > 24);
        }
    }
    (m, usa)
}
/// Os quadradinhos da foto com traço dentro. Bastam algumas centenas, espalhadas.
/// Cercado de outros por quase todos os lados não é linha, é textura: o retrato da classe tem muita.
fn marcas(m: &[bool], l: usize, a: usize) -> Vec<[i32; 2]> {
    let cel = cel(a);
    let (w, h) = (l / cel, a / cel);
    let tem: Vec<bool> = (0..w * h)
        .map(|i| (0..cel).map(|j| m[(i / w * cel + j) * l + i % w * cel..][..cel].iter().filter(|b| **b).count()).sum::<usize>() >= cel / 2)
        .collect();
    let mut o = vec![];
    for y in 1..h - 1 {
        for x in 1..w - 1 {
            let i = y * w + x;
            let perto = [i - w - 1, i - w, i - w + 1, i - 1, i + 1, i + w - 1, i + w, i + w + 1].iter().filter(|j| tem[**j]).count();
            if tem[i] && perto <= 4 {
                o.push([x as i32, y as i32]);
            }
        }
    }
    let fica = 1000.min(o.len());
    (0..fica).map(|i| o[i * o.len() / fica]).collect()
}

#[cfg(test)]
mod t {
    use super::*;
    /// Foto inventada: as ligações da árvore de verdade desenhadas num fundo escuro, no lugar e zoom pedidos.
    fn foto(d: &Desenho, l: usize, a: usize, e: Encaixe) -> Imagem {
        let mut i = Imagem { l, a, px: [16, 11, 8, 255].repeat(l * a) };
        let u = a as f32 / 10_000.0 * e.escala;
        for p in &d.0 {
            let (x, y) = (e.x + p[0] * u, e.y + p[1] * u);
            for dx in -1..=1 {
                for dy in -1..=1 {
                    let (x, y) = (x as i32 + dx, y as i32 + dy);
                    if x >= 0 && y >= 0 && (x as usize) < l && (y as usize) < a {
                        i.px[(y as usize * l + x as usize) * 4..][..3].copy_from_slice(&[60, 95, 110]);
                    }
                }
            }
        }
        i
    }
    #[test]
    fn acha_o_lugar_e_o_zoom() {
        let d = Desenho::abre(&std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../dados/arvore.json")).unwrap();
        for (l, a, escala, x, y) in [(1920, 1080, 1.0, 700.0, 300.0), (2560, 1440, 1.83, 1600.0, -500.0), (1920, 1080, 3.6, -900.0, 1500.0)] {
            let e = d.acha(&foto(&d, l, a, Encaixe { escala, x, y, cobre: 0.0 })).expect("não achou");
            assert!((e.escala / escala - 1.0).abs() < 0.004 && (e.x - x).hypot(e.y - y) < 8.0, "{escala}: {e:?}");
        }
        assert!(d.acha(&Imagem { l: 1920, a: 1080, px: vec![20; 1920 * 1080 * 4] }).is_none());
    }
}
