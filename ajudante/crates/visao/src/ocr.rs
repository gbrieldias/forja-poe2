//! Leitura com o OCR que já vem no Windows: local, sem internet e sem modelo para carregar junto.
use crate::imagem::{Area, Imagem};
use nucleo::tela::Linha;
use windows::{
    core::HSTRING,
    Globalization::Language,
    Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap},
    Media::Ocr::OcrEngine,
    Storage::Streams::DataWriter,
};

pub struct Leitor(OcrEngine);

impl Leitor {
    pub fn novo() -> Result<Self, String> {
        let e = |x: windows::core::Error| format!("O leitor de texto do Windows falhou: {}", x.message());
        for l in ["pt-BR", "en-US", "en-GB", "pt-PT"] {
            let l = Language::CreateLanguage(&HSTRING::from(l)).map_err(e)?;
            if OcrEngine::IsLanguageSupported(&l).unwrap_or(false) {
                return OcrEngine::TryCreateFromLanguage(&l).map(Self).map_err(e);
            }
        }
        OcrEngine::TryCreateFromUserProfileLanguages()
            .map(Self)
            .map_err(|_| "O Windows não tem leitor de texto instalado. Em Configurações > Hora e idioma > Idioma, adiciona Português ou Inglês com reconhecimento de texto.".into())
    }

    /// Lê uma área da imagem ampliada `k` vezes. As posições voltam em pixels da imagem original.
    pub fn le(&self, img: &Imagem, r: Area, k: f32) -> Result<Vec<Linha>, String> {
        if r.l < 8 || r.a < 8 {
            return Ok(vec![]);
        }
        let teto = OcrEngine::MaxImageDimension().unwrap_or(2600) as f32;
        let k = k.min(teto / r.l.max(r.a) as f32);
        let k = if (k - 1.0).abs() < 0.1 { 1.0 } else { k };
        let (l, a, g) = img.prepara(r, k);
        let roda = || -> windows::core::Result<Vec<Linha>> {
            let w = DataWriter::new()?;
            w.WriteBytes(&g)?;
            let b = SoftwareBitmap::CreateCopyFromBuffer(&w.DetachBuffer()?, BitmapPixelFormat::Gray8, l as i32, a as i32)?;
            let mut saida = vec![];
            for ln in self.0.RecognizeAsync(&b)?.join()?.Lines()? {
                let mut at: Option<Linha> = None;
                for p in ln.Words()? {
                    let q = p.BoundingRect()?;
                    let (x, y, pl, pa) = (q.X / k + r.x as f32, q.Y / k + r.y as f32, q.Width / k, q.Height / k);
                    let t = p.Text()?.to_string();
                    // colunas vizinhas chegam numa linha só: um vão grande separa
                    match &mut at {
                        Some(c) if x - (c.x + c.w) < 1.6 * c.h.max(pa) => {
                            let (x1, y1) = ((c.x + c.w).max(x + pl), (c.y + c.h).max(y + pa));
                            c.x = c.x.min(x);
                            c.y = c.y.min(y);
                            (c.w, c.h) = (x1 - c.x, y1 - c.y);
                            c.t.push(' ');
                            c.t.push_str(&t);
                        }
                        _ => {
                            saida.extend(at.take());
                            at = Some(Linha { t, x, y, w: pl, h: pa, cor: [0; 3], conf: 1.0 });
                        }
                    }
                }
                saida.extend(at);
            }
            Ok(saida)
        };
        let mut v = roda().map_err(|e| format!("O leitor de texto do Windows falhou: {}", e.message()))?;
        for q in &mut v {
            q.cor = img.cor(img.area(q.x, q.y, q.w, q.h, 0.0));
        }
        Ok(v)
    }
}
