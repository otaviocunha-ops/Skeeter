use crate::model::Job;
use std::{
    collections::HashSet,
    path::PathBuf,
    sync::{Arc, Mutex},
};
#[derive(Clone)]
pub struct Store {
    pub jobs: Arc<Mutex<Vec<Job>>>,
    pub processes: Arc<Mutex<HashSet<u32>>>,
    pub cancelled: Arc<Mutex<HashSet<String>>>,
    pub data: PathBuf,
    pub cache: PathBuf,
    pub resources: PathBuf,
}
impl Store {
    pub fn new(data: PathBuf, cache: PathBuf, resources: PathBuf) -> Result<Self, String> {
        std::fs::create_dir_all(&data).map_err(|e| e.to_string())?;
        std::fs::create_dir_all(&cache).map_err(|e| e.to_string())?;
        let file = data.join("library.json");
        let mut jobs: Vec<Job> = if file.exists() {
            serde_json::from_slice(&std::fs::read(&file).map_err(|e| e.to_string())?)
                .map_err(|e| format!("Não foi possível ler a biblioteca: {e}"))?
        } else {
            vec![]
        };
        for job in &mut jobs {
            if job.status == "processing" {
                job.status = "queued".into();
                job.stage = "Retomando…".into();
            }
        }
        Ok(Self {
            jobs: Arc::new(Mutex::new(jobs)),
            processes: Arc::new(Mutex::new(HashSet::new())),
            cancelled: Arc::new(Mutex::new(HashSet::new())),
            data,
            cache,
            resources,
        })
    }
    pub fn save(&self, jobs: &[Job]) -> Result<(), String> {
        let tmp = self.data.join("library.tmp");
        std::fs::write(
            &tmp,
            serde_json::to_vec_pretty(jobs).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())?;
        std::fs::rename(tmp, self.data.join("library.json")).map_err(|e| e.to_string())
    }
    pub fn update(&self, id: &str, f: impl FnOnce(&mut Job)) -> Result<(), String> {
        let mut jobs = self.jobs.lock().map_err(|e| e.to_string())?;
        if let Some(job) = jobs.iter_mut().find(|j| j.id == id) {
            f(job);
        }
        self.save(&jobs)
    }
    pub fn is_cancelled(&self, id: &str) -> bool {
        self.cancelled.lock().unwrap().contains(id)
    }
    pub fn bin(&self, name: &str) -> PathBuf {
        self.resources.join("resources/bin").join(name)
    }
}
