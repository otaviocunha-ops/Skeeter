use crate::{
    model::Job,
    process::{args, run},
    store::Store,
};
use serde::Deserialize;
use std::time::Duration;
#[derive(Deserialize)]
pub struct ResolvedMedia {
    pub url: String,
    pub referer: Option<String>,
    pub title: Option<String>,
}
pub fn resolve(s: &Store, job: &Job) -> Result<ResolvedMedia, String> {
    if job.platform != "web" {
        return Ok(ResolvedMedia {
            url: job.source.clone(),
            referer: None,
            title: None,
        });
    }
    let output = run(
        s,
        &job.id,
        "node",
        &args(&[
            &s.resources
                .join("resources/resolve-media.mjs")
                .to_string_lossy(),
            &job.source,
        ]),
        Some(Duration::from_secs(90)),
        |_| {},
    )?;
    serde_json::from_str(&output).map_err(|e| format!("Não foi possível identificar o vídeo: {e}"))
}
