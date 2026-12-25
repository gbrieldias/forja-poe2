//! Põe a versão nova no lugar da antiga, na pasta portátil. Roda de uma cópia, depois que a Forja fechou, porque programa aberto não se substitui.
//! Só troca o que veio na versão nova. A pasta "usuario" nunca é tocada. Se algo falha no meio, tudo volta como estava.
use std::{fs, io, path::Path, thread::sleep, time::Duration};

const FICA: [&str; 2] = ["usuario", "atualizacao"];

/// Programa aberto não aceita escrita: enquanto não aceitar, a Forja ainda está fechando.
fn livre(p: &Path) -> bool {
    !p.exists() || fs::OpenOptions::new().write(true).open(p).is_ok()
}
fn insiste(vezes: u32, mut f: impl FnMut() -> io::Result<()>) -> io::Result<()> {
    let mut r = f();
    for _ in 1..vezes {
        if r.is_ok() {
            break;
        }
        sleep(Duration::from_millis(250));
        r = f();
    }
    r
}
pub fn poe(dir: &Path, nova: &Path, velha: &Path, vezes: u32) -> Result<(), String> {
    fs::create_dir_all(velha).map_err(|e| e.to_string())?;
    let mut feitos: Vec<(std::ffi::OsString, bool)> = vec![];
    let mut troca = || -> io::Result<()> {
        for x in fs::read_dir(nova)?.collect::<io::Result<Vec<_>>>()? {
            let n = x.file_name();
            if FICA.iter().any(|f| n.eq_ignore_ascii_case(f)) {
                continue;
            }
            let (aqui, tinha) = (dir.join(&n), dir.join(&n).exists());
            if tinha {
                insiste(vezes, || fs::rename(&aqui, velha.join(&n)))?;
            }
            feitos.push((n.clone(), tinha));
            insiste(vezes, || fs::rename(x.path(), &aqui))?;
        }
        Ok(())
    };
    let Err(e) = troca() else { return Ok(()) };
    for (n, tinha) in feitos.iter().rev() {
        let aqui = dir.join(n);
        if aqui.exists() {
            let _ = insiste(vezes, || fs::rename(&aqui, nova.join(n)));
        }
        if *tinha {
            let _ = insiste(vezes, || fs::rename(velha.join(n), &aqui));
        }
    }
    Err(e.to_string())
}
/// `a`: pasta do programa, pasta da versão nova, pasta para a antiga, nome do executável e o que passar a ele ao abrir.
pub fn roda(a: &[String]) {
    let [dir, nova, velha, exe, resto @ ..] = a else { return };
    let (dir, nova, velha) = (Path::new(dir), Path::new(nova), Path::new(velha));
    let presos = [exe.as_str(), "resources/app.asar", "resources/forja-ajudante.exe"];
    let mut fechou = false;
    for _ in 0..240 {
        fechou = presos.iter().all(|p| livre(&dir.join(p)));
        if fechou {
            break;
        }
        sleep(Duration::from_millis(250));
    }
    let r = if fechou { poe(dir, nova, velha, 40) } else { Err("a Forja não terminou de fechar".into()) };
    if let (Err(e), Some(p)) = (&r, velha.parent()) {
        let _ = fs::write(p.join("erro.txt"), e);
    }
    let _ = std::process::Command::new(dir.join(exe)).args(resto).current_dir(dir).spawn();
}

#[cfg(test)]
mod testes {
    use super::*;
    fn pasta(n: &str) -> std::path::PathBuf {
        let p = std::env::temp_dir().join(format!("forja-troca-{n}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&p);
        for d in ["usuario", "resources", "atualizacao/nova/resources", "atualizacao/nova/usuario"] {
            fs::create_dir_all(p.join(d)).unwrap();
        }
        for (f, t) in [("a.exe", "velho"), ("so-antigo.txt", "fica"), ("resources/app.asar", "velho"), ("usuario/forja.json", "minhas builds")] {
            fs::write(p.join(f), t).unwrap();
        }
        for (f, t) in [("a.exe", "novo"), ("extra.txt", "novo"), ("resources/app.asar", "novo"), ("usuario/forja.json", "nunca")] {
            fs::write(p.join("atualizacao/nova").join(f), t).unwrap();
        }
        p
    }
    fn le(p: &Path, f: &str) -> String {
        fs::read_to_string(p.join(f)).unwrap_or_default()
    }
    #[test]
    fn troca_o_programa_e_nao_toca_nas_builds() {
        let p = pasta("ok");
        poe(&p, &p.join("atualizacao/nova"), &p.join("atualizacao/velha"), 1).unwrap();
        assert_eq!([le(&p, "a.exe"), le(&p, "extra.txt"), le(&p, "resources/app.asar"), le(&p, "usuario/forja.json"), le(&p, "so-antigo.txt")], ["novo", "novo", "novo", "minhas builds", "fica"]);
        fs::remove_dir_all(p).unwrap();
    }
    #[test]
    fn se_falha_no_meio_volta_como_estava() {
        use std::os::windows::fs::OpenOptionsExt;
        let p = pasta("falha");
        // arquivo aberto sem dividir com ninguém: o Windows não deixa mover a pasta dele
        let preso = fs::OpenOptions::new().read(true).share_mode(0).open(p.join("resources/app.asar")).unwrap();
        assert!(!livre(&p.join("resources/app.asar")));
        assert!(poe(&p, &p.join("atualizacao/nova"), &p.join("atualizacao/velha"), 1).is_err());
        drop(preso);
        assert_eq!([le(&p, "a.exe"), le(&p, "resources/app.asar"), le(&p, "usuario/forja.json"), le(&p, "extra.txt")], ["velho", "velho", "minhas builds", ""]);
        fs::remove_dir_all(p).unwrap();
    }
}
