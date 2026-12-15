import subprocess,json,concurrent.futures,pathlib
root=pathlib.Path(__file__).resolve().parents[1];out=root.parent/'source-tests';out.mkdir(exist_ok=True)
urls={'youtube':'https://www.youtube.com/live/xPi5mXg4Ntg?si=d1U3JdvAJ3tSATPv','instagram':'https://www.instagram.com/p/DgbN6TJBiH9/','tiktok':'https://www.tiktok.com/@otaviocunhap/video/7713597846976466228'}
def test(item):
 name,url=item
 try:
  r=subprocess.run([str(root/'src-tauri/resources/bin/yt-dlp'),'--ignore-config','--no-playlist','--socket-timeout','20','--retries','1','--dump-single-json','--skip-download','--',url],capture_output=True,text=True,timeout=110)
  (out/f'{name}.stderr').write_text(r.stderr)
  if r.returncode==0:
   data=json.loads(r.stdout);(out/f'{name}.json').write_text(json.dumps(data));return {'platform':name,'ok':True,'title':data.get('title'),'duration':data.get('duration'),'live':data.get('is_live')}
  return {'platform':name,'ok':False,'error':r.stderr[-1800:]}
 except Exception as e:return {'platform':name,'ok':False,'error':str(e)}
with concurrent.futures.ThreadPoolExecutor() as pool: results=list(pool.map(test,urls.items()))
(out/'summary.json').write_text(json.dumps(results,indent=2,ensure_ascii=False));print(json.dumps(results,indent=2,ensure_ascii=False))
