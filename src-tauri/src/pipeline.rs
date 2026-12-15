use crate::{
    model::{Job, Segment},
    process::{args, run},
    store::Store,
};
use serde_json::Value;
use std::{path::PathBuf, time::Duration};
fn set(s: &Store, id: &str, stage: &str, p: f64) -> Result<(), String> {
    s.update(id, |j| {
        j.stage = stage.into();
        j.progress = p;
    })
}
fn string(v: &Value, key: &str) -> String {
    v[key].as_str().unwrap_or("").to_string()
}
pub fn transcribe(s: &Store, job: &Job) -> Result<(), String> {
    let dir = s.cache.join(&job.id);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let media: PathBuf;
    if job.platform == "local" {
        set(s, &job.id, "Importando vídeo", 2.)?;
        let ext = std::path::Path::new(&job.source)
            .extension()
            .unwrap_or_default()
            .to_string_lossy();
        media = dir.join(format!("original.{ext}"));
        if !media.exists() {
            std::fs::copy(&job.source, &media).map_err(|e| format!("Arquivo indisponível: {e}"))?;
        }
    } else {
        set(s, &job.id, "Localizando vídeo", 2.)?;
        let resolved = crate::resolver::resolve(s, job)?;
        let referer = resolved.referer.as_deref().unwrap_or(&job.source);
        let meta = run(
            s,
            &job.id,
            "yt-dlp",
            &args(&[
                "--ignore-config",
                "--js-runtimes",
                &format!("node:{}", s.bin("node").display()),
                "--no-playlist",
                "--playlist-items",
                "1",
                "--referer",
                referer,
                "--socket-timeout",
                "30",
                "--retries",
                "2",
                "--dump-single-json",
                "--skip-download",
                "--",
                &resolved.url,
            ]),
            Some(Duration::from_secs(120)),
            |_| {},
        )?;
        let metadata: Value =
            serde_json::from_str(&meta).map_err(|e| format!("Metadados inválidos: {e}"))?;
        let value = metadata["entries"]
            .as_array()
            .and_then(|entries| entries.first())
            .unwrap_or(&metadata);
        if value["has_drm"].as_bool() == Some(true) {
            return Err("Este vídeo está protegido por DRM.".into());
        }
        if value["is_live"].as_bool() == Some(true) {
            return Err(
                "Esta transmissão ainda está ao vivo. Adicione o link depois que terminar.".into(),
            );
        }
        s.update(&job.id, |j| {
            j.title = resolved
                .title
                .clone()
                .unwrap_or_else(|| string(&value, "title"));
            j.description = string(&value, "description");
            if j.title.starts_with("Video by ") || j.title.is_empty() {
                if let Some(caption) = j.description.lines().find(|l| !l.trim().is_empty()) {
                    j.title = caption.chars().take(140).collect();
                }
            }
            j.thumbnail = string(&value, "thumbnail");
            j.duration = value["duration"].as_f64().unwrap_or(0.);
        })?;
        set(s, &job.id, "Baixando vídeo", 5.)?;
        let output = dir.join("source.%(ext)s").to_string_lossy().to_string();
        let path = run(
            s,
            &job.id,
            "yt-dlp",
            &args(&[
                "--ignore-config",
                "--js-runtimes",
                &format!("node:{}", s.bin("node").display()),
                "--no-playlist",
                "--playlist-items",
                "1",
                "--referer",
                referer,
                "--socket-timeout",
                "30",
                "--retries",
                "3",
                "--newline",
                "--progress",
                "--progress-template",
                "download:SKEETER:%(progress._percent_str)s",
                "--print",
                "after_move:filepath",
                "--no-simulate",
                "--ffmpeg-location",
                &s.bin("").to_string_lossy(),
                "-f",
                "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b",
                "--merge-output-format",
                "mp4",
                "-o",
                &output,
                "--",
                &resolved.url,
            ]),
            None,
            |line| {
                if let Some(p) = line
                    .strip_prefix("SKEETER:")
                    .and_then(|v| v.trim().trim_end_matches('%').parse::<f64>().ok())
                {
                    let _ = set(s, &job.id, "Baixando vídeo", 5. + p * 0.25);
                }
            },
        )?;
        media = path
            .lines()
            .rev()
            .find(|l| std::path::Path::new(l).is_file())
            .map(PathBuf::from)
            .ok_or("O download terminou sem um arquivo de vídeo.")?;
    }
    let probe = run(
        s,
        &job.id,
        "ffprobe",
        &args(&[
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            &media.to_string_lossy(),
        ]),
        Some(Duration::from_secs(60)),
        |_| {},
    )?;
    let duration: f64 = probe
        .trim()
        .parse()
        .map_err(|_| "Não foi possível determinar a duração do vídeo.")?;
    if !duration.is_finite() || duration <= 0. {
        return Err("Vídeo sem duração válida.".into());
    }
    s.update(&job.id, |j| {
        j.duration = duration;
        j.media = Some(media.to_string_lossy().into());
        j.segments.clear();
    })?;
    let thumb = dir.join("cover.jpg");
    let _ = run(
        s,
        &job.id,
        "ffmpeg",
        &args(&[
            "-y",
            "-v",
            "error",
            "-ss",
            "0",
            "-i",
            &media.to_string_lossy(),
            "-frames:v",
            "1",
            "-vf",
            "scale=640:-1",
            &thumb.to_string_lossy(),
        ]),
        Some(Duration::from_secs(60)),
        |_| {},
    );
    if thumb.exists() {
        s.update(&job.id, |j| j.thumbnail = thumb.to_string_lossy().into())?;
    }
    // Ten-minute windows bound memory independently of input duration.
    let chunks = (duration / 600.).ceil() as usize;
    for index in 0..chunks {
        if s.is_cancelled(&job.id) {
            return Err("Cancelado".into());
        }
        let offset = index as f64 * 600.;
        let span = (duration - offset).min(600.);
        set(
            s,
            &job.id,
            &format!("Preparando áudio · trecho {}/{}", index + 1, chunks),
            30. + offset / duration * 68.,
        )?;
        let wav = dir.join("chunk.wav");
        let result = dir.join("result");
        run(
            s,
            &job.id,
            "ffmpeg",
            &args(&[
                "-y",
                "-v",
                "error",
                "-ss",
                &offset.to_string(),
                "-i",
                &media.to_string_lossy(),
                "-t",
                &span.to_string(),
                "-vn",
                "-ar",
                "16000",
                "-ac",
                "1",
                "-c:a",
                "pcm_s16le",
                &wav.to_string_lossy(),
            ]),
            None,
            |_| {},
        )?;
        let stage = format!("Transcrevendo · trecho {}/{}", index + 1, chunks);
        set(s, &job.id, &stage, 30. + offset / duration * 68.)?;
        run(
            s,
            &job.id,
            "whisper-cli",
            &args(&[
                "-m",
                &s.resources
                    .join("resources/models/ggml-small.bin")
                    .to_string_lossy(),
                "-f",
                &wav.to_string_lossy(),
                "-l",
                "auto",
                "-oj",
                "-of",
                &result.to_string_lossy(),
                "-pp",
                "-t",
                "6",
                "-sns",
            ]),
            None,
            |line| {
                if line.contains("progress =") {
                    if let Some(p) = line
                        .split('=')
                        .next_back()
                        .and_then(|p| p.trim().trim_end_matches('%').trim().parse::<f64>().ok())
                    {
                        let _ = set(
                            s,
                            &job.id,
                            &stage,
                            30. + (offset + span * p / 100.) / duration * 68.,
                        );
                    }
                }
            },
        )?;
        let value: Value = serde_json::from_slice(
            &std::fs::read(result.with_extension("json")).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())?;
        let segments = value["transcription"]
            .as_array()
            .ok_or("O motor não retornou uma transcrição válida.")?
            .iter()
            .map(|v| Segment {
                start: offset + v["offsets"]["from"].as_f64().unwrap_or(0.) / 1000.,
                end: offset + v["offsets"]["to"].as_f64().unwrap_or(0.) / 1000.,
                text: string(v, "text").trim().into(),
            })
            .collect::<Vec<_>>();
        s.update(&job.id, |j| j.segments.extend(segments))?;
        let _ = std::fs::remove_file(wav);
        let _ = std::fs::remove_file(result.with_extension("json"));
    }
    s.update(&job.id, |j| {
        j.status = "done".into();
        j.stage = "Concluído".into();
        j.progress = 100.;
        j.error = None;
    })
}
pub fn start_worker(s: Store) {
    std::thread::spawn(move || loop {
        let next = {
            let mut jobs = s.jobs.lock().unwrap();
            let job = jobs.iter_mut().find(|j| j.status == "queued");
            let next = job.map(|j| {
                j.status = "processing".into();
                j.clone()
            });
            if next.is_some() {
                let _ = s.save(&jobs);
            }
            next
        };
        if let Some(job) = next {
            if let Err(error) = transcribe(&s, &job) {
                let cancelled = s.is_cancelled(&job.id);
                let _ = s.update(&job.id, |j| {
                    j.status = if cancelled { "cancelled" } else { "error" }.into();
                    j.stage = if cancelled {
                        "Cancelado"
                    } else {
                        "Precisa de atenção"
                    }
                    .into();
                    j.error = Some(error);
                });
            }
        } else {
            std::thread::sleep(Duration::from_millis(500));
        }
    });
}
