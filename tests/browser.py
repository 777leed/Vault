import os
from playwright.sync_api import sync_playwright
import io,wave
def wav(seconds):
 buf=io.BytesIO()
 with wave.open(buf,'wb') as f:
  f.setparams((1,2,8000,0,'NONE','NONE'))
  f.writeframes(bytes(16000*seconds))
 return buf.getvalue()
import base64
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
 ctx=b.new_context(viewport={'width':1366,'height':820})
 t=ctx.new_page();t.set_default_timeout(15000)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('console',lambda m:print(m.text[:160]) if m.type=='error' else None)
 url='http://127.0.0.1:48731/'
 t.goto(url+'manifest.webmanifest')
 t.evaluate("""data=>new Promise((resolve,reject)=>{
 const req=indexedDB.open('groove-vault',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('records',{keyPath:'id'})
 req.onsuccess=()=>{
 const tx=req.result.transaction('records','readwrite')
 const c=document.createElement('canvas');c.width=16;c.height=16;const g=c.getContext('2d');g.fillStyle='#596778';g.fillRect(0,0,16,16)
 tx.objectStore('records').add({id:'old',name:'Night Walk',time:Date.now(),favorite:true,notes:'old note',tags:'studio',cover:c.toDataURL(),file:new File([Uint8Array.from(atob(data),s=>s.charCodeAt(0))],'night_walk.wav',{type:'audio/wav'})})
 tx.oncomplete=()=>{req.result.close();resolve(true)}
 }})""",base64.b64encode(wav(5)).decode())
 t.goto(url)
 t.wait_for_selector('.starred')
 assert t.inner_text('#track')=='Night Walk'
 t.click('#details')
 assert t.input_value('[name=notes]')=='old note'
 t.fill('[name=notes]','updated');t.click('#commit')
 t.wait_for_selector('#back',state='detached')
 t.wait_for_function('navigator.serviceWorker.controller!==null')
 ctx.set_offline(True)
 t.reload()
 t.wait_for_selector('.starred')
 t.click('#details')
 assert t.input_value('[name=notes]')=='updated'
 t.keyboard.press('Escape')
 t.set_input_files('#song',[dict(name=name+'.wav',mimeType='audio/wav',buffer=wav(sec)) for sec,name in [(5,'Renamed'),(6,'Echoes'),(7,'Afterglow'),(8,'Slow Motion'),(9,'Late Summer')]])
 t.wait_for_function("document.querySelector('#search').placeholder==='Search 5 records'")
 t.locator('.front').click()
 t.wait_for_function("document.body.classList.contains('on')")
 t.wait_for_function("document.querySelector('#seek')?.value>0")
 t.click('#switcher');t.mouse.move(20,50);t.wait_for_timeout(900)

 t.set_viewport_size({'width':390,'height':844});t.wait_for_timeout(650)

 t.fill('#search','studio')
 t.wait_for_function("document.querySelectorAll('.item').length===1")
 assert 'Night Walk' in t.inner_text('.item')
 assert t.evaluate("""()=>new Promise(done=>{const r=indexedDB.open('groove-vault');r.onsuccess=()=>{const q=r.result.transaction('records').objectStore('records').get('old');q.onsuccess=()=>done(q.result.notes==='old note')}})""")
 assert not errors,errors
 print('Legacy read, edit isolation, offline import, deduplication, playback, search and favorites passed')
 b.close()
