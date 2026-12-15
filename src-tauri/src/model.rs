use serde::{Deserialize, Serialize};
#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct Segment {
    pub start: f64,
    pub end: f64,
    pub text: String,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct Job {
    pub id: String,
    pub source: String,
    pub platform: String,
    pub title: String,
    pub description: String,
    pub thumbnail: String,
    pub duration: f64,
    pub status: String,
    pub stage: String,
    pub progress: f64,
    pub error: Option<String>,
    pub media: Option<String>,
    pub segments: Vec<Segment>,
    pub created: u64,
}
impl Job {
    pub fn new(source: String, platform: String) -> Self {
        let title = if platform == "local" {
            std::path::Path::new(&source)
                .file_stem()
                .unwrap_or_default()
                .to_string_lossy()
                .to_string()
        } else {
            "Identificando vídeo…".into()
        };
        Self {
            id: uuid::Uuid::new_v4().to_string(),
            source,
            platform,
            title,
            description: String::new(),
            thumbnail: String::new(),
            duration: 0.,
            status: "queued".into(),
            stage: "Na fila".into(),
            progress: 0.,
            error: None,
            media: None,
            segments: vec![],
            created: std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs(),
        }
    }
}
pub fn platform(source: &str) -> Result<String, String> {
    if std::path::Path::new(source).is_file() {
        return Ok("local".into());
    }
    let url = url::Url::parse(source)
        .map_err(|_| "Insira um link válido ou selecione um arquivo local.")?;
    if !["https", "http"].contains(&url.scheme())
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err("Use um link HTTP ou HTTPS sem credenciais.".into());
    }
    let host = url.host_str().unwrap_or("");
    for (domain, name) in [
        ("youtube.com", "youtube"),
        ("youtu.be", "youtube"),
        ("instagram.com", "instagram"),
        ("tiktok.com", "tiktok"),
    ] {
        if host == domain || host.ends_with(&format!(".{domain}")) {
            return Ok(name.into());
        }
    }
    Ok(if url.path().to_lowercase().ends_with(".m3u8")
        || url.path().to_lowercase().ends_with(".mp4")
    {
        "stream"
    } else {
        "web"
    }
    .into())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_hosts() {
        assert_eq!(platform("https://youtu.be/abc").unwrap(), "youtube");
        assert_eq!(
            platform("https://www.instagram.com/p/abc").unwrap(),
            "instagram"
        );
        assert_eq!(
            platform("https://youtube.com.evil.org/watch").unwrap(),
            "web"
        );
        assert_eq!(
            platform("https://cdn.example.com/main.m3u8?token=a").unwrap(),
            "stream"
        );
        assert!(platform("https://user:password@example.com").is_err());
        assert!(platform("file:///etc/passwd").is_err());
    }
}
