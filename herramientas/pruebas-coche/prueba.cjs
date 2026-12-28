const {chromium}=require('/opt/npm-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const mov of [0,1]){const p=await b.newPage(mov?{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,acceptDownloads:true}:{viewport:{width:640,height:400},acceptDownloads:true});let e=[];
p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|ReadPixels/.test(m.text()))e.push(m.text())});p.on('pageerror',x=>e.push('ERR '+x.message));
await p.goto('file:///home/claude/p/penaflor-3d/dist/index.html#prueba');await p.waitForFunction('window.__p',null,{timeout:200000});await p.waitForTimeout(1500);if(mov)await p.screenshot({path:'/tmp/m0.png'});
await p.click('#entrar');const ini=await p.evaluate(()=>[__p.pos.x,__p.pos.y]);
if(!mov){await p.keyboard.down('w');await p.waitForTimeout(3000);await p.keyboard.up('w')}
else{const r=await p.locator('#palanca').boundingBox();const cdp=await p.context().newCDPSession(p);const x=r.x+60,y=r.y+60;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-48}]});await p.waitForTimeout(3000);await p.screenshot({path:'/tmp/m1.png'});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
console.log(mov?'movil':'ordenador','anda',ini,await p.evaluate(()=>[__p.pos.x,__p.pos.y]));
await p.evaluate(()=>{__p.ver(6.27,-6.7,-1.13);});
if(mov)await p.click('#senalar',{force:true});else await p.keyboard.press('n');console.log('titulo',await p.textContent('#donde'),await p.locator('#nota').isVisible());
await p.fill('#texto','prueba');const ds=[];p.on('download',d=>ds.push(d.suggestedFilename()));if(mov)await p.screenshot({path:'/tmp/m2.png'});await p.click('#nota button[type=submit]');await p.waitForTimeout(1500);console.log('correo',await p.evaluate(()=>decodeURIComponent(document.querySelector('#abrecorreo').href).slice(0,90).replace(/\s+/g,' ')),'descargas',ds.length);await p.click('#hecho');
if(!mov)console.log('choques',await p.evaluate(()=>{let s=1,r=()=>(s=s*16807%2147483647)/2147483647,f=0,t=0,mx=[99,99,-99,-99];__p.pos.set(-3,9);for(let i=0;i<40000;i++){const a=r()*6.28;for(let k=0;k<8;k++){const q=__p.mover(Math.cos(a)*2,Math.sin(a)*2);t++;if(!__p.dentro(...q))f++;mx=[Math.min(mx[0],q[0]),Math.min(mx[1],q[1]),Math.max(mx[2],q[0]),Math.max(mx[3],q[1])]}}return {pasos:t,fuera:f,zona:mx.map(Math.round),caso:'ok'}}));
console.log('consola',e.length?e:'sin errores');await p.close()}
await b.close()})().catch(e=>{console.log(e);process.exit(1)})
