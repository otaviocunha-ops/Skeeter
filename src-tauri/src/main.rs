#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod model;
mod pipeline;
mod process;
mod resolver;
mod store;
use model::Job;
use store::Store;
use tauri::Manager;
#[tauri::command]
fn list_jobs(s: tauri::State<Store>) -> Vec<Job> {
    s.jobs.lock().unwrap().clone()
}
#[tauri::command]
fn add_sources(s: tauri::State<Store>, sources: Vec<String>) -> Result<Vec<Job>, String> {
    let parsed = sources
        .into_iter()
        .filter(|v| !v.trim().is_empty())
        .map(|v| {
            let source = v.trim().to_string();
            model::platform(&source).map(|p| Job::new(source, p))
        })
        .collect::<Result<Vec<_>, _>>()?;
    let mut jobs = s.jobs.lock().unwrap();
    let mut added = vec![];
    for job in parsed {
        if !jobs
            .iter()
            .any(|j| j.source == job.source && (j.status == "queued" || j.status == "processing"))
        {
            added.push(job.clone());
            jobs.push(job);
        }
    }
    s.save(&jobs)?;
    Ok(added)
}
#[tauri::command]
fn cancel_job(s: tauri::State<Store>, id: String) -> Result<(), String> {
    s.cancelled.lock().unwrap().insert(id.clone());
    s.update(&id, |j| {
        if j.status == "queued" {
            j.status = "cancelled".into();
            j.stage = "Cancelado".into();
        }
    })
}
#[tauri::command]
fn retry_job(s: tauri::State<Store>, id: String) -> Result<(), String> {
    s.cancelled.lock().unwrap().remove(&id);
    s.update(&id, |j| {
        if j.status == "error" || j.status == "cancelled" {
            j.status = "queued".into();
            j.progress = 0.;
            j.error = None;
            j.stage = "Na fila".into();
        }
    })
}
#[tauri::command]
fn delete_jobs(s: tauri::State<Store>, ids: Vec<String>) -> Result<(), String> {
    let mut jobs = s.jobs.lock().unwrap();
    if jobs
        .iter()
        .any(|j| ids.contains(&j.id) && (j.status == "processing" || j.status == "queued"))
    {
        return Err("Cancele a transcrição antes de excluir.".into());
    }
    // Recoverable deletion: keep records in a local trash file.
    let removed: Vec<_> = jobs
        .iter()
        .filter(|j| ids.contains(&j.id))
        .cloned()
        .collect();
    let trash = s.data.join("trash");
    std::fs::create_dir_all(&trash).map_err(|e| e.to_string())?;
    std::fs::write(
        trash.join(format!("{}.json", uuid::Uuid::new_v4())),
        serde_json::to_vec(&removed).unwrap(),
    )
    .map_err(|e| e.to_string())?;
    jobs.retain(|j| !ids.contains(&j.id));
    s.save(&jobs)?;
    for j in removed {
        let path = s.cache.join(j.id);
        if path.exists() {
            let _ = std::fs::remove_dir_all(path);
        }
    }
    Ok(())
}
fn folder_size(path: &std::path::Path) -> u64 {
    std::fs::read_dir(path)
        .map(|e| {
            e.filter_map(Result::ok)
                .map(|e| {
                    let p = e.path();
                    if p.is_dir() {
                        folder_size(&p)
                    } else {
                        e.metadata().map(|m| m.len()).unwrap_or(0)
                    }
                })
                .sum()
        })
        .unwrap_or(0)
}
#[tauri::command]
fn cache_size(s: tauri::State<Store>) -> u64 {
    folder_size(&s.cache)
}
#[tauri::command]
fn clear_cache(s: tauri::State<Store>) -> Result<(), String> {
    let mut jobs = s.jobs.lock().unwrap();
    if jobs
        .iter()
        .any(|j| j.status == "processing" || j.status == "queued")
    {
        return Err("Aguarde a fila terminar ou cancele os itens antes de limpar o cache.".into());
    }
    std::fs::remove_dir_all(&s.cache).map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&s.cache).map_err(|e| e.to_string())?;
    for j in jobs.iter_mut() {
        j.media = None;
        if !j.thumbnail.starts_with("https:") {
            j.thumbnail.clear();
        }
    }
    s.save(&jobs)
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let s = Store::new(
                app.path().app_data_dir()?,
                app.path().app_cache_dir()?,
                app.path().resource_dir()?,
            )
            .map_err(std::io::Error::other)?;
            pipeline::start_worker(s.clone());
            app.manage(s);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_jobs,
            add_sources,
            cancel_job,
            retry_job,
            delete_jobs,
            cache_size,
            clear_cache
        ])
        .build(tauri::generate_context!())
        .expect("Não foi possível iniciar o aplicativo")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                process::stop_all(&app.state::<Store>());
            }
        });
}
