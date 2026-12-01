use crate::hub_layout::{Plan, Shared};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashSet;

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "kebab-case", deny_unknown_fields)]
pub enum Request {
    ExportFile {
        name: String,
        source: String,
    },
    Devices,
    RequestCatalog {
        device: String,
    },
    CatalogStatus {
        job: String,
    },
    RequestAssets {
        job: String,
        plans: Vec<String>,
    },
    ImportPlans {
        job: String,
    },
    Cancel {
        job: String,
    },
    StorageInfo {
        protected: Vec<crate::hub_exchange::AssetKey>,
    },
    Cleanup {
        protected: Vec<crate::hub_exchange::AssetKey>,
    },
}
pub fn run(
    hub: Shared,
    request: Request,
    devices: Vec<(String, String)>,
    owner: usize,
) -> Result<Value, String> {
    let exchange = hub.lock().unwrap().exchange.clone();
    if let Request::ExportFile { name, source } = request {
        return save_file(owner, name, source).map(|value| json!(value));
    }
    if matches!(request, Request::Devices) {
        let peers = exchange.lock().unwrap().peers();
        return Ok(json!(devices
            .into_iter()
            .map(|(id, name)| {
                let (ready, count) = peers.get(&id).copied().unwrap_or((false, 0));
                json!({"id":id,"name":name,"ready":ready,"count":count})
            })
            .collect::<Vec<_>>()));
    }
    let permitted: HashSet<_> = devices.into_iter().map(|(id, _)| id).collect();
    match request {
        Request::StorageInfo { protected } => hub.lock().unwrap().maintain_assets(
            Some(protected),
            false,
            std::time::Duration::from_secs(300),
        ),
        Request::Cleanup { protected } => hub.lock().unwrap().maintain_assets(
            Some(protected),
            true,
            std::time::Duration::from_secs(300),
        ),
        Request::RequestCatalog { device } => {
            if !permitted.contains(&device) {
                return Err("设备已移除或没有方案权限".into());
            }
            exchange
                .lock()
                .unwrap()
                .begin(&device)
                .map(|id| json!({"id":id}))
        }
        Request::CatalogStatus { job } => {
            if !exchange
                .lock()
                .unwrap()
                .owner(&job)
                .is_some_and(|id| permitted.contains(id))
            {
                exchange.lock().unwrap().cancel(&job);
                return Err("设备已移除或方案传输已结束".into());
            }
            exchange.lock().unwrap().status(&job)
        }
        Request::Cancel { job } => {
            exchange.lock().unwrap().cancel(&job);
            Ok(json!({}))
        }
        Request::RequestAssets { job, plans } => {
            if !exchange
                .lock()
                .unwrap()
                .owner(&job)
                .is_some_and(|id| permitted.contains(id))
            {
                return Err("设备已移除或方案传输已结束".into());
            }
            let assets = exchange.lock().unwrap().plan_assets(&job, &plans)?;
            let mut present = HashSet::new();
            {
                let store = hub.lock().unwrap();
                for asset in assets {
                    let exists = if asset.kind == "image" {
                        store.image_assets.read(&asset.id).is_ok()
                    } else {
                        store.pet_assets.read(&asset.id).is_ok()
                    };
                    if exists {
                        present.insert(asset);
                    }
                }
            }
            exchange.lock().unwrap().prepare(&job, plans, &present)?;
            Ok(json!({}))
        }
        Request::ImportPlans { job } => {
            if !exchange
                .lock()
                .unwrap()
                .owner(&job)
                .is_some_and(|id| permitted.contains(id))
            {
                return Err("设备已移除或方案传输已结束".into());
            }
            let plans: Vec<Plan> = exchange.lock().unwrap().finish(&job)?;
            Ok(json!(plans))
        }
        _ => Err("HuB 操作无效".into()),
    }
}
fn save_file(owner: usize, name: String, source: String) -> Result<Option<String>, String> {
    if source.len() > 128 * 1024 * 1024 || serde_json::from_str::<Value>(&source).is_err() {
        return Err("HuB 配置超出限制或包含无效内容。".into());
    }
    let name: String = name
        .chars()
        .map(|c| {
            if c.is_control() || "<>:\"/\\|?*".contains(c) {
                '_'
            } else {
                c
            }
        })
        .take(60)
        .collect();
    let name = format!(
        "{}.plumelink-hub.json",
        if name.trim().is_empty() {
            "HuB"
        } else {
            name.trim()
        }
    );
    std::thread::spawn(move || unsafe {
        use windows::{
            core::{w, HRESULT, PCWSTR},
            Win32::{
                Foundation::HWND,
                System::Com::{
                    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize,
                    CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED,
                },
                UI::Shell::{
                    Common::COMDLG_FILTERSPEC, FileSaveDialog, IFileSaveDialog,
                    FOS_DONTADDTORECENT, FOS_FORCEFILESYSTEM, FOS_OVERWRITEPROMPT,
                    FOS_PATHMUSTEXIST, SIGDN_FILESYSPATH,
                },
            },
        };
        CoInitializeEx(None, COINIT_APARTMENTTHREADED)
            .ok()
            .map_err(|_| "无法打开系统选择器")?;
        let result = (|| -> Result<Option<String>, String> {
            let dialog: IFileSaveDialog =
                CoCreateInstance(&FileSaveDialog, None, CLSCTX_INPROC_SERVER)
                    .map_err(|_| "无法打开系统选择器")?;
            dialog
                .SetOptions(
                    FOS_FORCEFILESYSTEM
                        | FOS_PATHMUSTEXIST
                        | FOS_DONTADDTORECENT
                        | FOS_OVERWRITEPROMPT,
                )
                .map_err(|_| "无法打开系统选择器")?;
            dialog
                .SetFileTypes(&[COMDLG_FILTERSPEC {
                    pszName: w!("PlumeLink HuB (*.json)"),
                    pszSpec: w!("*.json"),
                }])
                .map_err(|_| "无法打开系统选择器")?;
            dialog
                .SetDefaultExtension(w!("json"))
                .map_err(|_| "无法打开系统选择器")?;
            let wide: Vec<u16> = name.encode_utf16().chain(Some(0)).collect();
            dialog
                .SetFileName(PCWSTR(wide.as_ptr()))
                .map_err(|_| "无法打开系统选择器")?;
            if let Err(error) = dialog.Show(Some(HWND(owner as *mut _))) {
                if error.code() == HRESULT::from_win32(1223) {
                    return Ok(None);
                }
                return Err("无法打开系统选择器".into());
            }
            let item = dialog.GetResult().map_err(|_| "无法读取所选文件")?;
            let wide = item
                .GetDisplayName(SIGDN_FILESYSPATH)
                .map_err(|_| "无法读取所选文件")?;
            let path = wide.to_string();
            CoTaskMemFree(Some(wide.0.cast()));
            let path = std::path::PathBuf::from(path.map_err(|_| "无法读取所选文件")?);
            let directory = path.parent().ok_or("无法保存方案文件")?;
            let mut temporary =
                tempfile::NamedTempFile::new_in(directory).map_err(|_| "无法保存方案文件")?;
            use std::io::Write;
            temporary
                .write_all(source.as_bytes())
                .map_err(|_| "无法保存方案文件")?;
            temporary
                .as_file()
                .sync_all()
                .map_err(|_| "无法保存方案文件")?;
            temporary.persist(&path).map_err(|_| "无法保存方案文件")?;
            Ok(Some(path.to_string_lossy().into_owned()))
        })();
        CoUninitialize();
        result
    })
    .join()
    .map_err(|_| "无法保存方案文件".to_owned())?
}
