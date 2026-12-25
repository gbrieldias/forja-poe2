//! Segura os atalhos da Forja antes que cheguem ao jogo: sem isso, o "D" de Ctrl+D também faz o personagem andar.
//! É o filtro de teclado que o próprio Windows oferece (WH_KEYBOARD_LL): roda neste processo, por fora do jogo, sem entrar nele.
//! Só existe com o jogo na frente, só olha se a combinação é uma das escolhidas, e não guarda nem repassa nenhuma outra tecla.
use serde_json::Value;
use std::{
    io::{BufRead, Write},
    ptr::null_mut,
    sync::{
        atomic::{AtomicBool, AtomicIsize, Ordering::SeqCst},
        mpsc::{channel, Sender},
        Mutex, OnceLock, RwLock,
    },
};

#[repr(C)]
struct Evento {
    vk: u32,
    scan: u32,
    flags: u32,
    quando: u32,
    extra: usize,
}
#[repr(C)]
#[derive(Default)]
struct Msg {
    janela: isize,
    msg: u32,
    w: usize,
    l: isize,
    quando: u32,
    x: i32,
    y: i32,
    resto: u32,
}
type Filtro = unsafe extern "system" fn(i32, usize, isize) -> isize;
#[link(name = "user32")]
extern "system" {
    fn SetWindowsHookExW(tipo: i32, f: Filtro, modulo: isize, linha: u32) -> isize;
    fn UnhookWindowsHookEx(g: isize) -> i32;
    fn CallNextHookEx(g: isize, n: i32, w: usize, l: isize) -> isize;
    fn GetMessageW(m: *mut Msg, j: isize, a: u32, b: u32) -> i32;
    fn PostThreadMessageW(linha: u32, m: u32, w: usize, l: isize) -> i32;
    fn PeekMessageW(m: *mut Msg, j: isize, a: u32, b: u32, r: u32) -> i32;
    fn GetAsyncKeyState(vk: i32) -> i16;
    fn GetForegroundWindow() -> isize;
}
#[link(name = "kernel32")]
extern "system" {
    fn GetCurrentThreadId() -> u32;
    fn GetModuleHandleW(n: *mut u16) -> isize;
}

/// Ctrl = 1, Alt = 2, Shift = 4, Windows = 8.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Atalho {
    pub mods: u8,
    pub vk: u8,
}
/// Decide o que fazer com cada toque. Separado do Windows para poder ser testado.
#[derive(Default)]
pub struct Guarda {
    pub atalhos: Vec<Atalho>,
    /// teclas seguradas na descida, com a hora do último aviso: a repetição e a subida delas também não vão para o jogo
    presas: Vec<(u8, u32)>,
}
#[derive(PartialEq, Debug)]
pub enum Faz {
    Passa,
    Segura,
    Avisa(usize),
}
const REPETE: u32 = 1200;
impl Guarda {
    /// `ja`: a tecla já estava apertada, e o jogo sabe disso. Segurar a subida dela deixaria o personagem andando sozinho.
    /// `t`: a hora do toque, em milésimos.
    pub fn toque(&mut self, vk: u8, desce: bool, ja: bool, mods: u8, t: u32) -> Faz {
        if let Some(p) = self.presas.iter().position(|x| x.0 == vk) {
            if !desce {
                self.presas.remove(p);
                return Faz::Segura;
            }
            // a repetição do Windows nunca demora isso: a subida se perdeu (tela de senha, Ctrl+Alt+Del) e este toque é novo
            if t.wrapping_sub(self.presas[p].1) <= REPETE {
                self.presas[p].1 = t;
                return Faz::Segura;
            }
            self.presas.remove(p);
        }
        if !desce || ja {
            return Faz::Passa;
        }
        match self.atalhos.iter().position(|a| *a == Atalho { mods, vk }) {
            Some(i) => {
                self.presas.push((vk, t));
                Faz::Avisa(i)
            }
            None => Faz::Passa,
        }
    }
}

static GUARDA: Mutex<Guarda> = Mutex::new(Guarda { atalhos: vec![], presas: vec![] });
static NOMES: RwLock<Vec<String>> = RwLock::new(vec![]);
static JANELA: AtomicIsize = AtomicIsize::new(0);
static LIGADO: AtomicBool = AtomicBool::new(false);
static SAIDA: OnceLock<Sender<usize>> = OnceLock::new();

unsafe extern "system" fn filtro(n: i32, w: usize, l: isize) -> isize {
    if n == 0 {
        let e = &*(l as *const Evento);
        // tecla mandada por programa (o Ctrl+C da própria Forja) passa direto
        if e.flags & 0x10 == 0 && e.vk < 256 {
            let baixa = |v: i32| GetAsyncKeyState(v) < 0;
            let mods = [(0x11, 1u8), (0x12, 2), (0x10, 4), (0x5B, 8), (0x5C, 8)].iter().filter(|m| baixa(m.0)).fold(0, |s, m| s | m.1);
            let desce = w == 0x100 || w == 0x104;
            // fora do jogo só termina de segurar o que já começou
            let no_jogo = GetForegroundWindow() == JANELA.load(SeqCst);
            let faz = GUARDA.lock().map_or(Faz::Passa, |mut g| g.toque(e.vk as u8, desce, !no_jogo || baixa(e.vk as i32), mods, e.quando));
            if let Faz::Avisa(i) = faz {
                let _ = SAIDA.get().map(|s| s.send(i));
            }
            if faz != Faz::Passa {
                return 1;
            }
        }
    }
    CallNextHookEx(0, n, w, l)
}

const MUDOU: u32 = 0x8000;
const FIM: u32 = 0x8001;
/// Cada linha que entra: {"janela": 123, "teclas": [["preco", 1, 68]]}. Sem teclas, o filtro sai do ar. Cada linha que sai é o nome de um atalho apertado.
pub fn roda() {
    let (manda, recebe) = channel::<usize>();
    let _ = SAIDA.set(manda);
    std::thread::spawn(move || {
        for i in recebe {
            let nome = NOMES.read().ok().and_then(|n| n.get(i).cloned()).unwrap_or_default();
            if println_(&nome).is_err() {
                std::process::exit(0);
            }
        }
    });
    let linha = unsafe {
        let mut m = Msg::default();
        PeekMessageW(&mut m, 0, 0, 0, 0); // cria a fila de avisos antes de alguém mandar o primeiro
        GetCurrentThreadId()
    };
    std::thread::spawn(move || {
        for l in std::io::stdin().lock().lines().map_while(Result::ok) {
            let p: Value = serde_json::from_str(&l).unwrap_or_default();
            let t: Vec<(String, Atalho)> = p["teclas"].as_array().into_iter().flatten().filter_map(|x| Some((x[0].as_str()?.to_string(), Atalho { mods: x[1].as_u64()? as u8, vk: u8::try_from(x[2].as_u64()?).ok()? }))).collect();
            JANELA.store(p["janela"].as_i64().unwrap_or(0) as isize, SeqCst);
            LIGADO.store(!t.is_empty(), SeqCst);
            if let (Ok(mut g), Ok(mut n)) = (GUARDA.lock(), NOMES.write()) {
                g.atalhos = t.iter().map(|x| x.1).collect();
                *n = t.into_iter().map(|x| x.0).collect();
            }
            unsafe { PostThreadMessageW(linha, MUDOU, 0, 0) };
        }
        unsafe { PostThreadMessageW(linha, FIM, 0, 0) };
    });
    let (mut gancho, mut m) = (0isize, Msg::default());
    unsafe {
        while GetMessageW(&mut m, 0, 0, 0) > 0 {
            match m.msg {
                MUDOU if LIGADO.load(SeqCst) && gancho == 0 => {
                    gancho = SetWindowsHookExW(13, filtro, GetModuleHandleW(null_mut()), 0);
                    if gancho == 0 {
                        eprintln!("teclas: o Windows não deixou segurar os atalhos");
                    }
                }
                MUDOU if !LIGADO.load(SeqCst) && gancho != 0 => {
                    UnhookWindowsHookEx(gancho);
                    gancho = 0;
                    if let Ok(mut g) = GUARDA.lock() {
                        g.presas.clear();
                    }
                }
                FIM => break,
                _ => {}
            }
        }
        if gancho != 0 {
            UnhookWindowsHookEx(gancho);
        }
    }
}
fn println_(s: &str) -> std::io::Result<()> {
    let mut o = std::io::stdout().lock();
    writeln!(o, "{s}")?;
    o.flush()
}

#[cfg(test)]
mod t {
    use super::*;
    const D: u8 = 0x44;
    fn g() -> Guarda {
        Guarda { atalhos: vec![Atalho { mods: 1, vk: D }, Atalho { mods: 5, vk: 0x43 }], presas: vec![] }
    }
    #[test]
    fn segura_do_primeiro_toque_ate_soltar() {
        let mut g = g();
        assert_eq!(g.toque(D, true, false, 1, 0), Faz::Avisa(0));
        assert_eq!(g.toque(D, true, false, 1, 0), Faz::Segura); // repetição
        assert_eq!(g.toque(D, true, false, 0, 0), Faz::Segura); // soltou o Ctrl antes
        assert_eq!(g.toque(D, false, false, 0, 0), Faz::Segura);
        assert_eq!(g.toque(D, true, false, 0, 0), Faz::Passa); // andar volta a funcionar
        assert_eq!(g.toque(D, false, true, 0, 0), Faz::Passa);
    }
    #[test]
    fn quem_ja_estava_andando_nao_fica_preso() {
        let mut g = g();
        assert_eq!(g.toque(D, true, false, 0, 0), Faz::Passa);
        assert_eq!(g.toque(D, true, true, 1, 0), Faz::Passa); // apertou Ctrl andando
        assert_eq!(g.toque(D, false, true, 1, 0), Faz::Passa); // a subida chega ao jogo
    }
    #[test]
    fn so_a_combinacao_exata() {
        let mut g = g();
        for m in [0, 2, 3, 4, 5, 9] {
            assert_eq!(g.toque(D, true, false, m, 0), Faz::Passa);
        }
        assert_eq!(g.toque(0x43, true, false, 1, 0), Faz::Passa); // Ctrl+C é do jogo
        assert_eq!(g.toque(0x43, true, false, 5, 0), Faz::Avisa(1));
        assert_eq!(g.toque(D, true, false, 0, 0), Faz::Passa); // outra tecla enquanto uma está presa
    }
    #[test]
    fn subida_perdida_nao_engole_o_toque_seguinte() {
        let mut g = g();
        assert_eq!(g.toque(D, true, false, 1, 1000), Faz::Avisa(0));
        assert_eq!(g.toque(D, true, false, 1, 1500), Faz::Segura); // primeira repetição
        assert_eq!(g.toque(D, true, false, 0, 9000), Faz::Passa); // andar, depois da tela de senha
    }
    #[test]
    fn dois_atalhos_segurados_juntos() {
        let mut g = g();
        assert_eq!(g.toque(D, true, false, 1, 0), Faz::Avisa(0));
        assert_eq!(g.toque(0x43, true, false, 5, 50), Faz::Avisa(1));
        assert_eq!(g.toque(D, false, false, 5, 90), Faz::Segura); // nenhuma subida solta chega ao jogo
        assert_eq!(g.toque(0x43, false, false, 5, 95), Faz::Segura);
    }
}
