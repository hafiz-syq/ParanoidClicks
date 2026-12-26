use std::env;
use std::path::PathBuf;

fn main() {
    let target_os = env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();
    if target_os != "android" {
        return;
    }

    // NDK 30 ships libc++_static.a / libc++abi.a in sysroot/usr/lib/<triple>/.
    // cargo-ndk already links c++_static dynamically; add the static archives
    // explicitly so librust_core.so does not need libc++_shared.so.
    let triple = match env::var("TARGET").unwrap_or_default().as_str() {
        "aarch64-linux-android" => "aarch64-linux-android",
        "armv7-linux-androideabi" => "arm-linux-androideabi",
        "x86_64-linux-android" => "x86_64-linux-android",
        "i686-linux-android" => "i686-linux-android",
        _ => "",
    };

    let host_tag = match env::var("HOST").unwrap_or_default().as_str() {
        h if h.contains("windows") => "windows-x86_64",
        h if h.contains("apple") => "darwin-x86_64",
        _ => "linux-x86_64",
    };

    let ndk = ["ANDROID_NDK_HOME", "ANDROID_NDK_ROOT", "ANDROID_NDK"]
        .iter()
        .find_map(|k| env::var(k).ok().filter(|v| !v.is_empty()))
        .unwrap_or_else(|| r"D:\Android\Sdk\ndk\30.0.16248370".to_string());

    if !triple.is_empty() {
        let lib_dir = PathBuf::from(&ndk)
            .join("toolchains")
            .join("llvm")
            .join("prebuilt")
            .join(host_tag)
            .join("sysroot")
            .join("usr")
            .join("lib")
            .join(triple);
        let cxx = lib_dir.join("libc++_static.a");
        let cxxabi = lib_dir.join("libc++abi.a");
        println!("cargo:rustc-link-arg={}", cxx.display());
        println!("cargo:rustc-link-arg={}", cxxabi.display());
    }

    // NDK 30's libc.a also defines `rust_eh_personality`, which collides with
    // Rust std's definition. Both implementations are equivalent.
    println!("cargo:rustc-link-arg=-Wl,--allow-multiple-definition");
}
