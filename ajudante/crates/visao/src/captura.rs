//! Uma foto de uma janela, com a captura oficial do Windows. Pega só a janela pedida:
//! outras janelas, monitores, notificações e o próprio painel não aparecem. Nada fica ligado depois.
use crate::imagem::Imagem;
use std::{cell::RefCell, sync::mpsc, time::Duration};
use windows::{
    core::{factory, Interface, Result},
    Foundation::TypedEventHandler,
    Graphics::{
        Capture::{Direct3D11CaptureFramePool, GraphicsCaptureItem, GraphicsCaptureSession},
        DirectX::{Direct3D11::IDirect3DDevice, DirectXPixelFormat},
    },
    Win32::{
        Foundation::{HMODULE, HWND},
        Graphics::{
            Direct3D::{D3D_DRIVER_TYPE, D3D_DRIVER_TYPE_HARDWARE, D3D_DRIVER_TYPE_WARP},
            Direct3D11::*,
            Dxgi::IDXGIDevice,
        },
        System::WinRT::{
            Direct3D11::{CreateDirect3D11DeviceFromDXGIDevice, IDirect3DDxgiInterfaceAccess},
            Graphics::Capture::IGraphicsCaptureItemInterop,
            RoInitialize, RO_INIT_MULTITHREADED,
        },
    },
};

/// Liga o WinRT nesta thread. Chamar mais de uma vez não faz mal.
pub fn inicia() {
    // SAFETY: só inicializa a thread atual; o erro "já iniciado" é inofensivo.
    let _ = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
}

fn placa(tipo: D3D_DRIVER_TYPE) -> Result<(ID3D11Device, ID3D11DeviceContext)> {
    let (mut d, mut c) = (None, None);
    // SAFETY: ponteiros locais válidos durante a chamada.
    unsafe { D3D11CreateDevice(None, tipo, HMODULE::default(), D3D11_CREATE_DEVICE_BGRA_SUPPORT, None, D3D11_SDK_VERSION, Some(&mut d), None, Some(&mut c))? };
    Ok((d.unwrap(), c.unwrap()))
}

pub fn janela(hwnd: isize) -> std::result::Result<Imagem, String> {
    if !GraphicsCaptureSession::IsSupported().unwrap_or(false) {
        return Err("Este Windows não tem a captura de janela (precisa do Windows 10 versão 1903 ou mais novo).".into());
    }
    tira(hwnd).map_err(|e| format!("Não consegui fotografar a janela do jogo: {}", e.message()))
}

type Placa = (ID3D11Device, ID3D11DeviceContext);
// criar o acesso à placa é a parte cara; ele fica guardado enquanto o leitor estiver ligado, sem captura aberta
thread_local! { static PLACA: RefCell<Option<Placa>> = const { RefCell::new(None) }; }

fn tira(hwnd: isize) -> Result<Imagem> {
    let guardada = PLACA.with(|p| p.borrow_mut().take()).filter(|(d, _)| unsafe { d.GetDeviceRemovedReason() }.is_ok());
    let (d, ctx) = match guardada {
        Some(p) => p,
        None => placa(D3D_DRIVER_TYPE_HARDWARE).or_else(|_| placa(D3D_DRIVER_TYPE_WARP))?,
    };
    PLACA.with(|p| *p.borrow_mut() = Some((d.clone(), ctx.clone())));
    // SAFETY: interfaces COM válidas; a memória mapeada só é lida entre Map e Unmap, com o passo que o driver informou.
    unsafe {
        let t0 = std::time::Instant::now();
        let passo = |n: &str| {
            if cfg!(feature = "tempo") {
                eprintln!("  captura {n}: {:?}", t0.elapsed())
            }
        };
        let disp: IDirect3DDevice = CreateDirect3D11DeviceFromDXGIDevice(&d.cast::<IDXGIDevice>()?)?.cast()?;
        let item: GraphicsCaptureItem = factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>()?.CreateForWindow(HWND(hwnd as _))?;
        let tam = item.Size()?;
        let fila = Direct3D11CaptureFramePool::CreateFreeThreaded(&disp, DirectXPixelFormat::B8G8R8A8UIntNormalized, 1, tam)?;
        let (tx, rx) = mpsc::channel();
        fila.FrameArrived(&TypedEventHandler::new(move |_, _| {
            let _ = tx.send(());
            Ok(())
        }))?;
        let s = fila.CreateCaptureSession(&item)?;
        let _ = s.SetIsCursorCaptureEnabled(false);
        let _ = s.SetIsBorderRequired(false); // sem a moldura amarela, onde o Windows permite
        passo("sessão");
        s.StartCapture()?;
        let chegou = rx.recv_timeout(Duration::from_secs(2)).is_ok();
        let quadro = fila.TryGetNextFrame();
        let _ = s.Close();
        if !chegou {
            let _ = fila.Close();
            return Err(windows::core::Error::new(windows::Win32::Foundation::E_FAIL, "a janela não respondeu; ela está minimizada?"));
        }
        passo("quadro");
        let quadro = quadro?;
        let tex: ID3D11Texture2D = quadro.Surface()?.cast::<IDirect3DDxgiInterfaceAccess>()?.GetInterface()?;
        let mut desc = D3D11_TEXTURE2D_DESC::default();
        tex.GetDesc(&mut desc);
        let copia = D3D11_TEXTURE2D_DESC { Usage: D3D11_USAGE_STAGING, BindFlags: 0, CPUAccessFlags: D3D11_CPU_ACCESS_READ.0 as u32, MiscFlags: 0, ..desc };
        let mut t = None;
        d.CreateTexture2D(&copia, None, Some(&mut t))?;
        let t = t.unwrap();
        ctx.CopyResource(&t, &tex);
        let mut m = D3D11_MAPPED_SUBRESOURCE::default();
        ctx.Map(&t, 0, D3D11_MAP_READ, 0, Some(&mut m))?;
        let (l, a) = ((desc.Width as i32).min(tam.Width).max(0) as usize, (desc.Height as i32).min(tam.Height).max(0) as usize);
        let mut px = Vec::with_capacity(l * a * 4);
        for y in 0..a {
            px.extend_from_slice(std::slice::from_raw_parts((m.pData as *const u8).add(y * m.RowPitch as usize), l * 4));
        }
        ctx.Unmap(&t, 0);
        passo("cópia");
        let _ = (quadro.Close(), fila.Close());
        Ok(Imagem { l, a, px })
    }
}
