//! Leitor por modelos (PP-OCR, Apache-2.0) para os alfabetos que o Windows não lê neste computador.
//! Só processador, em poucos núcleos: a placa de vídeo e o resto ficam para o jogo.
use crate::imagem::{Area, Imagem};
use nucleo::tela::Linha;
use ort::{environment::Environment, session::Session, value::TensorRef};
use std::path::{Path, PathBuf};

pub struct Modelos {
    amb: Environment,
    pasta: PathBuf,
    acha: Option<Session>,
    /// no máximo dois leitores na memória: o do idioma e o que confere
    le: Vec<(&'static str, Session, Vec<String>)>,
}

/// Texto lido, certeza (a do sinal numérico mais fraco) e certeza média das letras.
pub type Lida = (String, f32, f32);

/// Arquivo que lê cada idioma.
pub fn arquivo(idioma: &str) -> &'static str {
    match idioma {
        "ru" => "ru",
        "ko" => "ko",
        "th" => "th",
        // menor e bem mais ligeiro: segunda opinião do alfabeto latino
        "rapido" => "rapido",
        _ => "geral",
    }
}

fn erro(e: impl std::fmt::Display) -> String {
    format!("O leitor de texto falhou: {e}")
}
fn abre(amb: &Environment, p: &Path) -> Result<Session, String> {
    let n = std::thread::available_parallelism().map_or(4, |n| n.get() / 2).clamp(1, 6);
    let mut b = Session::builder(amb).map_err(erro)?.with_intra_threads(n).map_err(erro)?;
    // sem isto as linhas de trabalho giram em falso depois de cada leitura e gastam processador
    b = b.with_config_entry("session.intra_op.allow_spinning", "0").map_err(erro)?;
    // cada linha tem uma largura: a reserva de memória padrão guardava espaço para todas e passava de 1 GB
    b = b.with_memory_pattern(true).map_err(erro)?;
    b = b.with_execution_providers([ort::ep::CPU::default().with_arena_allocator(false).build()]).map_err(erro)?;
    b.commit_from_file(p).map_err(|e| format!("Não consegui abrir {}: {e}", p.display()))
}

impl Modelos {
    pub fn novo(dados: &Path) -> Result<Self, String> {
        let pasta = dados.join("ocr");
        let dll = pasta.join("onnxruntime.dll");
        if !dll.exists() {
            return Err(format!("Falta {}. Extraia o zip do programa de novo.", dll.display()));
        }
        // caminho completo: nunca a cópia antiga que alguns PCs têm na pasta do Windows
        // e sem a coleta de uso que a biblioteca traz
        let amb = ort::init_from(&dll).map_err(erro)?.with_telemetry(false).build().map_err(erro)?;
        Ok(Self { amb, pasta, acha: None, le: vec![] })
    }

    /// Onde há texto numa área. Devolve retângulos na imagem original, de cima para baixo.
    pub fn acha(&mut self, img: &Imagem, r: Area, k: f32) -> Result<Vec<Area>, String> {
        if self.acha.is_none() {
            self.acha = Some(abre(&self.amb, &self.pasta.join("acha.onnx"))?);
        }
        let mult = |v: usize| ((v as f32 * k / 32.0).ceil() as usize).max(1) * 32;
        let (l, a) = (mult(r.l), mult(r.a));
        let mut t = vec![0f32; 3 * l * a];
        amostra(img, r, l, a, |x, y, c, v| t[(c * a + y) * l + x] = (v / 255.0 - [0.485, 0.456, 0.406][c]) / [0.229, 0.224, 0.225][c]);
        let s = self.acha.as_mut().unwrap();
        let o = s.run(ort::inputs![TensorRef::from_array_view(([1usize, 3, a, l], &t[..])).map_err(erro)?]).map_err(erro)?;
        let (_, p) = o[0].try_extract_tensor::<f32>().map_err(erro)?;
        Ok(manchas(p, l, a)
            .into_iter()
            .map(|(x0, y0, x1, y1)| {
                // o modelo devolve o miolo do texto: cresce de volta na proporção em que ele encolheu
                let (w, h) = ((x1 - x0) as f32, (y1 - y0) as f32);
                let g = w * h * 1.5 / (2.0 * (w + h));
                let (fx, fy) = (r.l as f32 / l as f32, r.a as f32 / a as f32);
                img.area(r.x as f32 + (x0 as f32 - g) * fx, r.y as f32 + (y0 as f32 - g) * fy, (w + 2.0 * g) * fx, (h + 2.0 * g) * fy, 0.0)
            })
            .filter(|r| r.l >= 6 && r.a >= 6)
            .collect())
    }

    /// Texto e certeza de cada retângulo.
    pub fn le(&mut self, img: &Imagem, idioma: &str, rs: &[Area]) -> Result<Vec<Lida>, String> {
        let arq = arquivo(idioma);
        if let Some(i) = self.le.iter().position(|m| m.0 == arq) {
            let m = self.le.remove(i);
            self.le.push(m);
        } else {
            if self.le.len() > 1 {
                self.le.remove(0);
            }
            let s = abre(&self.amb, &self.pasta.join(format!("{arq}.onnx")))?;
            let letras = s.metadata().map_err(erro)?.custom("character").ok_or("O modelo de leitura veio sem a lista de letras.")?;
            let mut v: Vec<String> = vec![String::new()];
            v.extend(letras.lines().map(String::from));
            v.push(" ".into());
            self.le.push((arq, s, v));
        }
        let (_, s, letras) = self.le.last_mut().unwrap();
        const H: usize = 48;
        let larg = |r: &Area| ((r.l * H) as f32 / r.a as f32).ceil().clamp(16.0, 2400.0) as usize;
        let mut ordem: Vec<usize> = (0..rs.len()).collect();
        ordem.sort_by_key(|i| larg(&rs[*i]));
        let mut saida = vec![Lida::default(); rs.len()];
        // larguras parecidas juntas: menos enchimento para calcular
        for g in ordem.chunks(6) {
            let l = g.iter().map(|i| larg(&rs[*i])).max().unwrap().div_ceil(8) * 8;
            let mut t = vec![0f32; g.len() * 3 * H * l];
            for (n, i) in g.iter().enumerate() {
                amostra(img, rs[*i], larg(&rs[*i]), H, |x, y, c, v| t[((n * 3 + c) * H + y) * l + x] = v / 127.5 - 1.0);
            }
            let o = s.run(ort::inputs![TensorRef::from_array_view(([g.len(), 3, H, l], &t[..])).map_err(erro)?]).map_err(erro)?;
            let (f, p) = o[0].try_extract_tensor::<f32>().map_err(erro)?;
            let (passos, n) = (f[1] as usize, f[2] as usize);
            for (q, i) in g.iter().enumerate() {
                saida[*i] = junta(&p[q * passos * n..(q + 1) * passos * n], n, letras);
            }
        }
        Ok(saida)
    }

    /// Acha e lê: as linhas de uma área, com a cor das letras.
    pub fn linhas(&mut self, img: &Imagem, r: Area, k: f32, idioma: &str) -> Result<Vec<Linha>, String> {
        let rs = self.acha(img, r, k)?;
        let ts = self.le(img, idioma, &rs)?;
        Ok(rs
            .iter()
            .zip(ts)
            .filter(|(_, t)| t.1 > 0.3 && !t.0.trim().is_empty())
            .map(|(r, (t, conf, _))| Linha { t: t.trim().into(), x: r.x as f32, y: r.y as f32, w: r.l as f32, h: r.a as f32 * 0.72, cor: img.cor(*r), conf })
            .collect())
    }
}

/// Redimensiona uma área para `l`x`a` e entrega cada ponto em azul, verde e vermelho.
fn amostra(img: &Imagem, r: Area, l: usize, a: usize, mut f: impl FnMut(usize, usize, usize, f32)) {
    let (fx, fy) = (r.l as f32 / l as f32, r.a as f32 / a as f32);
    let eixo = |i: usize, f: f32, n: usize| {
        let p = ((i as f32 + 0.5) * f - 0.5).clamp(0.0, (n - 1) as f32);
        (p as usize, (p as usize + 1).min(n - 1), p.fract())
    };
    let ex: Vec<_> = (0..l).map(|x| eixo(x, fx, r.l)).collect();
    for y in 0..a {
        let (y0, y1, wy) = eixo(y, fy, r.a);
        let linha = |y: usize| &img.px[((r.y + y) * img.l + r.x) * 4..][..r.l * 4];
        let (p, q) = (linha(y0), linha(y1));
        for (x, &(x0, x1, wx)) in ex.iter().enumerate() {
            for c in 0..3 {
                let m = |s: &[u8]| s[x0 * 4 + c] as f32 * (1.0 - wx) + s[x1 * 4 + c] as f32 * wx;
                f(x, y, c, m(p) * (1.0 - wy) + m(q) * wy);
            }
        }
    }
}

/// Retângulos em volta de cada mancha de texto do mapa de probabilidade.
fn manchas(p: &[f32], l: usize, a: usize) -> Vec<(usize, usize, usize, usize)> {
    let (mut visto, mut o, mut pilha) = (vec![false; l * a], vec![], vec![]);
    for i in 0..l * a {
        if visto[i] || p[i] < 0.2 {
            continue;
        }
        let (mut x0, mut y0, mut x1, mut y1, mut soma, mut n) = (l, a, 0, 0, 0.0, 0);
        visto[i] = true;
        pilha.push(i);
        while let Some(j) = pilha.pop() {
            let (x, y) = (j % l, j / l);
            (x0, y0, x1, y1) = (x0.min(x), y0.min(y), x1.max(x + 1), y1.max(y + 1));
            soma += p[j];
            n += 1;
            for (dx, dy) in [(1, 0), (-1, 0), (0, 1), (0, -1)] {
                let (nx, ny) = (x as i32 + dx, y as i32 + dy);
                if nx >= 0 && ny >= 0 && (nx as usize) < l && (ny as usize) < a {
                    let k = ny as usize * l + nx as usize;
                    if !visto[k] && p[k] >= 0.2 {
                        visto[k] = true;
                        pilha.push(k);
                    }
                }
            }
        }
        if n >= 12 && soma / n as f32 >= 0.45 {
            o.push((x0, y0, x1, y1));
        }
    }
    o.sort_by_key(|r| (r.1, r.0));
    o
}

/// Junta os passos do modelo numa frase. A certeza é a do sinal numérico mais fraco; sem número, a média.
fn junta(p: &[f32], n: usize, letras: &[String]) -> Lida {
    let (mut s, mut antes, mut soma, mut q, mut pior) = (String::new(), 0, 0.0, 0, 1.0f32);
    for passo in p.chunks_exact(n) {
        let (i, v) = passo.iter().enumerate().fold((0, f32::MIN), |m, (i, v)| if *v > m.1 { (i, *v) } else { m });
        if i != 0 && i != antes {
            let t = letras.get(i).map_or("", |s| s);
            s.push_str(t);
            soma += v;
            q += 1;
            if t.chars().all(|c| c.is_ascii_digit() || matches!(c, '%' | '.' | ',' | '+' | '-')) {
                pior = pior.min(v);
            }
        }
        antes = i;
    }
    let media = if q == 0 { 0.0 } else { soma / q as f32 };
    (s, pior.min(media), media)
}
