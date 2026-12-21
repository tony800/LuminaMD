use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;
use walkdir::WalkDir;

#[derive(Serialize, Deserialize, Clone)]
pub struct FilePayload {
    pub path: String,
    pub name: String,
    pub content: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct FileNode {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub children: Option<Vec<FileNode>>,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct FolderPayload {
    pub root_path: String,
    pub root_name: String,
    pub tree: Vec<FileNode>,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SavedPayload {
    pub path: String,
    pub name: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SearchMatch {
    pub file_path: String,
    pub file_name: String,
    pub line: usize,
    pub preview: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DiskDocEntry {
    pub path: String,
    pub name: String,
}

struct InitialFileState(Mutex<Option<FilePayload>>);

fn is_supported_doc(name: &str) -> bool {
    let lower = name.to_lowercase();
    lower.ends_with(".md")
        || lower.ends_with(".markdown")
        || lower.ends_with(".mmd")
        || lower.ends_with(".mermaid")
        || lower.ends_with(".excalidraw")
        || lower.ends_with(".txt")
}

fn is_ignored_dir(name: &str) -> bool {
    let lower = name.to_lowercase();
    name.starts_with('.')
        || lower == "windows"
        || lower == "program files"
        || lower == "program files (x86)"
        || lower == "programdata"
        || lower == "$recycle.bin"
        || lower == "system volume information"
        || lower == "appdata"
        || lower == "node_modules"
        || lower == "target"
        || lower == "venv"
        || lower == "__pycache__"
}

fn build_tree(dir: &Path) -> Vec<FileNode> {
    let mut nodes = Vec::new();
    let Ok(entries) = fs::read_dir(dir) else {
        return nodes;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || name == "node_modules" || name == "target" {
            continue;
        }
        if path.is_dir() {
            let children = build_tree(&path);
            if !children.is_empty() || name == "assets" {
                nodes.push(FileNode {
                    name,
                    path: path.to_string_lossy().to_string(),
                    is_dir: true,
                    children: Some(children),
                });
            }
        } else if is_supported_doc(&name) {
            nodes.push(FileNode {
                name,
                path: path.to_string_lossy().to_string(),
                is_dir: false,
                children: None,
            });
        }
    }

    nodes.sort_by(|a, b| match (a.is_dir, b.is_dir) {
        (true, false) => std::cmp::Ordering::Less,
        (false, true) => std::cmp::Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });
    nodes
}

#[tauri::command]
fn take_initial_file(state: State<InitialFileState>) -> Option<FilePayload> {
    state.0.lock().ok().and_then(|mut g| g.take())
}

#[tauri::command]
fn open_file_dialog(app: tauri::AppHandle) -> Result<Option<FilePayload>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter(
            "Markdown & Flowchart",
            &["md", "markdown", "mmd", "mermaid", "txt"],
        )
        .blocking_pick_file();

    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
    let content = fs::read_to_string(&path_buf).map_err(|e| e.to_string())?;
    let name = path_buf
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "untitled.md".to_string());

    Ok(Some(FilePayload {
        path: path_buf.to_string_lossy().to_string(),
        name,
        content,
    }))
}

#[tauri::command]
fn open_folder_dialog(app: tauri::AppHandle) -> Result<Option<FolderPayload>, String> {
    let picked = app.dialog().file().blocking_pick_folder();
    let Some(folder_path) = picked else {
        return Ok(None);
    };
    let path_buf = folder_path.into_path().map_err(|e| e.to_string())?;
    let root_name = path_buf
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| path_buf.to_string_lossy().to_string());
    let tree = build_tree(&path_buf);

    Ok(Some(FolderPayload {
        root_path: path_buf.to_string_lossy().to_string(),
        root_name,
        tree,
    }))
}

#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_text_file(path: String, content: String) -> Result<(), String> {
    if let Some(parent) = Path::new(&path).parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&path, content).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_file_dialog(
    app: tauri::AppHandle,
    content: String,
    suggested_name: String,
) -> Result<Option<SavedPayload>, String> {
    let picked = app
        .dialog()
        .file()
        .set_file_name(&suggested_name)
        .add_filter(
            "Markdown & Flowchart",
            &["md", "markdown", "mmd", "mermaid", "html", "txt"],
        )
        .blocking_save_file();

    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
    fs::write(&path_buf, content).map_err(|e| e.to_string())?;
    let name = path_buf
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or(suggested_name);

    Ok(Some(SavedPayload {
        path: path_buf.to_string_lossy().to_string(),
        name,
    }))
}

#[tauri::command]
fn save_image_asset(doc_path: String, file_name: String, bytes: Vec<u8>) -> Result<String, String> {
    let doc = PathBuf::from(doc_path);
    let base_dir = doc.parent().ok_or("Invalid document path")?;
    let assets_dir = base_dir.join("assets");
    fs::create_dir_all(&assets_dir).map_err(|e| e.to_string())?;
    let target = assets_dir.join(&file_name);
    fs::write(&target, bytes).map_err(|e| e.to_string())?;
    Ok(format!("assets/{}", file_name))
}

#[tauri::command]
fn search_workspace(root_path: String, query: String) -> Vec<SearchMatch> {
    let mut results = Vec::new();
    let lower_q = query.to_lowercase();
    if lower_q.trim().is_empty() {
        return results;
    }

    for entry in WalkDir::new(&root_path)
        .into_iter()
        .filter_entry(|e| {
            let name = e.file_name().to_string_lossy();
            !name.starts_with('.') && name != "node_modules" && name != "target"
        })
        .flatten()
    {
        if !entry.file_type().is_file() {
            continue;
        }
        let file_name = entry.file_name().to_string_lossy().to_string();
        if !is_supported_doc(&file_name) {
            continue;
        }
        let Ok(content) = fs::read_to_string(entry.path()) else {
            continue;
        };
        for (idx, line) in content.lines().enumerate() {
            if line.to_lowercase().contains(&lower_q) {
                results.push(SearchMatch {
                    file_path: entry.path().to_string_lossy().to_string(),
                    file_name: file_name.clone(),
                    line: idx + 1,
                    preview: line.trim().chars().take(140).collect(),
                });
                if results.len() >= 200 {
                    return results;
                }
            }
        }
    }

    results
}

fn get_index_cache_path(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|dir| dir.join("doc_index.json"))
}

fn scan_all_drives_for_docs() -> Vec<DiskDocEntry> {
    let roots: Vec<PathBuf> = (b'A'..=b'Z')
        .map(|c| PathBuf::from(format!("{}:\\", c as char)))
        .filter(|p| p.exists())
        .collect();

    let entries: Vec<DiskDocEntry> = roots
        .par_iter()
        .flat_map(|root| {
            let mut local = Vec::new();
            for entry in WalkDir::new(root)
                .follow_links(false)
                .into_iter()
                .filter_entry(|e| {
                    if e.depth() == 0 {
                        return true;
                    }
                    if e.file_type().is_dir() {
                        let name = e.file_name().to_string_lossy();
                        return !is_ignored_dir(&name);
                    }
                    true
                })
                .flatten()
            {
                if !entry.file_type().is_file() {
                    continue;
                }
                let name = entry.file_name().to_string_lossy().to_string();
                let lower = name.to_lowercase();
                if lower.ends_with(".md")
                    || lower.ends_with(".markdown")
                    || lower.ends_with(".mmd")
                    || lower.ends_with(".mermaid")
                    || lower.ends_with(".excalidraw")
                {
                    local.push(DiskDocEntry {
                        path: entry.path().to_string_lossy().to_string(),
                        name,
                    });
                }
            }
            local
        })
        .collect();

    entries
}

#[tauri::command]
fn build_disk_doc_index(app: tauri::AppHandle, refresh: bool) -> Vec<DiskDocEntry> {
    if !refresh {
        if let Some(cache_path) = get_index_cache_path(&app) {
            if let Ok(raw) = fs::read_to_string(&cache_path) {
                if let Ok(cached) = serde_json::from_str::<Vec<DiskDocEntry>>(&raw) {
                    if !cached.is_empty() {
                        return cached;
                    }
                }
            }
        }
    }

    let entries = scan_all_drives_for_docs();
    if let Some(cache_path) = get_index_cache_path(&app) {
        if let Some(parent) = cache_path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if let Ok(json) = serde_json::to_string(&entries) {
            let _ = fs::write(cache_path, json);
        }
    }
    entries
}

#[tauri::command]
fn search_disk_content(app: tauri::AppHandle, query: String) -> Vec<SearchMatch> {
    let lower_q = query.trim().to_lowercase();
    if lower_q.is_empty() {
        return Vec::new();
    }

    let docs = build_disk_doc_index(app, false);
    let matches: Vec<SearchMatch> = docs
        .par_iter()
        .filter(|doc| !doc.name.to_lowercase().ends_with(".excalidraw"))
        .flat_map(|doc| {
            let mut local = Vec::new();
            let Ok(meta) = fs::metadata(&doc.path) else {
                return local;
            };
            if meta.len() > 2 * 1024 * 1024 {
                return local;
            }
            let Ok(content) = fs::read_to_string(&doc.path) else {
                return local;
            };
            for (idx, line) in content.lines().enumerate() {
                if line.to_lowercase().contains(&lower_q) {
                    local.push(SearchMatch {
                        file_path: doc.path.clone(),
                        file_name: doc.name.clone(),
                        line: idx + 1,
                        preview: line.trim().chars().take(140).collect(),
                    });
                    if local.len() >= 5 {
                        break;
                    }
                }
            }
            local
        })
        .collect();

    matches.into_iter().take(150).collect()
}

#[cfg(target_os = "windows")]
#[link(name = "kernel32")]
unsafe extern "system" {
    fn GetUserDefaultUILanguage() -> u16;
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreferredLocale {
    pub locale: String,
    pub installer_mtime: u64,
}

#[tauri::command]
fn get_preferred_locale(app: tauri::AppHandle) -> PreferredLocale {
    if let Ok(dir) = app.path().app_local_data_dir() {
        let marker = dir.join("installer-locale.txt");
        if let Ok(content) = fs::read_to_string(&marker) {
            let trimmed = content.trim();
            if trimmed == "zh-CN" || trimmed == "en-US" {
                let mtime = fs::metadata(&marker)
                    .and_then(|m| m.modified())
                    .ok()
                    .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                    .map(|d| d.as_secs())
                    .unwrap_or(0);
                return PreferredLocale {
                    locale: trimmed.to_string(),
                    installer_mtime: mtime,
                };
            }
        }
    }
    #[cfg(target_os = "windows")]
    {
        let lang_id = unsafe { GetUserDefaultUILanguage() };
        let locale = if (lang_id & 0x3FF) == 0x04 {
            "zh-CN".to_string()
        } else {
            "en-US".to_string()
        };
        return PreferredLocale {
            locale,
            installer_mtime: 0,
        };
    }
    #[cfg(not(target_os = "windows"))]
    {
        PreferredLocale {
            locale: "en-US".to_string(),
            installer_mtime: 0,
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_file = std::env::args()
        .nth(1)
        .and_then(|arg| {
            let path = PathBuf::from(&arg);
            if path.is_file() {
                fs::read_to_string(&path).ok().map(|content| FilePayload {
                    path: path.to_string_lossy().to_string(),
                    name: path
                        .file_name()
                        .map(|n| n.to_string_lossy().to_string())
                        .unwrap_or_else(|| "untitled.md".to_string()),
                    content,
                })
            } else {
                None
            }
        });

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_focus();
            }
            if let Some(arg) = args.get(1) {
                let path = PathBuf::from(arg);
                if path.is_file() {
                    if let Ok(content) = fs::read_to_string(&path) {
                        let payload = FilePayload {
                            path: path.to_string_lossy().to_string(),
                            name: path
                                .file_name()
                                .map(|n| n.to_string_lossy().to_string())
                                .unwrap_or_else(|| "untitled.md".to_string()),
                            content,
                        };
                        let _ = app.emit("open-file-from-cli", payload);
                    }
                }
            }
        }))
        .manage(InitialFileState(Mutex::new(initial_file)))
        .invoke_handler(tauri::generate_handler![
            take_initial_file,
            open_file_dialog,
            open_folder_dialog,
            read_text_file,
            write_text_file,
            save_file_dialog,
            save_image_asset,
            search_workspace,
            build_disk_doc_index,
            search_disk_content,
            get_preferred_locale
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
