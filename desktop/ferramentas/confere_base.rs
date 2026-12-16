// Verificador leve para a ponte de testes, sem compilar o Tauri.
#[path = "../src-tauri/src/bases.rs"]
mod bases;

fn main() {
    let mut args = std::env::args().skip(1);
    let pasta = args.next().unwrap();
    let limite = args.next().unwrap().parse().unwrap();
    match bases::verifica(std::path::Path::new(&pasta), limite) {
        Ok(n) => println!("{n}"),
        Err(aviso) => println!("{aviso}"),
    }
}
