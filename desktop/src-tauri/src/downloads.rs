use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::json;
use tauri::{AppHandle, Emitter, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadSubtitle {
    pub url: String,
    #[serde(default)]
    pub lang: Option<String>,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub file_id: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadSubtitlePath {
    pub lang: String,
    pub path: String,
    #[serde(default)]
    pub file_id: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadEntry {
    pub id: String,
    pub name: String,
    pub m3u8_url: String,
    pub download_path: String,
    pub file_path: Option<String>,
    pub status: String,
    pub progress: u32,
    pub speed: String,
    pub size: String,
    pub total_fragments: u32,
    pub completed_fragments: u32,
    pub last_message: String,
    pub started_at: u64,
    pub completed_at: Option<u64>,
    #[serde(default)]
    pub media_id: Option<serde_json::Value>,
    #[serde(default)]
    pub media_type: Option<String>,
    #[serde(default)]
    pub season: Option<u32>,
    #[serde(default)]
    pub episode: Option<u32>,
    #[serde(default)]
    pub poster_path: Option<String>,
    #[serde(default)]
    pub tmdb_id: Option<serde_json::Value>,
    #[serde(default)]
    pub subtitles: Vec<DownloadSubtitle>,
    #[serde(default)]
    pub subtitle_paths: Vec<DownloadSubtitlePath>,
    #[serde(default)]
    pub log_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloaderCheck {
    pub exists: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub token: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunDownloadArgs {
    pub token: Option<String>,
    pub m3u8_url: String,
    pub name: String,
    pub download_path: String,
    #[serde(default)]
    pub media_id: Option<serde_json::Value>,
    #[serde(default)]
    pub media_type: Option<String>,
    #[serde(default)]
    pub season: Option<u32>,
    #[serde(default)]
    pub episode: Option<u32>,
    #[serde(default)]
    pub poster_path: Option<String>,
    #[serde(default)]
    pub tmdb_id: Option<serde_json::Value>,
    #[serde(default)]
    pub subtitles: Vec<DownloadSubtitle>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunDownloadResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

pub struct DownloadState {
    pub downloads: Mutex<Vec<DownloadEntry>>,
    pub active: Mutex<HashMap<String, Child>>,
    pub trusted: Mutex<HashMap<String, String>>,
    pub counter: AtomicU64,
}

impl Default for DownloadState {
    fn default() -> Self {
        Self {
            downloads: Mutex::new(Vec::new()),
            active: Mutex::new(HashMap::new()),
            trusted: Mutex::new(HashMap::new()),
            counter: AtomicU64::new(1),
        }
    }
}

type SharedState = Arc<DownloadState>;

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn new_id(state: &DownloadState) -> String {
    let n = state.counter.fetch_add(1, Ordering::Relaxed);
    format!("nf_{}_{:x}_{:x}", now_ms(), std::process::id(), n)
}

fn downloads_file(app: &AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("nightfall"));
    let _ = fs::create_dir_all(&dir);
    dir.join("downloads.json")
}

fn load_downloads(app: &AppHandle, state: &DownloadState) {
    let mut downloads = state.downloads.lock().unwrap();
    let raw = match fs::read_to_string(downloads_file(app)) {
        Ok(raw) => raw,
        Err(_) => return,
    };
    let parsed: Vec<DownloadEntry> = match serde_json::from_str(&raw) {
        Ok(v) => v,
        Err(_) => return,
    };
    let mut sorted = parsed;
    sorted.sort_by_key(|d| d.completed_at.unwrap_or(d.started_at));
    sorted.reverse();
    let mut seen: HashMap<String, DownloadEntry> = HashMap::new();
    for entry in sorted {
        let key = match (&entry.tmdb_id, &entry.media_type) {
            (Some(id), Some(kind)) => format!(
                "{}|{}|{}|{}",
                id,
                kind,
                entry.season.unwrap_or(0),
                entry.episode.unwrap_or(0)
            ),
            _ => entry.id.clone(),
        };
        seen.entry(key).or_insert(entry);
    }
    *downloads = seen.into_values().collect();
}

fn save_downloads(app: &AppHandle, state: &DownloadState) {
    let downloads = state.downloads.lock().unwrap();
    let to_save: Vec<&DownloadEntry> = downloads
        .iter()
        .filter(|d| d.status != "downloading" && d.status != "error")
        .collect();
    if let Ok(json) = serde_json::to_string_pretty(&to_save) {
        let _ = fs::write(downloads_file(app), json);
    }
}

fn emit_progress(app: &AppHandle, payload: serde_json::Value) {
    let _ = app.emit("download-progress", payload);
}

fn append_log(path: &Path, line: &str) {
    if let Ok(mut file) = fs::OpenOptions::new().create(true).append(true).open(path) {
        use std::io::Write;
        let _ = writeln!(file, "{}", line);
    }
}

fn cleanup_temp_files(dir: &str) {
    let patterns = [".part", ".part.", ".tmp", ".ytdl", ".part-Frag"];
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if patterns.iter().any(|p| name.contains(p)) {
                let _ = fs::remove_file(entry.path());
            }
        }
    }
}

fn safe_name(name: &str) -> String {
    name.chars()
        .filter(|c| !matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*'))
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .trim()
        .to_string()
}

fn format_bytes(bytes: u64) -> String {
    if bytes > 1_000_000_000 {
        format!("{:.2} GB", bytes as f64 / 1_000_000_000.0)
    } else if bytes > 1_000_000 {
        format!("{:.1} MB", bytes as f64 / 1_000_000.0)
    } else if bytes > 1_000 {
        format!("{:.1} KB", bytes as f64 / 1_000.0)
    } else {
        format!("{} B", bytes)
    }
}

fn parse_hms(s: &str) -> Option<f64> {
    let parts: Vec<&str> = s.split(':').collect();
    if parts.len() != 3 {
        return None;
    }
    let h: f64 = parts[0].parse().ok()?;
    let m: f64 = parts[1].parse().ok()?;
    let sec: f64 = parts[2].parse().ok()?;
    Some(h * 3600.0 + m * 60.0 + sec)
}

fn between<'a>(s: &'a str, start: &str, end: &str) -> Option<&'a str> {
    let i = s.find(start)? + start.len();
    let rest = &s[i..];
    let j = rest.find(end)?;
    Some(&rest[..j])
}

/// Parses one line of vid-dl-cli-only / yt-dlp / ffmpeg output, mutating the
/// download entry and returning a partial progress payload to broadcast.
fn handle_line(
    line: &str,
    entry: &mut DownloadEntry,
    ffmpeg_total: &mut f64,
) -> Option<serde_json::Value> {
    let trimmed = line.trim();
    if trimmed.is_empty() {
        return None;
    }
    let mut update = serde_json::Map::new();

    // (frag N/total) — source of truth for HLS progress
    if let Some((cur, total)) =
        between(trimmed, "(frag ", ")").and_then(|p| p.split_once('/'))
    {
        if let (Ok(cur), Ok(total)) = (cur.trim().parse::<u32>(), total.trim().parse::<u32>()) {
            if total > 0 {
                entry.completed_fragments = cur;
                entry.total_fragments = total;
                entry.progress = ((cur as f64 / total as f64) * 100.0).min(99.0) as u32;
                entry.last_message = format!("Fragment {} / {}", cur, total);
                update.insert("completedFragments".into(), json!(cur));
                update.insert("totalFragments".into(), json!(total));
                update.insert("progress".into(), json!(entry.progress));
                update.insert("lastMessage".into(), json!(entry.last_message));
            }
        }
    } else if entry.total_fragments == 0 {
        // [download] X% of ~Y
        if let Some(rest) = trimmed.strip_prefix("[download]") {
            if let Some(pct_str) = between(rest, " ", "%") {
                if let Ok(pct) = pct_str.trim().parse::<f64>() {
                    entry.progress = pct.min(99.0) as u32;
                    update.insert("progress".into(), json!(entry.progress));
                    if let Some(size) = between(rest, "of ", " at ") {
                        entry.size = size.trim().trim_start_matches('~').to_string();
                        update.insert("size".into(), json!(entry.size));
                    }
                    entry.last_message = format!("{}% of {}", entry.progress, entry.size);
                    update.insert("lastMessage".into(), json!(entry.last_message));
                }
            }
        }
    }

    // ffmpeg Duration: HH:MM:SS.xx
    if let Some(dur) = between(trimmed, "Duration: ", ",") {
        if let Some(secs) = parse_hms(dur.trim()) {
            if secs > 0.0 {
                *ffmpeg_total = secs;
            }
            return None;
        }
    }

    // ffmpeg size=... time=HH:MM:SS.xx speed=...
    if let (Some(size_idx), Some(time_idx)) = (trimmed.find("size="), trimmed.find("time=")) {
        if size_idx < time_idx {
            let size_part = &trimmed[size_idx + 5..time_idx].trim();
            let time_part = &trimmed[time_idx + 5..];
            let time_str = time_part.split_whitespace().next().unwrap_or("");
            if let Some(elapsed) = parse_hms(time_str) {
                if *ffmpeg_total > 0.0 {
                    entry.progress =
                        ((elapsed / *ffmpeg_total) * 100.0).min(99.0) as u32;
                    update.insert("progress".into(), json!(entry.progress));
                }
                entry.size = size_part.trim_end_matches(|c: char| !c.is_ascii_digit() && !c.is_ascii_alphabetic() && c != '.').to_string();
                update.insert("size".into(), json!(entry.size));
                if let Some(speed) = between(time_part, "speed=", "x") {
                    entry.speed = format!("{}x", speed.trim());
                    update.insert("speed".into(), json!(entry.speed));
                }
                entry.last_message = format!("Processing… {}", entry.size);
                update.insert("lastMessage".into(), json!(entry.last_message));
            }
        }
    }

    // [hlsnative] Total fragments: N
    if let Some(total_str) = trimmed.strip_prefix("Total fragments:").or_else(|| between(trimmed, "Total fragments:", "")) {
        if let Ok(total) = total_str.trim().parse::<u32>() {
            entry.total_fragments = total;
            entry.completed_fragments = 0;
            entry.last_message = format!("HLS: {} fragments", total);
            return Some(json!({
                "id": entry.id,
                "totalFragments": total,
                "completedFragments": 0,
                "lastMessage": entry.last_message,
                "status": entry.status,
            }));
        }
    }

    // [download] Destination: /path/file
    if let Some(dest) = trimmed.strip_prefix("[download] Destination:") {
        entry.file_path = Some(dest.trim().to_string());
        entry.last_message = "Downloading…".into();
        return Some(json!({
            "id": entry.id,
            "filePath": entry.file_path,
            "lastMessage": entry.last_message,
            "status": entry.status,
        }));
    }

    // [Merger] Merging formats into "path"
    if let Some(rest) = trimmed.strip_prefix("[Merger] Merging formats into \"") {
        if let Some(path) = rest.strip_suffix('"') {
            entry.file_path = Some(path.to_string());
            entry.progress = 99;
            entry.last_message = "Merging…".into();
            return Some(json!({
                "id": entry.id,
                "filePath": entry.file_path,
                "progress": 99,
                "lastMessage": entry.last_message,
                "status": entry.status,
            }));
        }
    }

    // Retry / timeout
    if trimmed.to_lowercase().contains("retrying") || trimmed.to_lowercase().contains("timed out") {
        entry.speed = "0 MB/s".into();
        entry.last_message = trimmed.to_string();
        update.insert("speed".into(), json!("0 MB/s"));
        update.insert("lastMessage".into(), json!(trimmed));
    } else if let Some(speed) = between(trimmed, " at ", "/s") {
        let speed = format!("{}/s", speed.trim());
        entry.speed = speed.clone();
        update.insert("speed".into(), json!(speed));
    }

    if update.is_empty() {
        let suppress = entry.last_message.starts_with("Fragment")
            || entry.last_message.starts_with("Retrying")
            || trimmed.starts_with("[yt-dlp DEBUG]")
            || trimmed.starts_with("[debug]")
            || trimmed.to_lowercase().contains("sleeping");
        if !suppress {
            entry.last_message = trimmed.to_string();
            update.insert("lastMessage".into(), json!(trimmed));
        }
    }

    if update.is_empty() {
        None
    } else {
        update.insert("id".into(), json!(entry.id));
        update.insert("status".into(), json!(entry.status));
        Some(serde_json::Value::Object(update))
    }
}

fn download_subtitle_file(url: &str, dest: &Path) -> bool {
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return false;
    }
    let status = Command::new("curl")
        .args([
            "-L",
            "--silent",
            "--show-error",
            "--max-time",
            "20",
            "-A",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
            "-o",
        ])
        .arg(dest)
        .arg(url)
        .status();
    matches!(status, Ok(s) if s.success() && dest.exists())
}

fn subtitle_extension(url: &str, name: Option<&str>) -> String {
    let known = [".vtt", ".srt", ".ass", ".ssa", ".sub", ".idx"];
    let clean = |s: &str| {
        let base = s.split('?').next().unwrap_or(s).split('#').next().unwrap_or(s);
        Path::new(base)
            .extension()
            .map(|e| format!(".{}", e.to_string_lossy().to_lowercase()))
            .unwrap_or_default()
    };
    let url_ext = clean(url);
    if known.contains(&url_ext.as_str()) {
        return url_ext;
    }
    if let Some(name) = name {
        let name_ext = clean(name);
        if known.contains(&name_ext.as_str()) {
            return name_ext;
        }
    }
    ".srt".to_string()
}

fn finish_download(
    app: &AppHandle,
    state: &DownloadState,
    id: String,
    name: String,
    download_path: String,
    log_path: Option<PathBuf>,
    stderr_tail: String,
    exit_success: bool,
) {
    let mut entry = {
        let downloads = state.downloads.lock().unwrap();
        match downloads.iter().find(|d| d.id == id).cloned() {
            Some(e) => e,
            None => return,
        }
    };

    let status = if exit_success { "completed" } else { "error" }.to_string();
    entry.status = status.clone();
    entry.completed_at = Some(now_ms());

    if exit_success {
        entry.progress = 100;
        if let Some(ref lp) = log_path {
            let _ = fs::remove_file(lp);
        }
        entry.log_path = None;
    } else if let Some(ref lp) = log_path {
        append_log(lp, &format!("Failed: download exited unsuccessfully"));
        entry.log_path = Some(lp.to_string_lossy().to_string());
        let error_line = stderr_tail
            .lines()
            .rev()
            .map(str::trim)
            .find(|l| {
                let low = l.to_lowercase();
                low.contains("error")
                    || low.contains("failed")
                    || low.contains("unable")
                    || low.contains("cannot")
                    || low.contains("denied")
            })
            .unwrap_or("");
        let base = if error_line.is_empty() {
            &entry.last_message
        } else {
            error_line
        };
        entry.last_message = if base.is_empty() {
            "Download failed".to_string()
        } else {
            format!("{} (exit error)", base)
        };
    }

    // Detect output file if Destination/Merger line was missed
    if exit_success && entry.file_path.is_none() {
        let exts = [".mp4", ".mkv", ".webm", ".avi", ".ts", ".m4v"];
        if let Ok(items) = fs::read_dir(&download_path) {
            let mut candidates: Vec<(PathBuf, u64)> = items
                .flatten()
                .filter(|i| {
                    i.path().is_file()
                        && exts.iter().any(|e| {
                            i.path()
                                .extension()
                                .map(|x| format!(".{}", x.to_string_lossy()).to_lowercase() == *e)
                                .unwrap_or(false)
                        })
                })
                .filter_map(|i| {
                    let mtime = i
                        .metadata()
                        .ok()
                        .and_then(|m| m.modified().ok())
                        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                        .map(|d| d.as_millis() as u64)
                        .unwrap_or(0);
                    Some((i.path(), mtime))
                })
                .collect();
            candidates.sort_by_key(|(_, m)| *m);
            candidates.reverse();
            if let Some((path, _)) = candidates.first() {
                entry.file_path = Some(path.to_string_lossy().to_string());
            }
        }
    }

    // Rename to proper media name
    if exit_success {
        if let Some(ref path_str) = entry.file_path {
            let old = PathBuf::from(path_str);
            let ext = old
                .extension()
                .map(|e| format!(".{}", e.to_string_lossy()))
                .unwrap_or_else(|| ".mp4".to_string());
            let safe = safe_name(&name);
            if !safe.is_empty() {
                let new_path = Path::new(&download_path).join(format!("{}{}", safe, ext));
                if new_path != old {
                    if fs::rename(&old, &new_path).is_ok() {
                        entry.file_path = Some(new_path.to_string_lossy().to_string());
                    }
                }
            }
        }
    }

    if let Some(ref path_str) = entry.file_path {
        if let Ok(meta) = fs::metadata(path_str) {
            entry.size = format_bytes(meta.len());
        }
    }

    // Download subtitle files alongside the video
    let mut subtitle_paths = Vec::new();
    if exit_success && !entry.subtitles.is_empty() {
        if let Some(ref path_str) = entry.file_path {
            let base = path_str.rsplit_once('.').map(|(b, _)| b).unwrap_or(path_str);
            let mut lang_counter: HashMap<String, u32> = HashMap::new();
            for sub in &entry.subtitles {
                let ext = subtitle_extension(&sub.url, sub.name.as_deref());
                let lang: String = sub
                    .lang
                    .as_deref()
                    .unwrap_or("unknown")
                    .chars()
                    .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
                    .collect();
                let idx = lang_counter.entry(lang.clone()).or_insert(0);
                let suffix = if *idx > 0 { format!(".{}", idx) } else { String::new() };
                *idx += 1;
                let dest = format!("{}.{}{}{}", base, lang, suffix, ext);
                if download_subtitle_file(&sub.url, Path::new(&dest)) {
                    subtitle_paths.push(DownloadSubtitlePath {
                        lang: sub.lang.clone().unwrap_or_else(|| "unknown".into()),
                        path: dest,
                        file_id: sub.file_id.clone(),
                    });
                }
            }
        }
    }
    entry.subtitle_paths = subtitle_paths.clone();

    {
        let mut downloads = state.downloads.lock().unwrap();
        if let Some(existing) = downloads.iter_mut().find(|d| d.id == id) {
            *existing = entry.clone();
        }
    }
    save_downloads(app, state);
    if exit_success {
        cleanup_temp_files(&download_path);
    }

    emit_progress(
        app,
        json!({
            "id": id,
            "name": name,
            "status": status,
            "progress": entry.progress,
            "completedAt": entry.completed_at,
            "filePath": entry.file_path,
            "size": entry.size,
            "completedFragments": entry.completed_fragments,
            "totalFragments": entry.total_fragments,
            "lastMessage": entry.last_message,
            "logPath": entry.log_path,
            "subtitlePaths": subtitle_paths,
        }),
    );
}

pub fn init(app: &AppHandle, state: SharedState) {
    load_downloads(app, &state);
}

pub fn kill_all(state: &DownloadState) {
    let mut active = state.active.lock().unwrap();
    for (id, child) in active.iter_mut() {
        let _ = child.kill();
        let _ = child.wait();
        let mut downloads = state.downloads.lock().unwrap();
        if let Some(entry) = downloads.iter_mut().find(|d| &d.id == id) {
            entry.status = "error".into();
            entry.last_message = "Cancelled on exit".into();
        }
    }
    active.clear();
    let folders: std::collections::HashSet<String> = state
        .downloads
        .lock()
        .unwrap()
        .iter()
        .filter_map(|d| {
            if d.status == "downloading" {
                Some(d.download_path.clone())
            } else {
                None
            }
        })
        .collect();
    for folder in folders {
        cleanup_temp_files(&folder);
    }
}

#[tauri::command]
pub fn check_downloader(folder: String, state: tauri::State<'_, SharedState>) -> DownloaderCheck {
    if folder.trim().is_empty() {
        return DownloaderCheck {
            exists: false,
            token: None,
            reason: Some("no_folder".into()),
        };
    }
    let dir = Path::new(&folder);
    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(err) => {
            return DownloaderCheck {
                exists: false,
                token: None,
                reason: Some(if err.kind() == std::io::ErrorKind::PermissionDenied {
                    "folder_permission"
                } else {
                    "folder_unreadable"
                }
                .into()),
            }
        }
    };
    let names: Vec<(String, PathBuf)> = entries
        .flatten()
        .map(|e| (e.file_name().to_string_lossy().to_string(), e.path()))
        .collect();
    if !names.iter().any(|(n, _)| n == "_internal") {
        return DownloaderCheck {
            exists: false,
            token: None,
            reason: Some("no_internal".into()),
        };
    }
    let binary = names.iter().find(|(name, path)| {
        if name == "_internal" || name.starts_with('.') || !path.is_file() {
            return false;
        }
        #[cfg(windows)]
        {
            name.to_lowercase().ends_with(".exe")
        }
        #[cfg(not(windows))]
        {
            use std::os::unix::fs::PermissionsExt;
            fs::metadata(path)
                .map(|m| m.permissions().mode() & 0o111 != 0)
                .unwrap_or(false)
        }
    });
    let binary = match binary {
        Some((_, path)) => path.clone(),
        None => {
            return DownloaderCheck {
                exists: false,
                token: None,
                reason: Some("no_executable".into()),
            }
        }
    };

    let token = new_id(&state);
    state.trusted.lock().unwrap().insert(token.clone(), binary.to_string_lossy().to_string());
    DownloaderCheck {
        exists: true,
        token: Some(token),
        reason: None,
    }
}

#[tauri::command]
pub fn run_download(
    args: RunDownloadArgs,
    app: AppHandle,
    state: tauri::State<'_, SharedState>,
) -> RunDownloadResult {
    let state: SharedState = state.inner().clone();
    let token = args.token.clone().unwrap_or_default();
    let binary = match state.trusted.lock().unwrap().get(&token).cloned() {
        Some(path) => path,
        None => {
            return RunDownloadResult {
                ok: false,
                id: None,
                error: Some("Invalid or unknown downloader token".into()),
            }
        }
    };

    if args.m3u8_url.trim().is_empty() || args.download_path.trim().is_empty() {
        return RunDownloadResult {
            ok: false,
            id: None,
            error: Some("A stream URL and download folder are required".into()),
        };
    }
    let _ = fs::create_dir_all(&args.download_path);

    let id = new_id(&state);
    let log_path = std::env::temp_dir().join(format!("nightfall_dl_{}.log", id));
    let _ = fs::write(
        &log_path,
        format!(
            "Nightfall Download Log\nName: {}\nURL: {}\nStarted: {}\n{}\n",
            args.name,
            args.m3u8_url,
            chrono_stamp(),
            "-".repeat(60)
        ),
    );

    let entry = DownloadEntry {
        id: id.clone(),
        name: args.name.clone(),
        m3u8_url: args.m3u8_url.clone(),
        download_path: args.download_path.clone(),
        file_path: None,
        status: "downloading".into(),
        progress: 0,
        speed: String::new(),
        size: String::new(),
        total_fragments: 0,
        completed_fragments: 0,
        last_message: "Starting…".into(),
        started_at: now_ms(),
        completed_at: None,
        media_id: args.media_id.clone(),
        media_type: args.media_type.clone(),
        season: args.season,
        episode: args.episode,
        poster_path: args.poster_path.clone(),
        tmdb_id: args.tmdb_id.clone().or_else(|| args.media_id.clone()),
        subtitles: args.subtitles.clone(),
        subtitle_paths: Vec::new(),
        log_path: Some(log_path.to_string_lossy().to_string()),
    };

    {
        let mut downloads = state.downloads.lock().unwrap();
        let same_media = |d: &DownloadEntry| {
            d.id != id
                && d.tmdb_id.is_some()
                && d.tmdb_id == entry.tmdb_id
                && d.media_type == entry.media_type
                && d.season == entry.season
                && d.episode == entry.episode
        };
        downloads.retain(|d| !same_media(d));
        downloads.push(entry.clone());
    }

    let safe_name = safe_name(&args.name);
    let child = Command::new(&binary)
        .args([
            "--cli",
            &args.m3u8_url,
            "-f",
            "mp4 (with Audio)",
            "-r",
            "best",
            "-b",
            "320",
            "-n",
            &safe_name,
            "-d",
            &args.download_path,
        ])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .stdin(Stdio::null())
        .spawn();

    let child = match child {
        Ok(c) => c,
        Err(err) => {
            let msg = format!("Failed to start downloader: {}", err);
            {
                let mut downloads = state.downloads.lock().unwrap();
                if let Some(d) = downloads.iter_mut().find(|d| d.id == id) {
                    d.status = "error".into();
                    d.last_message = msg.clone();
                    d.completed_at = Some(now_ms());
                }
            }
            append_log(&log_path, &msg);
            emit_progress(&app, json!({"id": id, "status": "error", "lastMessage": msg}));
            save_downloads(&app, &state);
            return RunDownloadResult {
                ok: false,
                id: Some(id),
                error: Some(msg),
            };
        }
    };

    state.active.lock().unwrap().insert(id.clone(), child);
    let (stdout, stderr) = {
        let mut active = state.active.lock().unwrap();
        let running = active.get_mut(&id).unwrap();
        (running.stdout.take(), running.stderr.take())
    };
    let app_out = app.clone();
    let state_out = state.clone();
    let id_out = id.clone();
    let log_out = log_path.clone();
    let ffmpeg_total = Arc::new(Mutex::new(0.0_f64));
    let ffmpeg_total_out = ffmpeg_total.clone();

    let stdout_handle = std::thread::spawn(move || {
        if let Some(stdout) = stdout {
            let mut reader = BufReader::new(stdout);
            let mut line = String::new();
            loop {
                line.clear();
                match reader.read_line(&mut line) {
                    Ok(0) | Err(_) => break,
                    Ok(_) => {
                        let trimmed = line.trim_end_matches(['\r', '\n']).to_string();
                        append_log(&log_out, &trimmed);
                        let mut downloads = state_out.downloads.lock().unwrap();
                        if let Some(entry) = downloads.iter_mut().find(|d| d.id == id_out) {
                            let mut total = ffmpeg_total_out.lock().unwrap();
                            if let Some(payload) = handle_line(&trimmed, entry, &mut total) {
                                drop(total);
                                drop(downloads);
                                emit_progress(&app_out, payload);
                            }
                        }
                    }
                }
            }
        }
    });

    let app_err = app.clone();
    let state_err = state.clone();
    let id_err = id.clone();
    let log_err = log_path.clone();
    let ffmpeg_total_err = ffmpeg_total.clone();
    let stderr_handle = std::thread::spawn(move || {
        let mut tail = String::new();
        if let Some(stderr) = stderr {
            let mut reader = BufReader::new(stderr);
            let mut line = String::new();
            loop {
                line.clear();
                match reader.read_line(&mut line) {
                    Ok(0) | Err(_) => break,
                    Ok(_) => {
                        let trimmed = line.trim_end_matches(['\r', '\n']).to_string();
                        append_log(&log_err, &trimmed);
                        tail.push_str(&trimmed);
                        tail.push('\n');
                        if tail.len() > 16000 {
                            tail = tail[tail.len() - 16000..].to_string();
                        }
                        let mut downloads = state_err.downloads.lock().unwrap();
                        if let Some(entry) = downloads.iter_mut().find(|d| d.id == id_err) {
                            let mut total = ffmpeg_total_err.lock().unwrap();
                            if let Some(payload) = handle_line(&trimmed, entry, &mut total) {
                                drop(total);
                                drop(downloads);
                                emit_progress(&app_err, payload);
                            }
                        }
                    }
                }
            }
        }
        tail
    });

    let app_finish = app.clone();
    let state_finish = state.clone();
    let id_finish = id.clone();
    let name_finish = args.name.clone();
    let path_finish = args.download_path.clone();
    let log_finish = log_path.clone();
    std::thread::spawn(move || {
        let _ = stdout_handle.join();
        let stderr_tail = stderr_handle.join().unwrap_or_default();
        let mut running = state_finish.active.lock().unwrap().remove(&id_finish);
        let success = match running.as_mut() {
            Some(child) => child.wait().map(|s| s.success()).unwrap_or(false),
            None => false,
        };
        finish_download(
            &app_finish,
            &state_finish,
            id_finish,
            name_finish,
            path_finish,
            Some(log_finish),
            stderr_tail,
            success,
        );
    });

    RunDownloadResult {
        ok: true,
        id: Some(id),
        error: None,
    }
}

fn chrono_stamp() -> String {
    let secs = now_ms() / 1000;
    format!("epoch {}", secs)
}

#[tauri::command]
pub fn get_downloads(app: AppHandle, state: tauri::State<'_, SharedState>) -> Vec<DownloadEntry> {
    load_downloads(&app, &state);
    state.downloads.lock().unwrap().clone()
}

#[tauri::command]
pub fn delete_download(
    id: String,
    file_path: Option<String>,
    app: AppHandle,
    state: tauri::State<'_, SharedState>,
) -> bool {
    if let Some(proc) = state.active.lock().unwrap().get_mut(&id) {
        let _ = proc.kill();
        let _ = proc.wait();
        state.active.lock().unwrap().remove(&id);
    }
    let entry = state
        .downloads
        .lock()
        .unwrap()
        .iter()
        .find(|d| d.id == id)
        .cloned();
    if let Some(ref path) = file_path.or_else(|| entry.as_ref().and_then(|e| e.file_path.clone())) {
        let _ = fs::remove_file(path);
    }
    if let Some(ref e) = entry {
        for sub in &e.subtitle_paths {
            let _ = fs::remove_file(&sub.path);
        }
        cleanup_temp_files(&e.download_path);
    }
    state.downloads.lock().unwrap().retain(|d| d.id != id);
    save_downloads(&app, &state);
    true
}

#[tauri::command]
pub fn delete_all_downloads(
    app: AppHandle,
    state: tauri::State<'_, SharedState>,
) -> bool {
    let ids: Vec<String> = {
        let mut active = state.active.lock().unwrap();
        let ids = active.keys().cloned().collect();
        for proc in active.values_mut() {
            let _ = proc.kill();
            let _ = proc.wait();
        }
        active.clear();
        ids
    };
    let _ = ids;
    let entries = state.downloads.lock().unwrap().clone();
    for e in entries {
        if let Some(ref path) = e.file_path {
            let _ = fs::remove_file(path);
        }
        for sub in &e.subtitle_paths {
            let _ = fs::remove_file(&sub.path);
        }
    }
    state.downloads.lock().unwrap().clear();
    save_downloads(&app, &state);
    true
}

#[tauri::command]
pub fn cancel_download(id: String, app: AppHandle, state: tauri::State<'_, SharedState>) -> bool {
    // Kill only the running process; keep the entry (as a cancelled error) so
    // the user sees it in their library instead of it silently vanishing.
    let killed = {
        let mut active = state.active.lock().unwrap();
        if let Some(proc) = active.get_mut(&id) {
            let _ = proc.kill();
            let _ = proc.wait();
            active.remove(&id);
            true
        } else {
            false
        }
    };
    if killed {
        let mut downloads = state.downloads.lock().unwrap();
        if let Some(entry) = downloads.iter_mut().find(|d| d.id == id) {
            entry.status = "error".into();
            entry.last_message = "Cancelled".into();
            entry.completed_at = Some(now_ms());
        }
        drop(downloads);
        save_downloads(&app, &state);
        emit_progress(
            &app,
            json!({
                "id": id,
                "status": "error",
                "lastMessage": "Cancelled",
                "completedAt": now_ms(),
            }),
        );
    }
    killed
}

#[tauri::command]
pub fn get_downloads_size(state: tauri::State<'_, SharedState>) -> u64 {
    state
        .downloads
        .lock()
        .unwrap()
        .iter()
        .filter_map(|d| d.file_path.as_ref().and_then(|p| fs::metadata(p).ok()))
        .filter(|m| m.is_file())
        .map(|m| m.len())
        .sum()
}

#[tauri::command]
pub fn show_in_folder(file_path: String) -> bool {
    reveal_path(&file_path, true)
}

#[tauri::command]
pub fn open_path(file_path: String) -> bool {
    reveal_path(&file_path, false)
}

fn reveal_path(path: &str, select: bool) -> bool {
    if !Path::new(path).exists() {
        return false;
    }
    #[cfg(windows)]
    {
        if select {
            Command::new("explorer")
                .arg(format!("/select,\"{}\"", path))
                .spawn()
                .is_ok()
        } else {
            Command::new("cmd")
                .args(["/C", "start", "", path])
                .spawn()
                .is_ok()
        }
    }
    #[cfg(target_os = "macos")]
    {
        if select {
            Command::new("open").args(["-R", path]).spawn().is_ok()
        } else {
            Command::new("open").arg(path).spawn().is_ok()
        }
    }
    #[cfg(target_os = "linux")]
    {
        let _ = select;
        Command::new("xdg-open").arg(path).spawn().is_ok()
    }
}

#[tauri::command]
pub fn file_exists(file_path: String) -> bool {
    Path::new(&file_path).exists()
}

#[tauri::command]
pub fn pick_folder() -> Option<String> {
    #[cfg(windows)]
    {
        let script = r#"
Add-Type -AssemblyName System.Windows.Forms
$folder = New-Object System.Windows.Forms.FolderBrowserDialog
$folder.Description = 'Select a folder'
$folder.ShowNewFolderButton = $true
$result = $folder.ShowDialog()
if ($result -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $folder.SelectedPath }
"#;
        let output = Command::new("powershell")
            .args(["-NoProfile", "-STA", "-Command", script])
            .output()
            .ok()?;
        let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if path.is_empty() { None } else { Some(path) }
    }
    #[cfg(target_os = "macos")]
    {
        let output = Command::new("osascript")
            .args(["-e", "POSIX path of (choose folder with prompt \"Select a folder\")"])
            .output()
            .ok()?;
        if !output.status.success() { return None; }
        let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if path.is_empty() { None } else { Some(path) }
    }
    #[cfg(target_os = "linux")]
    {
        let output = Command::new("zenity")
            .args(["--file-selection", "--directory", "--title", "Select a folder"])
            .output()
            .ok()?;
        if !output.status.success() { return None; }
        let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if path.is_empty() { None } else { Some(path) }
    }
}

#[tauri::command]
pub fn open_external(url: String) -> bool {
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return false;
    }
    #[cfg(windows)]
    {
        Command::new("cmd")
            .args(["/C", "start", "", &url])
            .spawn()
            .is_ok()
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open").arg(&url).spawn().is_ok()
    }
    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open").arg(&url).spawn().is_ok()
    }
}
