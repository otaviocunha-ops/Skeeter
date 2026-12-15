"""Reconstitui os recursos nativos do pacote de código no macOS Apple Silicon."""
import pathlib,shutil,subprocess,urllib.request
root=pathlib.Path(__file__).resolve().parents[1];resources=root/'src-tauri/resources';bins=resources/'bin';models=resources/'models';bins.mkdir(parents=True,exist_ok=True);models.mkdir(parents=True,exist_ok=True)
for binary in ['ffmpeg','ffprobe','whisper-cli','node']:
 if not shutil.which(binary):raise SystemExit(f'Instale {binary} antes: brew install ffmpeg whisper-cpp node')
subprocess.run(['python3',str(root/'scripts/bundle-native.py')],check=True)
shutil.copy2(shutil.which('node'),bins/'node')
for url,target in [('https://github.com/yt-dlp/yt-dlp/releases/download/2026.11.23/yt-dlp_macos',bins/'yt-dlp'),('https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin',models/'ggml-small.bin')]:
 print(f'Download: {target.name}');urllib.request.urlretrieve(url,target)
(bins/'yt-dlp').chmod(0o755)
print('Recursos prontos. Execute npm run tauri -- dev')
