//! Do pixel ao texto. A captura não sabe ler e a leitura não sabe de onde veio a imagem:
//! as duas podem ser testadas com arquivos, sem o jogo aberto.
pub mod captura;
pub mod encaixe;
pub mod imagem;
mod leitor;
pub mod modelo;
pub mod ocr;
pub use leitor::{Leitor, Lido};
