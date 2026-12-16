// Baixa a base de finais de 5 ou 6 peças do GitHub, confere e extrai. Continua de onde parou.
use sha2::{Digest, Sha256};
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};

// Nome, tamanho, SHA-256 e espaço depois de extrair. Gerado por ferramentas/empacota_base.py.
const PACOTES: [(&str, u64, &str, u64); 2] = include!("pacotes.rs");
const SEM_REDE: &str = "O download parou. Confira a conexão. Ele continua de onde parou.";
const SEM_DISCO: &str = "Não foi possível gravar a base. Confira o espaço em disco e as permissões.";
const PARADO: &str = "Download pausado. Ele continua de onde parou.";
static PARA: AtomicBool = AtomicBool::new(false);
static RODANDO: AtomicBool = AtomicBool::new(false);

pub fn para() { PARA.store(true, Relaxed); }

/// "C:", para a tela.
pub fn disco(pasta: &Path) -> String {
    pasta.components().next().map(|c| c.as_os_str().to_string_lossy().trim_start_matches(r"\\?\").to_string()).unwrap_or_default()
}

pub fn livre(pasta: &Path) -> Option<u64> {
    use std::os::windows::ffi::OsStrExt;
    #[link(name = "kernel32")]
    extern "system" { fn GetDiskFreeSpaceExW(p: *const u16, livre: *mut u64, total: *mut u64, todo: *mut u64) -> i32; }
    let w: Vec<u16> = pasta.as_os_str().encode_wide().chain([0]).collect();
    let mut n = 0u64;
    // SAFETY: texto terminado em zero e ponteiros válidos; os nulos são permitidos.
    (unsafe { GetDiskFreeSpaceExW(w.as_ptr(), &mut n, std::ptr::null_mut(), std::ptr::null_mut()) } != 0).then_some(n)
}

#[derive(serde::Serialize, Clone)]
pub struct Espaco { baixa: u64, ocupa: u64, precisa: u64, livre: u64, disco: String, ja: u64 }

/// O que falta para este limite. `precisa`: pacotes mais arquivos abertos, sem contar o que já foi baixado.
pub fn tamanho(pasta: &Path, limite: u8) -> Espaco {
    let l = faltam(pasta, limite);
    let (total, ocupa): (u64, u64) = (l.iter().map(|p| p.1).sum(), l.iter().map(|p| p.3).sum());
    let ja: u64 = l.iter().filter_map(|p| fs::metadata(parte(pasta, p.0)).ok()).map(|m| m.len()).sum();
    // A pasta pode ainda não existir: o espaço é o do primeiro nível que existe.
    let onde = pasta.ancestors().find(|p| p.exists()).unwrap_or(pasta);
    Espaco { baixa: total.saturating_sub(ja), ocupa, precisa: (total + ocupa).saturating_sub(ja), livre: livre(onde).unwrap_or(0), disco: disco(pasta), ja }
}

fn faltam(pasta: &Path, limite: u8) -> Vec<&'static (&'static str, u64, &'static str, u64)> {
    let tem = crate::bases::verifica(pasta, limite).unwrap_or(0);
    PACOTES.iter().enumerate().filter(|(i, _)| { let n = 5 + *i as u8; n <= limite && tem < n && !(n == 5 && crate::bases::verifica(pasta, 5).is_ok()) }).map(|(_, p)| p).collect()
}

pub fn baixa(pasta: &Path, limite: u8, base: &str, mut avisa: impl FnMut(&str, u64, u64)) -> Result<(), String> {
    if RODANDO.swap(true, Relaxed) { return Err("O download já está em andamento.".into()); }
    PARA.store(false, Relaxed);
    let r = tudo(pasta, limite, base, &mut avisa);
    RODANDO.store(false, Relaxed);
    r
}

fn tudo(pasta: &Path, limite: u8, base: &str, avisa: &mut impl FnMut(&str, u64, u64)) -> Result<(), String> {
    fs::create_dir_all(pasta).map_err(|_| SEM_DISCO)?;
    let lista = faltam(pasta, limite);
    let total: u64 = lista.iter().map(|p| p.1).sum();
    let e = tamanho(pasta, limite);
    if e.livre > 0 && e.livre < e.precisa + 200_000_000 { return Err("Falta espaço neste disco. Libere espaço ou escolha outro.".into()); }
    let mut antes = 0;
    for p in &lista {
        pega(pasta, p, base, &mut |n| avisa("baixa", antes + n, total))?;
        antes += p.1;
    }
    let abertos: u64 = lista.iter().map(|p| p.3).sum();
    let mut feito = 0;
    for p in &lista {
        extrai(pasta, &parte(pasta, p.0), &mut |n| { feito += n; avisa("extrai", feito, abertos) })?;
        let _ = fs::remove_file(parte(pasta, p.0));
    }
    match crate::bases::verifica(pasta, limite) {
        Ok(n) if n >= limite => Ok(()),
        _ => Err("A base baixada não passou na conferência. Tente de novo.".into()),
    }
}

fn parte(pasta: &Path, nome: &str) -> PathBuf { pasta.join(format!("{nome}.parte")) }

fn pega(pasta: &Path, p: &(&str, u64, &str, u64), base: &str, avisa: &mut impl FnMut(u64)) -> Result<(), String> {
    let caminho = parte(pasta, p.0);
    let mut soma = Sha256::new();
    let mut tem = 0u64;
    let mut b = vec![0u8; 1 << 18];
    if let Ok(mut f) = File::open(&caminho) {
        loop { let n = f.read(&mut b).map_err(|_| SEM_DISCO)?; if n == 0 { break; } soma.update(&b[..n]); tem += n as u64; }
    }
    if tem > p.1 { let _ = fs::remove_file(&caminho); soma = Sha256::new(); tem = 0; }
    avisa(tem);
    if tem < p.1 {
        let r = crate::atualiza::pede(&format!("{base}/{}", p.0), tem).map_err(|e| if e.contains("conexão") { SEM_REDE.to_string() } else { "A base ainda não está disponível para baixar.".into() })?;
        // Sem suporte a continuar, o servidor manda tudo desde o início.
        if tem > 0 && r.status() != 206 { soma = Sha256::new(); tem = 0; }
        let mut f = OpenOptions::new().create(true).write(true).append(tem > 0).truncate(tem == 0).open(&caminho).map_err(|_| SEM_DISCO)?;
        let (mut leitor, mut visto) = (r.into_reader().take(p.1 - tem), u64::MAX);
        loop {
            if PARA.load(Relaxed) { return Err(PARADO.into()); }
            let n = leitor.read(&mut b).map_err(|_| SEM_REDE)?;
            if n == 0 { break; }
            f.write_all(&b[..n]).map_err(|_| SEM_DISCO)?;
            soma.update(&b[..n]); tem += n as u64;
            if tem >> 20 != visto { visto = tem >> 20; avisa(tem); }
        }
        if tem < p.1 { return Err(SEM_REDE.into()); }
    }
    let h: String = soma.finalize().iter().map(|x| format!("{x:02x}")).collect();
    if h != p.2 { let _ = fs::remove_file(&caminho); return Err("O arquivo baixado chegou com defeito. Tente de novo.".into()); }
    Ok(())
}

fn extrai(pasta: &Path, pacote: &Path, avisa: &mut impl FnMut(u64)) -> Result<(), String> {
    let mut z = zip::ZipArchive::new(File::open(pacote).map_err(|_| SEM_DISCO)?).map_err(|_| SEM_DISCO)?;
    let mut b = vec![0u8; 1 << 22];
    for i in 0..z.len() {
        let mut a = z.by_index(i).map_err(|_| SEM_DISCO)?;
        let nome = a.name().to_string();
        if !nome.starts_with("stb4") || !nome.ends_with(".bin") || nome.contains(['/', '\\', ':']) { return Err(SEM_DISCO.into()); }
        // O nome final só aparece quando o arquivo está completo (o ZIP confere o CRC no fim da leitura).
        let (alvo, meio) = (pasta.join(&nome), pasta.join(format!("{nome}.meio")));
        let mut f = File::create(&meio).map_err(|_| SEM_DISCO)?;
        loop {
            if PARA.load(Relaxed) { drop(f); let _ = fs::remove_file(&meio); return Err(PARADO.into()); }
            let n = a.read(&mut b).map_err(|_| SEM_DISCO)?;
            if n == 0 { break; }
            f.write_all(&b[..n]).map_err(|_| SEM_DISCO)?;
            avisa(n as u64);
        }
        drop(f);
        fs::rename(&meio, &alvo).map_err(|_| "A base está em uso. Desligue a base de finais e tente de novo.")?;
    }
    Ok(())
}
