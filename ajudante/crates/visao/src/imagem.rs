//! Preparo da imagem para a leitura. Só memória e processador: a placa de vídeo fica para o jogo.

/// Pixels em BGRA, linha a linha, sem folga.
pub struct Imagem {
    pub l: usize,
    pub a: usize,
    pub px: Vec<u8>,
}
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Area {
    pub x: usize,
    pub y: usize,
    pub l: usize,
    pub a: usize,
}

impl Imagem {
    /// Imagem de um arquivo, para testes e medições sem o jogo.
    #[cfg(any(test, feature = "png"))]
    pub fn png(p: &std::path::Path) -> Result<Self, String> {
        let mut d = png::Decoder::new(std::io::BufReader::new(std::fs::File::open(p).map_err(|e| e.to_string())?));
        d.set_transformations(png::Transformations::normalize_to_color8() | png::Transformations::ALPHA);
        let mut r = d.read_info().map_err(|e| e.to_string())?;
        let mut b = vec![0; r.output_buffer_size().ok_or("imagem grande demais")?];
        let q = r.next_frame(&mut b).map_err(|e| e.to_string())?;
        b.as_chunks_mut::<4>().0.iter_mut().for_each(|p| p.swap(0, 2));
        Ok(Self { l: q.width as usize, a: q.height as usize, px: b })
    }
    pub fn toda(&self) -> Area {
        Area { x: 0, y: 0, l: self.l, a: self.a }
    }
    pub fn recorta(self, r: Area) -> Self {
        if r.l == self.l && r.a == self.a {
            return self;
        }
        let px = (r.y..r.y + r.a).flat_map(|y| self.px[(y * self.l + r.x) * 4..][..r.l * 4].iter().copied()).collect();
        Self { l: r.l, a: r.a, px }
    }
    /// Metade do tamanho, com a média de cada quatro pontos: uma tela 4K não precisa ir inteira de um processo para o outro.
    pub fn metade(self) -> Self {
        let (l, a, px) = (self.l / 2, self.a / 2, &self.px);
        let ponto = |x: usize, y: usize, c: usize| u32::from(px[(y * self.l + x) * 4 + c]);
        let px = (0..l * a * 4)
            .map(|i| {
                let (x, y, c) = (i / 4 % l * 2, i / 4 / l * 2, i % 4);
                ((ponto(x, y, c) + ponto(x + 1, y, c) + ponto(x, y + 1, c) + ponto(x + 1, y + 1, c) + 2) / 4) as u8
            })
            .collect();
        Self { l, a, px }
    }
    /// Área com margem, sem sair da imagem.
    pub fn area(&self, x: f32, y: f32, l: f32, a: f32, margem: f32) -> Area {
        let p = |v: f32, m: usize| (v.max(0.0) as usize).min(m);
        let (x0, y0) = (p(x - margem, self.l), p(y - margem, self.a));
        let (x1, y1) = (p(x + l + margem, self.l), p(y + a + margem, self.a));
        Area { x: x0, y: y0, l: x1 - x0, a: y1 - y0 }
    }

    /// Texto claro sobre fundo escuro vira preto no branco, ampliado `k` vezes.
    /// Usa o canal mais forte: assim azul, laranja e vermelho ficam tão visíveis quanto o branco.
    pub fn prepara(&self, r: Area, k: f32) -> (usize, usize, Vec<u8>) {
        let mut g = vec![0u8; r.l * r.a];
        let mut conta = [0u32; 256];
        for y in 0..r.a {
            let o = ((r.y + y) * self.l + r.x) * 4;
            for (x, p) in self.px[o..o + r.l * 4].as_chunks::<4>().0.iter().enumerate() {
                let v = p[0].max(p[1]).max(p[2]);
                g[y * r.l + x] = v;
                conta[v as usize] += 1;
            }
        }
        // estica o contraste entre o fundo comum e as letras mais claras
        let total = (r.l * r.a) as u32;
        let corte = |f: f32| {
            let (alvo, mut s) = ((total as f32 * f) as u32, 0);
            (0..256).find(|i| {
                s += conta[*i];
                s >= alvo.max(1)
            })
        };
        let (b, c) = (corte(0.5).unwrap_or(0) as f32, corte(0.995).unwrap_or(255) as f32);
        let f = 255.0 / (c - b).max(40.0);
        let tab: Vec<u8> = (0..256).map(|v| 255 - ((v as f32 - b) * f).clamp(0.0, 255.0) as u8).collect();
        g.iter_mut().for_each(|v| *v = tab[*v as usize]);
        if k == 1.0 {
            return (r.l, r.a, g);
        }
        let (nl, na) = ((r.l as f32 * k) as usize, (r.a as f32 * k) as usize);
        let eixo = |n: usize, m: usize| -> Vec<(usize, usize, u32)> {
            (0..n)
                .map(|i| {
                    let p = ((i as f32 + 0.5) / k - 0.5).clamp(0.0, (m - 1) as f32);
                    (p as usize, (p as usize + 1).min(m - 1), (p.fract() * 256.0) as u32)
                })
                .collect()
        };
        let (ex, ey) = (eixo(nl, r.l), eixo(na, r.a));
        let mut s = Vec::with_capacity(nl * na);
        for (y0, y1, fy) in ey {
            let (a, b) = (&g[y0 * r.l..(y0 + 1) * r.l], &g[y1 * r.l..(y1 + 1) * r.l]);
            s.extend(ex.iter().map(|&(x0, x1, fx)| {
                let m = |l: &[u8]| l[x0] as u32 * (256 - fx) + l[x1] as u32 * fx;
                ((m(a) * (256 - fy) + m(b) * fy) >> 16) as u8
            }));
        }
        (nl, na, s)
    }

    /// Cor das letras dentro da área: média dos pixels mais claros.
    pub fn cor(&self, r: Area) -> [u8; 3] {
        let mut v: Vec<[u8; 3]> = (0..r.a)
            .flat_map(|y| self.px[((r.y + y) * self.l + r.x) * 4..][..r.l * 4].as_chunks::<4>().0.iter().map(|p| [p[2], p[1], p[0]]).collect::<Vec<_>>())
            .collect();
        if v.is_empty() {
            return [0; 3];
        }
        let n = (v.len() / 12).max(1);
        v.select_nth_unstable_by_key(n - 1, |p| std::cmp::Reverse(p[0].max(p[1]).max(p[2])));
        let s = v[..n].iter().fold([0u32; 3], |s, p| [s[0] + p[0] as u32, s[1] + p[1] as u32, s[2] + p[2] as u32]);
        s.map(|c| (c / n as u32) as u8)
    }
}

#[cfg(test)]
mod t {
    use super::*;
    #[test]
    fn prepara_e_cor() {
        let mut i = Imagem { l: 40, a: 20, px: vec![20; 40 * 20 * 4] };
        for x in 10..14 {
            for y in 5..15 {
                i.px[(y * 40 + x) * 4..][..3].copy_from_slice(&[255, 136, 136]);
                // azul de item mágico, em BGR
            }
        }
        let (l, a, g) = i.prepara(i.toda(), 2.0);
        assert_eq!((l, a), (80, 40));
        assert!(g[20 * 80 + 24] < 10 && g[5 * 80 + 60] > 245);
        assert_eq!(i.cor(i.area(8.0, 4.0, 8.0, 12.0, 0.0)), [136, 136, 255]);
        assert_eq!(i.area(-5.0, 15.0, 100.0, 100.0, 2.0), Area { x: 0, y: 13, l: 40, a: 7 });
    }
}
