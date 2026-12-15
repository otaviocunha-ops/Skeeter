"""Copy Homebrew native tools with their transitive dylibs, then relocate and sign."""
import pathlib, subprocess, shutil
root=pathlib.Path(__file__).resolve().parents[1]/'src-tauri/resources/bin'
seen={}
def collect(src):
    src=pathlib.Path(src).resolve()
    if str(src) in seen:return seen[str(src)]
    dest=root/src.name
    seen[str(src)]=dest
    shutil.copy2(src,dest); dest.chmod(0o755)
    deps=subprocess.check_output(['otool','-L',str(src)],text=True).splitlines()[1:]
    for line in deps:
        dep=line.strip().split(' (')[0]
        path=None
        if dep.startswith('/opt/homebrew/'):path=pathlib.Path(dep)
        elif dep.startswith('@rpath/'):
            for base in [src.parent,src.parent.parent/'lib',pathlib.Path('/opt/homebrew/lib')]:
                candidate=base/dep.split('/')[-1]
                if candidate.exists():path=candidate;break
        if path and path.resolve()!=src:
            target=collect(path)
            subprocess.run(['install_name_tool','-change',dep,'@loader_path/'+target.name,str(dest)],check=True,capture_output=True)
    if dest.suffix=='.dylib':subprocess.run(['install_name_tool','-id','@loader_path/'+dest.name,str(dest)],check=True,capture_output=True)
    subprocess.run(['codesign','--force','--sign','-',str(dest)],check=True,capture_output=True)
    return dest
for name in ['ffmpeg','ffprobe','whisper-cli']:collect(shutil.which(name))
print(f'Bundled {len(seen)} native binaries/libraries')
