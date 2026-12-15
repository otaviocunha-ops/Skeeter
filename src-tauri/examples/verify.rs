#[path = "../src/model.rs"]
mod model;
#[path = "../src/pipeline.rs"]
mod pipeline;
#[path = "../src/process.rs"]
mod process;
#[path = "../src/resolver.rs"]
mod resolver;
#[path = "../src/store.rs"]
mod store;
fn main() {
    let root = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let test_root = root
        .parent()
        .unwrap()
        .parent()
        .unwrap()
        .join("verification");
    let s = store::Store::new(test_root.join("data"), test_root.join("cache"), root).unwrap();
    let sources = std::env::args().skip(1).collect::<Vec<_>>();
    for source in sources {
        let job = model::Job::new(source.clone(), model::platform(&source).unwrap());
        s.jobs.lock().unwrap().push(job.clone());
        eprintln!("START {} {}", job.id, source);
        match pipeline::transcribe(&s, &job) {
            Ok(()) => {
                let jobs = s.jobs.lock().unwrap();
                let j = jobs.iter().find(|j| j.id == job.id).unwrap();
                println!(
                    "PASS {} | {:.0}s | {} segments | {}",
                    j.platform,
                    j.duration,
                    j.segments.len(),
                    j.title
                )
            }
            Err(e) => {
                eprintln!("FAIL {}: {}", job.platform, e);
                let _ = s.update(&job.id, |j| {
                    j.status = "error".into();
                    j.error = Some(e)
                });
            }
        }
    }
}
