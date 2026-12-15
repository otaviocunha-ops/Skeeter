use crate::store::Store;
use std::os::unix::process::CommandExt;
struct ProcessGuard {
    store: Store,
    pid: u32,
}
impl Drop for ProcessGuard {
    fn drop(&mut self) {
        self.store.processes.lock().unwrap().remove(&self.pid);
        unsafe {
            libc::kill(-(self.pid as i32), libc::SIGTERM);
        }
    }
}
pub fn stop_all(store: &Store) {
    for pid in store.processes.lock().unwrap().iter() {
        unsafe {
            libc::kill(-(*pid as i32), libc::SIGTERM);
        }
    }
}
use std::{
    io::{BufRead, BufReader},
    process::{Command, Stdio},
    sync::mpsc,
    thread,
    time::{Duration, Instant},
};
/// Drain both pipes concurrently to avoid deadlocks on long media jobs. Poll cancellation.
pub fn run(
    store: &Store,
    id: &str,
    name: &str,
    args: &[String],
    timeout: Option<Duration>,
    mut on_line: impl FnMut(&str),
) -> Result<String, String> {
    let mut child = Command::new(store.bin(name))
        .args(args)
        .process_group(0)
        .stdin(Stdio::null())
        .env("PATH", format!("{}:/usr/bin:/bin", store.bin("").display()))
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Não foi possível iniciar {name}: {e}"))?;
    let _guard = ProcessGuard {
        store: store.clone(),
        pid: child.id(),
    };
    store.processes.lock().unwrap().insert(child.id());
    let (tx, rx) = mpsc::channel();
    let out = child.stdout.take().unwrap();
    let err = child.stderr.take().unwrap();
    let tx2 = tx.clone();
    thread::spawn(move || {
        for l in BufReader::new(out).lines().map_while(Result::ok) {
            let _ = tx.send((true, l));
        }
    });
    thread::spawn(move || {
        for l in BufReader::new(err).lines().map_while(Result::ok) {
            let _ = tx2.send((false, l));
        }
    });
    let start = Instant::now();
    let mut stdout = String::new();
    let mut errors = Vec::new();
    loop {
        if store.is_cancelled(id) || timeout.is_some_and(|t| start.elapsed() > t) {
            let _ = child.kill();
            let _ = child.wait();
            return Err(if store.is_cancelled(id) {
                "Cancelado".into()
            } else {
                "A plataforma demorou demais para responder. Tente novamente.".into()
            });
        }
        for (is_out, line) in rx.try_iter() {
            on_line(&line);
            if is_out {
                stdout.push_str(&line);
                stdout.push('\n');
            } else {
                errors.push(line);
                if errors.len() > 30 {
                    errors.remove(0);
                }
            }
        }
        if let Some(status) = child.try_wait().map_err(|e| e.to_string())? {
            for (is_out, line) in rx.iter() {
                on_line(&line);
                if is_out {
                    stdout.push_str(&line);
                    stdout.push('\n');
                } else {
                    errors.push(line);
                }
            }
            return if status.success() {
                Ok(stdout)
            } else {
                Err(errors
                    .into_iter()
                    .rev()
                    .take(8)
                    .collect::<Vec<_>>()
                    .into_iter()
                    .rev()
                    .collect::<Vec<_>>()
                    .join("\n"))
            };
        }
        thread::sleep(Duration::from_millis(100));
    }
}
pub fn args(items: &[&str]) -> Vec<String> {
    items.iter().map(|s| s.to_string()).collect()
}
