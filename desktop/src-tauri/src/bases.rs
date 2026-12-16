use std::{fs::File, io::Read, path::Path};

// Manifesto da STB4: classe de material e tamanho de cada um dos dois arquivos.
// Lemos apenas os cabeçalhos. A confirmação final vem do tbinfo da engine.
fn confere(pasta: &Path, classe: &str, tamanho: u64, distancia: bool) -> bool {
    let (prefixo, marca) = if distancia { ("stb4d", b"STBd") } else { ("stb4", b"STB4") };
    let Ok(mut arquivo) = File::open(pasta.join(format!("{prefixo}_{classe}.bin"))) else {
        return false;
    };
    let mut cab = [0u8; 24];
    if arquivo.metadata().map(|m| m.len()).ok() != Some(tamanho)
        || arquivo.read_exact(&mut cab).is_err() || &cab[..4] != marca {
        return false;
    }
    let campos = cab[4..].chunks_exact(4).map(|b| u32::from_le_bytes(b.try_into().unwrap()));
    campos.eq(classe.bytes().map(|c| u32::from(c - b'0')).chain([tamanho as u32 - 24]))
}

pub fn verifica(pasta: &Path, limite: u8) -> Result<u8, &'static str> {
    if !pasta.is_dir() {
        return Err("A pasta foi movida ou está inacessível. Escolha a pasta novamente.");
    }
    if !pasta.join("stb4_0101.bin").is_file() {
        return Err("Não encontrei a base STB4. Escolha a pasta que contém os arquivos .bin.");
    }
    let mut maximo = 5;
    let mut falta_seis = false;
    for linha in include_str!("stb4.txt").lines() {
        let (classe, bytes) = linha.split_once(' ').unwrap();
        let pecas = classe.bytes().map(|c| c - b'0').sum::<u8>();
        if pecas > limite { continue; }
        for distancia in [false, true] {
            if !confere(pasta, classe, bytes.parse().unwrap(), distancia) {
                if pecas < 6 {
                    return Err("A base está incompleta ou danificada. Extraia todos os arquivos na mesma pasta.");
                }
                falta_seis = true;
            } else if pecas == 6 {
                maximo = 6;
            }
        }
    }
    if falta_seis && maximo == 6 {
        return Err("A base de 6 peças está incompleta. Confira os arquivos do download.");
    }
    Ok(maximo)
}
