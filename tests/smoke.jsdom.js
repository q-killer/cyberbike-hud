// Headless smoke test: loads cyberbike.html in jsdom with fake GPS, sensors,
// audio, WebRTC, camera and network, simulates a ride, and checks the results.
// Run: npm install && npm test
const {JSDOM, VirtualConsole} = require('jsdom');
const path=require('path');
const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','cyberbike.html'),'utf8');
const errors=[]; let phase='load';
const vc=new VirtualConsole();
vc.on('jsdomError',e=>errors.push(`[${phase}] jsdomError: ${(e.detail&&e.detail.stack||e.message||e).toString().split('\n').slice(0,2).join(' | ')}`));
vc.on('error',(...a)=>errors.push(`[${phase}] console.error: ${a.map(String).join(' ').slice(0,200)}`));
let watchCb=null;
const ctxProxy=()=>new Proxy({canvas:{width:320,height:320}},{get(t,k){ if(k in t) return t[k]; if(k==='measureText') return ()=>({width:10}); if(['createLinearGradient','createRadialGradient','createPattern'].includes(k)) return ()=>({addColorStop(){}}); if(k==='getImageData') return (x,y,w,h)=>({data:new Uint8ClampedArray(Math.max(4,(w|0)*(h|0)*4)),width:w,height:h}); if(k==='createImageData') return (w,h)=>({data:new Uint8ClampedArray(w*h*4)}); if(k==='getTransform') return ()=>({a:1,d:1}); if(k==='isPointInPath') return ()=>false; return typeof k==='string'&&/^[a-z]/.test(k)&&!['fillStyle','strokeStyle','font','lineWidth','globalAlpha','shadowBlur','shadowColor','textAlign','textBaseline','lineCap','lineJoin','globalCompositeOperation','filter','imageSmoothingEnabled','lineDashOffset','miterLimit','shadowOffsetX','shadowOffsetY','direction','letterSpacing'].includes(k)? ()=>{} : undefined; }, set(t,k,v){t[k]=v;return true;}});
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/cyberbike.html',
 beforeParse(w){
  w.HTMLCanvasElement.prototype.getContext=function(){return ctxProxy();};
  w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:,';
  w.HTMLCanvasElement.prototype.captureStream=()=>({getTracks:()=>[],getVideoTracks:()=>[],addTrack(){}});
  w.HTMLMediaElement.prototype.play=function(){return Promise.resolve();};
  w.HTMLMediaElement.prototype.pause=function(){};
  w.HTMLMediaElement.prototype.load=function(){};
  Object.defineProperty(w.navigator,'geolocation',{value:{watchPosition(cb){watchCb=cb;return 1;},getCurrentPosition(cb){cb(pos(41.6,-87.5,180,6.7,90));},clearWatch(){}}});
  w.navigator.vibrate=()=>true;
  Object.defineProperty(w.navigator,'wakeLock',{value:{request:async()=>({release:async()=>{},addEventListener(){}})}});
  Object.defineProperty(w.navigator,'mediaDevices',{value:{getUserMedia:async()=>({getTracks:()=>[{stop(){},kind:'audio',enabled:true}],getAudioTracks:()=>[{stop(){},enabled:true}],getVideoTracks:()=>[]}),enumerateDevices:async()=>[]}});
  w.navigator.share=async()=>{}; 
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async()=>{},readText:async()=>''}});
  w.speechSynthesis={speak(){},cancel(){},getVoices:()=>[],speaking:false,pending:false};
  w.SpeechSynthesisUtterance=function(t){this.text=t;};
  const node=()=>new Proxy({},{get(t,k){ if(k in t) return t[k]; if(k==='frequency'||k==='gain'||k==='Q'||k==='detune'||k==='pan'||k==='delayTime') return {value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}}; if(k==='frequencyBinCount'||k==='fftSize') return 1024; if(k==='buffer'||k==='stream'||k==='onaudioprocess'||k==='onended'||k==='type') return t[k]; return ()=>{}; }, set(t,k,v){t[k]=v;return true;}});
  w.AudioContext=w.webkitAudioContext=function(){return new Proxy({currentTime:0,sampleRate:44100,state:'running',destination:node()},{get(t,k){ if(k in t) return t[k]; if(k==='resume'||k==='close'||k==='suspend') return async()=>{}; if(k==='createBuffer') return (c,l)=>({getChannelData:()=>new Float32Array(l)}); if(k.startsWith&&k.startsWith('create')) return ()=>node(); if(k==='decodeAudioData') return async()=>({}); return undefined;}});};
  w.RTCPeerConnection=function(){return new Proxy({},{get(t,k){ if(k in t) return t[k]; if(['createOffer','createAnswer'].includes(k)) return async()=>({type:'offer',sdp:'v=0'}); if(['setLocalDescription','setRemoteDescription','addIceCandidate'].includes(k)) return async()=>{}; if(k==='createDataChannel') return ()=>({send(){},close(){},readyState:'open'}); if(k==='getSenders'||k==='getReceivers') return ()=>[]; if(k==='localDescription') return {type:'offer',sdp:'v=0'}; return ()=>{}; },set(t,k,v){t[k]=v;return true;}});};
  w.MediaRecorder=function(){this.state='inactive';this.start=()=>{this.state='recording'};this.stop=()=>{this.state='inactive'; this.onstop&&this.onstop();};};
  w.MediaRecorder.isTypeSupported=()=>true;
  w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));
  w.DeviceMotionEvent=function(){}; w.DeviceOrientationEvent=function(){};
  w.URL.createObjectURL=()=> 'blob:x'; w.URL.revokeObjectURL=()=>{};
  w.HTMLElement.prototype.requestFullscreen=async function(){}; w.document.exitFullscreen=async()=>{};
  w.fetch=async(url)=>{ const u=String(url); let body={};
    if(u.includes('open-meteo')) body={current:{temperature_2m:60,relative_humidity_2m:50,apparent_temperature:58,weather_code:2,wind_speed_10m:10,wind_direction_10m:270,is_day:1,precipitation:0},hourly:{time:[],precipitation_probability:[]}};
    else if(u.includes('overpass')) body={elements:[{type:'node',id:1,lat:41.605,lon:-87.5,tags:{name:'Test Field',aeroway:'aerodrome',man_made:'tower',height:'100'}}]};
    else if(u.includes('rainviewer')) body={radar:{past:[{time:1,path:'/x'}]},host:'https://tilecache.rainviewer.com'};
    else if(u.includes('airplanes.live')||u.includes('adsb')) body={ac:[]};
    return {ok:true,status:200,json:async()=>body,text:async()=>JSON.stringify(body),blob:async()=>({})};};
 }});
function pos(lat,lon,alt,spd,hdg,ts){return {coords:{latitude:lat,longitude:lon,altitude:alt,speed:spd,heading:hdg,accuracy:5,altitudeAccuracy:5},timestamp:ts||Date.now()};}
const w=dom.window;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{ try {
  await sleep(1500);
  phase='gps';
  if(!watchCb){ errors.push('no geolocation watch registered at load'); }
  let t=Date.now();
  const ride=async(n,dLat,altStep,spd)=>{ for(let i=0;i<n;i++){ t+=1000; try{watchCb&&watchCb(pos(41.6+i*dLat,-87.5,180+i*altStep,spd,0,t));}catch(e){errors.push('[gps] '+e.message);} await sleep(30);} };
  await ride(25,0.00007,0,6.7); // ~15mph
  const S=w.eval('STATE');
  const report={active:S.active,dist:+S.dist.toFixed(3),spd:S.spdMph,crumbs:(S.crumbs||[]).length,watts:w.document.getElementById('watts-now')?.innerText};
  w.eval("Graphics.__o=Graphics.renderHUD; Graphics.renderHUD=function(){window.__n=(window.__n||0)+1; return Graphics.__o.apply(this,arguments)}");
  let f0=w.eval('window.__n||0'); for(let i=0;i<3;i++){ w.dispatchEvent(new w.Event('resize')); await sleep(300);} f0=w.eval('window.__n'); await sleep(1000); report.framesPerSec=w.eval('window.__n')-f0;
  phase='motion';
  for(let i=0;i<10;i++){ const ev=new w.Event('devicemotion'); ev.accelerationIncludingGravity={x:1,y:9.5,z:2}; ev.acceleration={x:0.1,y:0.1,z:0.1}; ev.rotationRate={alpha:0,beta:0,gamma:0}; ev.interval=16; w.dispatchEvent(ev); const eo=new w.Event('deviceorientation'); eo.alpha=10;eo.beta=50;eo.gamma=5; w.dispatchEvent(eo); }
  await sleep(300);
  // craft modes
  const modes=[];
  for(let m=0;m<5;m++){ phase='craft'+m; try{w.eval('Avionics.toggleCraft()');}catch(e){errors.push(`[${phase}] ${e.message}`);} await ride(3,0.00007,m===3?-150:0,6.7); await sleep(300); modes.push(w.eval('STATE.craftMode')+':'+w.document.body.className); }
  // skydive phase test
  phase='skydive'; w.eval('STATE.craftMode=3; API.applyTheme && API.applyTheme()');
  await ride(12,0.00001,-150,50); await sleep(400);
  report.skyPhase=w.eval('STATE.skyPhase'); report.vsi=Math.round(w.eval('STATE._vsiFpm||0'));
  report.timeLbl=w.document.getElementById('time-lbl')?.innerText;
  w.eval('STATE.craftMode=2; STATE.altBuffer=[]; STATE._altBuf=[]; STATE.wattsHistory=[]; STATE.totalJoules=0; API.applyTheme && API.applyTheme()'); await ride(8,0.00007,0,6.7); await sleep(2500); report.hist=w.eval('JSON.stringify(STATE.wattsHistory.slice(-12))'); report.kj=w.document.getElementById('kj-display')?.innerText; report.bikeWatts=w.document.getElementById('watts-now')?.innerText; report.vo2=w.document.getElementById('vo2-display')?.innerText;
  report.bikeTimeLbl=w.document.getElementById('time-lbl')?.innerText;
  // crash detection: pothole at speed must NOT alarm; spike then stop must
  phase='crash';
  w.eval("STATE.craftMode=2; STATE.active=true; STATE.spdMph=15; STATE.lastG=1; STATE.gX=0;STATE.gY=6;STATE.gZ=0; SportEngine.tick(1000); STATE.gY=1; SportEngine.tick(1100); STATE.spdMph=15; SportEngine.tick(4500)");
  report.potholeAlarm=w.eval('STATE._crashTs')>0;
  w.eval("STATE.spdMph=15; STATE.lastG=1; STATE.gY=6; SportEngine.tick(10000); STATE.gY=1; STATE.spdMph=0; SportEngine.tick(13500)");
  report.crashAlarm=w.eval('STATE._crashTs')>0; w.eval('SportEngine._cancelCrash()'); report.crashCancelled=w.eval('STATE._crashTs')===0;
  // squad SOS receive
  w.eval("Mesh.dc={send(){},readyState:'open'}; Mesh._setupDataChannel(); Mesh.dc.onmessage({data:JSON.stringify({type:'sos',lat:41.61,lon:-87.5})})");
  await sleep(100); report.sosToast=(w.document.getElementById('hazard-toast')||{}).innerText||w.eval("[...document.querySelectorAll('*')].map(e=>e.textContent).find(t=>t&&t.includes('SQUAD SOS')&&t.length<80)||''");
  // click every element with an inline handler
  const els=[...w.document.querySelectorAll('[onclick],[ondblclick]')];
  const clickResults=[];
  for(const el of els){
    const label=(el.id||el.getAttribute('onclick')||el.getAttribute('ondblclick')).slice(0,70);
    const before=errors.length; phase='click '+label;
    try{ if(el.getAttribute('onclick')) el.dispatchEvent(new w.MouseEvent('click',{bubbles:true})); if(el.getAttribute('ondblclick')) el.dispatchEvent(new w.MouseEvent('dblclick',{bubbles:true})); }catch(e){errors.push(`[${phase}] ${e.message}`);}
    await sleep(120);
    // close any open modals
    w.document.querySelectorAll('.modal').forEach(m=>m.style.display='none');
    if(errors.length>before) clickResults.push('ERR '+label);
  }
  await sleep(1500);
  console.log(JSON.stringify(report,null,1));
  console.log('modes:',modes.join(' || '));
  console.log('controls clicked:',els.length);
  console.log('errors:',errors.length); [...new Set(errors)].slice(0,60).forEach(e=>console.log(' ',e));
  // ── Assertions ──
  const checks=[
    ['no script errors',            errors.length===0],
    ['trip auto-started on movement',report.active===true],
    ['distance counted',            report.dist>0.05],
    ['breadcrumbs recorded',        report.crumbs>=1],
    ['one redraw loop (<=75 fps)',  report.framesPerSec>0 && report.framesPerSec<=75],
    ['all five modes switch',       new Set(modes.map(m=>m.split(':')[0])).size===5],
    ['mode classes applied',        ['mode-plane','mode-ufo','mode-bike','mode-skydive','mode-dive'].every(c=>modes.some(m=>m.includes(c)))],
    ['skydive freefall detected',   report.skyPhase==='freefall' && report.vsi< -3000],
    ['skydive time label JUMP',     /JUMP/.test(report.timeLbl||'')],
    ['bike time label TIME',        /TIME/.test(report.bikeTimeLbl||'')],
    ['bike power 60-160 W @15 mph', +report.bikeWatts>=60 && +report.bikeWatts<=160],
    ['energy shown in kJ',          /kJ/.test(report.kj||'')],
    ['pothole does not alarm',      report.potholeAlarm===false],
    ['crash then stop alarms',      report.crashAlarm===true],
    ['crash alarm cancels',         report.crashCancelled===true],
    ['squad SOS shown',             /SQUAD SOS/.test(report.sosToast||'')],
    ['controls found',              els.length>=50],
  ];
  let failed=0;
  for(const [name,ok] of checks){ console.log((ok?'PASS ':'FAIL ')+name); if(!ok) failed++; }
  console.log(failed?`\n${failed} check(s) failed`:`\nAll ${checks.length} checks passed`);
  process.exit(failed?1:0);
  } catch(e) { console.error('TEST HARNESS CRASH:', e); process.exit(1); }
})();
