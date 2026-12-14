/* PixelPult Lite – Effekt-Engine (aus PixelPult herausgelöst) */
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const EFFECTS = ['Welle','Plasma','Tunnel','Warp','Equalizer','Matrix','Streifen','Geometrie','Beat-Farbe','Feuer','Laser','Disco-Kugel','Pulsringe','Sterne','Spirale','Schachbrett','Oszilloskop','Konfetti'];
const PALS = [
  {n:'Regenbogen', c:['#ff0040','#ff8000','#ffee00','#00ff60','#00c8ff','#4040ff','#c000ff','#ff0040']},
  {n:'Neon',       c:['#ff00a0','#8000ff','#00f0ff','#8000ff','#ff00a0']},
  {n:'Feuer',      c:['#ff1000','#ff7000','#ffd000','#ff7000','#ff1000']},
  {n:'Eis',        c:['#0030ff','#00c0ff','#ffffff','#00c0ff','#0030ff']},
  {n:'Toxic',      c:['#00ff30','#c0ff00','#00ffa0','#c0ff00','#00ff30']},
  {n:'Sunset',     c:['#ff0060','#ff5000','#ffb000','#ff5000','#ff0060']},
  {n:'Weiß',       c:['#ffffff','#909090','#ffffff']},
];
function hexRgb(h){ const n = parseInt(h.slice(1),16); return [n>>16&255, n>>8&255, n&255]; }
function buildLUT(stops){
  const c = stops.map(hexRgb), lut = new Uint8ClampedArray(256*3);
  for (let i=0;i<256;i++){
    const p = i/256*(c.length-1), k = Math.floor(p), f = p-k, a = c[k], b = c[Math.min(k+1, c.length-1)];
    for (let j=0;j<3;j++) lut[i*3+j] = a[j] + (b[j]-a[j])*f;
  }
  return lut;
}

function makeMic(getS){
  const AU={an:null,an2:null,ctx:null,stream:null,key:'off',bands:new Float32Array(32),level:0,data:null,d2:null,err:'',fallback:false,beat:null,wk:null};
  /* ---------- Takterkennung 2.0 ----------
     Audio-Thread (AudioWorklet): Energie je 512 Samples in Bass (Kick), Mitten und Höhen – zeitlich exakt, unabhängig von der Bildrate.
     Haupt-Thread: Onset-Kurve (spektraler Fluss, log) → Autokorrelation mit 4/4-Obertönen → Tempo-Tracker mit Bestätigung
     (keine Sprünge, Halb-/Doppel-Tempo-Schutz) → Phase per Kammfilter mit Gewichtung der letzten Sekunden. In Pausen/Breaks
     bleibt der letzte Takt stehen. */
  const BT={on:[],lo:[],tm:[],pL:0,pM:0,pH:0,fs:93.75,lastAn:0,cur:0,cand:[],conf:0,anchor:0,quiet:0,ref:0,inBreak:false,breakAt:0,dropAt:0};
  const WK="class O extends AudioWorkletProcessor{constructor(){super();this.h=512;this.n=0;this.l1=0;this.l2=0;this.m1=0;this.m2=0;this.hp=0;this.eL=0;this.eM=0;this.eH=0;this.b=[];"+
    "const r=sampleRate;this.aL=1-Math.exp(-2*Math.PI*140/r);this.aM=1-Math.exp(-2*Math.PI*1800/r);this.aH=1-Math.exp(-2*Math.PI*5000/r);}"+
    "process(i){const c=i[0]&&i[0][0];if(!c)return true;for(let k=0;k<c.length;k++){const x=c[k];this.l1+=this.aL*(x-this.l1);this.l2+=this.aL*(this.l1-this.l2);"+
    "this.m1+=this.aM*(x-this.m1);const m=this.m1-this.l2;this.hp+=this.aH*(x-this.hp);const h=x-this.hp;"+
    "this.eL+=this.l2*this.l2;this.eM+=m*m;this.eH+=h*h;if(++this.n>=this.h){this.b.push(this.eL/this.h,this.eM/this.h,this.eH/this.h);this.n=0;this.eL=this.eM=this.eH=0;"+
    "if(this.b.length>=24){this.port.postMessage({t:currentTime,d:this.b});this.b=[];}}}return true;}}registerProcessor('pp-onset',O);";
  function stop(){ try{ if (AU.wk){ AU.wk.port.onmessage=null; AU.wk.disconnect(); } if (AU.stream) AU.stream.getTracks().forEach(t=>t.stop()); if (AU.ctx) AU.ctx.close(); }catch(e){}
    AU.stream=AU.ctx=AU.an=AU.an2=AU.wk=null; AU.level=0; AU.bands.fill(0); AU.beat=null; Object.assign(BT,{on:[],lo:[],tm:[],pL:0,pM:0,pH:0,lastAn:0,cur:0,cand:[],conf:0,anchor:0,quiet:0,ref:0,inBreak:false,breakAt:0,dropAt:0}); }
  function onBlock(m){
    const d=m.d, n=d.length/3, hop=512/AU.ctx.sampleRate*1000;
    let off=Date.now()-performance.now(), ctxMs;
    try{ const ts=AU.ctx.getOutputTimestamp(); ctxMs=ts.performanceTime+off-(ts.contextTime-m.t)*1000; }catch(e){ ctxMs=Date.now(); }
    const L=v=>Math.log(1e-10+v*1e6);
    for (let i=0;i<n;i++){
      const eL=L(d[3*i]), eM=L(d[3*i+1]), eH=L(d[3*i+2]);
      const fl=Math.max(0,eL-BT.pL), f=fl*1.0+Math.max(0,eM-BT.pM)*0.45+Math.max(0,eH-BT.pH)*0.3;
      const lin=d[3*i], kf=Math.max(0,lin-(BT.pLin||0)); BT.pLin=lin;   /* Kick-Stärke linear: ruhige Flächen/Bass-Teppich zählen kaum */
      BT.pL=eL; BT.pM=eM; BT.pH=eH;
      BT.on.push(f); BT.lo.push(kf); BT.tm.push(ctxMs-(n-1-i)*hop);
    }
    BT.fs=1000/hop;
    const keep=Math.round(BT.fs*10); if (BT.on.length>keep){ BT.on.splice(0,BT.on.length-keep); BT.lo.splice(0,BT.lo.length-keep); BT.tm.splice(0,BT.tm.length-keep); }
    const now=Date.now();
    /* Drop: nach einem Break (ohne Kick) setzt der Bass wieder ein – sofort erkennen, nicht erst bei der nächsten Analyse */
    if (BT.inBreak && BT.ref>0){ const k=Math.max(4,Math.round(BT.fs*0.3)), A=BT.lo.slice(-k); let s=0; for (const v of A) s+=v; s/=A.length;
      if (s>=0.6*BT.ref){ BT.inBreak=false; const S=getS(); if (BT.cur && now-BT.breakAt>=Math.max(1,+(S&&S.dropMin)||4)*1000){ BT.dropAt=now; AU.beat=Object.assign({},AU.beat||{},{drop:now}); } } }
    if (now-BT.lastAn>450){ BT.lastAn=now; try{ analyze(now); }catch(e){} if (AU.beat) AU.beat.drop=BT.dropAt; }
  }
  function acf(o,lo,hi){ const N=o.length, r=new Float32Array(hi+2); for (let L=Math.max(1,lo-1);L<=hi+1&&L<N;L++){ let s=0; for (let i=L;i<N;i++) s+=o[i]*o[i-L]; r[L]=s/(N-L); } return r; }
  function analyze(now){
    const FS=BT.fs, N=Math.min(BT.on.length,Math.round(FS*8));
    const hold=()=>{ AU.beat={bpm:BT.cur?Math.round(BT.cur*10)/10:0,anchor:BT.anchor,conf:0,at:now,hold:true,lock:!!BT.cur}; };
    if (N<FS*3){ hold(); return; }
    const raw=BT.on.slice(-N), tms=BT.tm.slice(-N);
    /* Pause/Break erkennen: Kick-Anteil der letzten 2 s im Vergleich zum lauten Teil vorher */
    const lo2=BT.lo.slice(-Math.round(FS*2)); let kick=0; for (const v of lo2) kick+=v; kick/=Math.max(1,lo2.length);
    BT.ref=Math.max(kick, BT.ref*Math.pow(0.5,0.45/30));   /* Referenz klingt in ~30 s auf die Hälfte ab */
    if (kick<=0 || kick<0.3*BT.ref){ BT.quiet++; BT.cand=[]; if (!BT.inBreak && BT.cur){ BT.inBreak=true; BT.breakAt=now-1500; } hold(); return; } BT.quiet=0; BT.inBreak=false;
    /* Kurve aufbereiten: gleitenden Mittelwert abziehen, positiv lassen */
    const o=new Float32Array(N), W=Math.max(2,Math.round(FS*0.12));
    let acc=0; const pre=[0]; for (let i=0;i<N;i++){ acc+=raw[i]; pre.push(acc); }
    for (let i=0;i<N;i++){ const a=Math.max(0,i-W), b=Math.min(N,i+W+1), mu=(pre[b]-pre[a])/(b-a); o[i]=Math.max(0,raw[i]-mu); }
    let mean=0; for (let i=0;i<N;i++) mean+=o[i]; mean/=N; for (let i=0;i<N;i++) o[i]-=mean;
    const lo=Math.floor(60*FS/190), hi=Math.ceil(60*FS/68), r=acf(o,lo,Math.min(N-2,4*hi+2));
    let r0=0; for (let i=0;i<N;i++) r0+=o[i]*o[i]; r0/=N; if (r0<=1e-9){ hold(); return; }
    const R=L=>{ const a=Math.floor(L), f=L-a; return (r[a]||0)*(1-f)+(r[a+1]||0)*f; };
    let best=0, bs=-1e9;
    for (let L=lo;L<=hi;L++){ const bpm=60*FS/L, w=Math.exp(-0.5*Math.pow(Math.log2(bpm/125)/0.55,2));
      const sc=(R(L)+0.5*Math.max(0,R(2*L))+0.25*Math.max(0,R(4*L)))*w; if (sc>bs){ bs=sc; best=L; } }
    const a=r[best-1], b=r[best], c=r[best+1], den=a-2*b+c, Lf=best+(den<0?Math.max(-0.5,Math.min(0.5,0.5*(a-c)/den)):0);
    /* genauer über den Takt-Oberton (2 bzw. 4 Schläge) messen */
    const peak=c0=>{ const k=Math.round(c0); let m=k; for (let j=k-2;j<=k+2;j++) if ((r[j]||-1e9)>(r[m]||-1e9)) m=j; const A=r[m-1]||0,B=r[m]||0,Cc=r[m+1]||0,D=A-2*B+Cc; return {L:m+(D<0?Math.max(-0.5,Math.min(0.5,0.5*(A-Cc)/D)):0),v:B}; };
    let Lx=Lf; for (const h of [4,2]){ if (h*Lf+3<r.length){ const pk=peak(h*Lf); if (pk.v>0.3*b){ Lx=pk.L/h; break; } } }
    let bpm=60*FS/Lx; const conf=Math.max(0,Math.min(1,(b/r0)*1.4));
    /* Tempo-Tracker */
    const cur=BT.cur;
    if (cur){ for (const k of [0.5,2,2/3,1.5]) if (Math.abs(bpm*k/cur-1)<0.04){ bpm*=k; break; } }
    if (conf>=(cur?0.25:0.15)){ BT.cand.push(bpm); if (BT.cand.length>4) BT.cand.shift(); }
    const C=BT.cand.slice(-3), med=C.length?C.slice().sort((x,y)=>x-y)[C.length>>1]:0, agree=C.length>=3 && C.every(x=>Math.abs(x/med-1)<0.02);
    if (!cur){ if (agree) BT.cur=med; }
    else if (Math.abs(bpm/cur-1)<0.02 && conf>=0.2) BT.cur=cur*0.8+bpm*0.2;            /* feines Nachziehen */
    else if (agree && Math.abs(med/cur-1)>=0.025) BT.cur=med;                            /* echter Tempowechsel, 3x bestätigt */
    BT.conf=BT.conf*0.6+conf*0.4;
    if (!BT.cur){ AU.beat={bpm:0,conf:0,at:now}; return; }
    /* Phase: Kammfilter über die letzten 8 s, jüngere Schläge zählen mehr */
    const P=60*FS/BT.cur; let bf=0, bsc=-1e9;
    for (let f=0;f<Math.ceil(P);f++){ let s=0, w=1;
      for (let k=0;;k++){ const x=N-1-f-k*P, i=Math.floor(x); if (i<1) break; const fr=x-i; s+=w*((o[i]||0)*(1-fr)+(o[i+1]||0)*fr+0.5*((o[i-1]||0))); w*=0.88; }
      if (s>bsc){ bsc=s; bf=f; } }
    const idx=Math.max(0,Math.min(N-1,Math.round(N-1-bf)));
    BT.anchor=tms[idx];
    AU.beat={bpm:Math.round(BT.cur*10)/10, anchor:Math.round(BT.anchor), conf:Math.round(BT.conf*100)/100, at:now, lock:true};
  }
  function beatStep(){}
  async function apply(){
    const S=getS(), key=S.micOn?'on:'+(S.micId||''):'off';
    if (key===AU.key) return; AU.key=key; stop(); AU.err=''; AU.fallback=false;
    if (!S.micOn) return;
    const open=id=>navigator.mediaDevices.getUserMedia({audio:{deviceId:id?{exact:id}:undefined,echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    try{
      let st;
      try{ st=await open(S.micId); }
      catch(e){ if (S.micId && /Overconstrained|NotFound|NotReadable/.test(e.name||'')){ st=await open(''); AU.fallback=true; } else throw e; }
      if (AU.key!==key){ st.getTracks().forEach(t=>t.stop()); return; }
      const ctx=new (window.AudioContext||window.webkitAudioContext)(), an=ctx.createAnalyser();
      an.fftSize=2048; an.smoothingTimeConstant=0.5; an.minDecibels=-85; an.maxDecibels=-20;
      const src=ctx.createMediaStreamSource(st); src.connect(an);
      AU.stream=st; AU.ctx=ctx; AU.an=an; AU.data=new Uint8Array(an.frequencyBinCount);
      try{
        const url=URL.createObjectURL(new Blob([WK],{type:'application/javascript'})); await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
        if (AU.key!==key) return;
        const wk=new AudioWorkletNode(ctx,'pp-onset',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]}); const mute=ctx.createGain(); mute.gain.value=0;
        src.connect(wk); wk.connect(mute); mute.connect(ctx.destination); wk.port.onmessage=e=>{ if (AU.ctx===ctx) onBlock(e.data); }; AU.wk=wk;
      }catch(e){ AU.err='Takterkennung: '+(e.name||e); }
      st.getTracks().forEach(t=>t.addEventListener('ended',()=>{ AU.key='retry'; }));
      if (ctx.state==='suspended') ctx.resume().catch(()=>{});
    }catch(e){ AU.err=e.name||'Fehler'; setTimeout(()=>{ if (AU.key===key && AU.err) AU.key='retry'; },3000); }
  }
  function read(){
    if (!AU.an) return null;
    if (AU.ctx.state==='suspended') AU.ctx.resume().catch(()=>{});
    AU.an.getByteFrequencyData(AU.data);
    const N=AU.data.length, binHz=AU.ctx.sampleRate/2/N, n=AU.bands.length, lo=40, hi=14000, gain=getS().micGain||1.2; let sum=0;
    for (let i=0;i<n;i++){
      const a=Math.floor(lo*Math.pow(hi/lo,i/n)/binHz), z=Math.max(a+1,Math.ceil(lo*Math.pow(hi/lo,(i+1)/n)/binHz));
      let m=0; for (let k=a;k<z&&k<N;k++) if (AU.data[k]>m) m=AU.data[k];
      const v=Math.min(1,Math.pow(m/255,1.5)*gain*(0.85+0.5*i/n));
      AU.bands[i]= v>AU.bands[i] ? v : AU.bands[i]*0.82+v*0.18; sum+=AU.bands[i];
    }
    AU.level=sum/n; beatStep(); return {bands:AU.bands, level:AU.level};
  }
  return {AU, apply, read, stop};
}

function makeEngine(out){
  const o = out.getContext('2d');
  const buf = document.createElement('canvas'), b = buf.getContext('2d');
  const snap = document.createElement('canvas'), sc = snap.getContext('2d');
  const pc = document.createElement('canvas'), pctx = pc.getContext('2d');
  let sky=null, rain=null, PW=0, PH=0, peaks=null, W=0, H=0, img=null, d=null, tt=0, last=performance.now(), lp=-1, lut=null, stars=null, drops=null, fire=null, crowd=null;
  let lastKey=null, fadeStart=0, fadeDur=0;
  const fr = v => v - Math.floor(v);
  /* ---------- Post-Effekte & Farbkorrektur (3.29) ---------- */
  const X_pf=document.createElement('canvas'), X_pfc=X_pf.getContext('2d'), X_tr=document.createElement('canvas'), X_trc=X_tr.getContext('2d');
  const X_chn=document.createElement('canvas'), X_chc=X_chn.getContext('2d'), X_sm=document.createElement('canvas'), X_smc=X_sm.getContext('2d');
  const X_ccv=document.createElement('canvas'), X_ccc=X_ccv.getContext('2d');
  let X_trOk=false, X_ccSig='', X_ccUsed=false;
  function X_pfSize(){ if (X_pf.width!==W||X_pf.height!==H){ X_pf.width=X_tr.width=X_chn.width=X_ccv.width=W; X_pf.height=X_tr.height=X_chn.height=X_ccv.height=H; X_trOk=false; } }
  function X_grab(){ X_pfc.globalCompositeOperation='copy'; X_pfc.drawImage(out,0,0); X_pfc.globalCompositeOperation='source-over'; }
  function postFx(S,E){
    const kal=S.pfxKal|0, mir=S.pfxMir|0, pix=+S.pfxPix||0, trl=+S.pfxTrail||0, rgb=+S.pfxRgb||0, zm=+S.pfxZoom||0, inv=!!S.pfxInv;
    if (!(kal||mir||pix||trl||rgb||zm||inv)){ X_trOk=false; return; }
    X_pfSize(); o.save(); o.globalAlpha=1; o.globalCompositeOperation='source-over';
    if (zm>0){ X_grab(); const z=1+zm*0.3*E.pulse; o.drawImage(X_pf,(W-W*z)/2,(H-H*z)/2,W*z,H*z); }
    if (mir&1){ X_grab(); const hw=Math.ceil(W/2); o.setTransform(-1,0,0,1,W,0); o.drawImage(X_pf,0,0,hw,H,0,0,hw,H); o.setTransform(1,0,0,1,0,0); }
    if (mir&2){ X_grab(); const hh=Math.ceil(H/2); o.setTransform(1,0,0,-1,0,H); o.drawImage(X_pf,0,0,W,hh,0,0,W,hh); o.setTransform(1,0,0,1,0,0); }
    if (kal>=2){ X_grab(); const n=kal, a=2*Math.PI/n, cx=W/2, cy=H/2, R=Math.hypot(W,H), k=Math.hypot(W,H)/Math.min(W,H)*0.55, rot=E.t*0.12;
      o.fillStyle='#000'; o.fillRect(0,0,W,H);
      for (let i=0;i<n;i++){ o.save(); o.translate(cx,cy); if (i&1){ o.rotate((i+1)*a); o.scale(1,-1); } else o.rotate(i*a);
        o.beginPath(); o.moveTo(0,0); o.arc(0,0,R,-0.004,a+0.004); o.closePath(); o.clip(); o.rotate(rot); o.scale(k,k); o.drawImage(X_pf,-cx,-cy); o.restore(); } }
    if (pix>0){ const f=2+pix*14, w=Math.max(2,Math.round(W/f)), h=Math.max(2,Math.round(H/f)); if (X_sm.width!==w||X_sm.height!==h){ X_sm.width=w; X_sm.height=h; }
      X_smc.imageSmoothingEnabled=true; X_smc.drawImage(out,0,0,w,h); o.imageSmoothingEnabled=false; o.drawImage(X_sm,0,0,W,H); o.imageSmoothingEnabled=true; }
    if (rgb>0){ X_grab(); const d=Math.max(1,Math.round(W*0.03*rgb*(0.35+0.65*E.pulse)));
      o.fillStyle='#000'; o.fillRect(0,0,W,H); o.globalCompositeOperation='lighter';
      [['#f00',-d],['#0f0',0],['#00f',d]].forEach(([c,dx])=>{ X_chc.globalCompositeOperation='copy'; X_chc.drawImage(X_pf,0,0); X_chc.globalCompositeOperation='multiply'; X_chc.fillStyle=c; X_chc.fillRect(0,0,W,H); o.drawImage(X_chn,dx,0); });
      X_chc.globalCompositeOperation='source-over'; o.globalCompositeOperation='source-over'; }
    if (trl>0){ if (X_trOk){ o.globalAlpha=0.45+trl*0.5; o.globalCompositeOperation='lighten'; o.drawImage(X_tr,0,0); o.globalAlpha=1; o.globalCompositeOperation='source-over'; }
      X_trc.globalCompositeOperation='copy'; X_trc.drawImage(out,0,0); X_trc.globalCompositeOperation='source-over'; X_trOk=true; } else X_trOk=false;
    if (inv){ o.globalCompositeOperation='difference'; o.fillStyle='#fff'; o.fillRect(0,0,W,H); o.globalCompositeOperation='source-over'; }
    o.restore();
  }
  function ccNode(){ let el=document.getElementById('ppccSvg'); if (el) return el;
    const NS='http://www.w3.org/2000/svg'; el=document.createElementNS(NS,'svg'); el.id='ppccSvg'; el.setAttribute('width','0'); el.setAttribute('height','0'); el.style.cssText='position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    el.innerHTML='<filter id="ppcc" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="1"/><feComponentTransfer><feFuncR type="linear"/><feFuncG type="linear"/><feFuncB type="linear"/></feComponentTransfer><feComponentTransfer><feFuncR type="gamma"/><feFuncG type="gamma"/><feFuncB type="gamma"/></feComponentTransfer></filter>';
    document.body.appendChild(el); return el; }
  function colorCorr(S){
    if (!S.ccOn){ X_ccUsed=false; return; }
    const el=ccNode(), sig=[S.ccR,S.ccG,S.ccB,S.ccGamma,S.ccBlack,S.ccSat].join();
    if (sig!==X_ccSig){ X_ccSig=sig; const num=(v,d)=>v==null||isNaN(+v)?d:+v, bl=Math.min(0.5,Math.max(0,num(S.ccBlack,0))), sl=1/(1-bl), g=[num(S.ccR,1),num(S.ccG,1),num(S.ccB,1)], ga=Math.max(0.1,num(S.ccGamma,1));
      const ct=el.querySelectorAll('feComponentTransfer'), lin=ct[0].children, gam=ct[1].children;
      for (let i=0;i<3;i++){ lin[i].setAttribute('slope',sl); lin[i].setAttribute('intercept',-bl*sl); gam[i].setAttribute('amplitude',g[i]); gam[i].setAttribute('exponent',ga); gam[i].setAttribute('offset',0); }
      el.querySelector('feColorMatrix').setAttribute('values',num(S.ccSat,1)); }
    X_pfSize(); X_ccc.globalCompositeOperation='copy'; X_ccc.drawImage(out,0,0); X_ccc.globalCompositeOperation='source-over';
    o.save(); o.globalCompositeOperation='copy'; o.globalAlpha=1; o.filter='url(#ppcc)'; o.drawImage(X_ccv,0,0); o.restore(); X_ccUsed=true;
  }

  function size(w,h){
    w = clamp(w|0,16,1920); h = clamp(h|0,9,1920);
    if (w===W && h===H && out.width===W && out.height===H) return;
    W = out.width = buf.width = snap.width = w; H = out.height = buf.height = snap.height = h;
    const kk = Math.min(1, Math.sqrt(110000/(W*H)));
    PW = pc.width = Math.max(8,Math.round(W*kk)); PH = pc.height = Math.max(8,Math.round(H*kk));
    img = pctx.createImageData(PW,PH); d = img.data;
    for (let i=3;i<d.length;i+=4) d[i]=255;
    stars = drops = fire = crowd = peaks = sky = rain = null; lastKey = null;
    b.fillStyle='#000'; b.fillRect(0,0,W,H);
  }
  function col(v,l){ if(l===undefined) l=1; const k=(fr(v)*255|0)*3; return 'rgb('+(lut[k]*l|0)+','+(lut[k+1]*l|0)+','+(lut[k+2]*l|0)+')'; }
  const put = () => {
    if (PW===W && PH===H){ b.putImageData(img,0,0); return; }
    pctx.putImageData(img,0,0); b.imageSmoothingEnabled=true; b.imageSmoothingQuality='high'; b.drawImage(pc,0,0,W,H);
  };

  /* ---------- Effekte ---------- */
  function welle(E){
    const t=E.t, l=0.75+0.25*E.pulse; let i=0;
    for (let y=0;y<PH;y++){
      const yo = y/PH*0.5 + Math.sin(y/PH*5 + t*1.5)*0.06;
      for (let x=0;x<PW;x++){
        const v = x/PW*1.2 + yo + t*0.25 + Math.sin(x/PW*3 - t)*0.05;
        const k=(fr(v)*255|0)*3; d[i]=lut[k]*l; d[i+1]=lut[k+1]*l; d[i+2]=lut[k+2]*l; i+=4;
      }
    }
    put();
  }
  function plasma(E){
    const t=E.t, s=40/PH, cx=PW/2, cy=PH/2, l=0.7+0.3*E.pulse, sh=t*0.05; let i=0;
    for (let y=0;y<PH;y++){
      const v2 = Math.sin(y*s*0.2 - t*1.3), dy=y-cy;
      for (let x=0;x<PW;x++){
        const dx=x-cx;
        let v = Math.sin(x*s*0.16 + t) + v2 + Math.sin((x+y)*s*0.11 + t*0.7) + Math.sin(Math.sqrt(dx*dx+dy*dy)*s*0.18 - t*1.6);
        v = v*0.125 + 0.5 + sh;
        const k=(fr(v)*255|0)*3; d[i]=lut[k]*l; d[i+1]=lut[k+1]*l; d[i+2]=lut[k+2]*l; i+=4;
      }
    }
    put();
  }
  function tunnel(E){
    const t=E.t, cx=PW/2+Math.sin(t*0.4)*PW*0.08, cy=PH/2+Math.cos(t*0.3)*PH*0.08, l0=0.65+0.35*E.pulse; let i=0;
    for (let y=0;y<PH;y++){
      const dy=(y-cy)/PH;
      for (let x=0;x<PW;x++){
        const dx=(x-cx)/PH, r=Math.sqrt(dx*dx+dy*dy)+1e-4, a=Math.atan2(dy,dx)/6.2832+0.5;
        const z=0.3/r + t*1.2, u=a*12 + t*0.3;
        const chk=(Math.floor(z*2)+Math.floor(u))&1;
        const l=(chk?1:0.13)*Math.min(1,r*5)*l0;
        const k=(fr(z*0.08 + t*0.05)*255|0)*3; d[i]=lut[k]*l; d[i+1]=lut[k+1]*l; d[i+2]=lut[k+2]*l; i+=4;
      }
    }
    put();
  }
  function newStar(init){ return {x:(Math.random()*2-1)*W/H, y:Math.random()*2-1, z:init?0.05+Math.random()*0.95:1, c:Math.random()}; }
  function warp(E){
    b.fillStyle='rgba(0,0,0,0.4)'; b.fillRect(0,0,W,H);
    if (!stars){ stars=[]; for (let i=0;i<300;i++) stars.push(newStar(true)); }
    const cx=W/2, cy=H/2, sp=E.dt*E.S.speed*(0.45+E.pulse*1.8), f=H*0.5;
    b.lineCap='round';
    for (const s of stars){
      s.z -= sp;
      if (s.z<=0.03){ Object.assign(s,newStar(false)); continue; }
      const pz=s.z*(1.07+0.14*E.pulse*Math.min(2,E.S.speed));
      const x1=cx+s.x/pz*f, y1=cy+s.y/pz*f, x2=cx+s.x/s.z*f, y2=cy+s.y/s.z*f;
      if (x2<-20||x2>W+20||y2<-20||y2>H+20){ Object.assign(s,newStar(false)); continue; }
      b.strokeStyle=col(s.c+E.t*0.03, Math.min(1,(1-s.z)*1.5));
      b.lineWidth=Math.max(1,(1-s.z)*H/80);
      b.beginPath(); b.moveTo(x1,y1); b.lineTo(x2,y2); b.stroke();
    }
  }
  function eq(E){
    b.fillStyle='#000'; b.fillRect(0,0,W,H);
    const t=E.t, n=Math.max(8,Math.round(W/12)), bw=W/n, seg=Math.max(2,Math.round(H/20));
    const g=Math.max(1,Math.floor(bw*0.15)), gs=seg>3?1:0, au=E.S.micOn&&E.au?E.au:null, maxS=Math.floor(H/seg);
    if (!peaks || peaks.length!==n) peaks=new Float32Array(n);
    for (let i=0;i<n;i++){
      let h;
      if (au){
        const bd=au.bands, L=bd.length, f=i/(n-1||1)*(L-1), k0=Math.floor(f), fk=f-k0;
        h=Math.max(0.03,(bd[k0]||0)*(1-fk)+(bd[Math.min(L-1,k0+1)]||0)*fk);
      } else {
        const m=Math.abs(n/2-i-0.5)/(n/2);
        h=(0.2+0.8*Math.abs(Math.sin(i*1.31+t*2.1)*Math.sin(i*0.53+t*1.37+Math.sin(t*0.5+i))))*(0.5+0.5*E.pulse)*(1-m*0.35);
      }
      const segs=Math.min(maxS,Math.ceil(h*H/seg)), x=Math.round(i*bw)+g, w=Math.round((i+1)*bw)-g-x;
      b.fillStyle=col(i/n*0.6+t*0.04);
      for (let s=0;s<segs;s++) b.fillRect(x, H-(s+1)*seg+gs, w, seg-2*gs);
      peaks[i]=Math.max(segs,peaks[i]-E.dt*maxS*0.6);
      const ps=Math.min(maxS,Math.ceil(peaks[i]));
      if (ps>segs){ b.fillStyle='rgba(255,255,255,0.9)'; b.fillRect(x, H-ps*seg+gs, w, Math.max(1,seg-2*gs)); }
    }
  }
  function matrix(E){
    const c=Math.max(2,Math.round(H/32)), n=Math.ceil(W/c);
    if (!drops || drops.length!==n){
      drops=Array.from({length:n},()=>({y:-Math.random()*H/c, v:0.5+Math.random()}));
      b.fillStyle='#000'; b.fillRect(0,0,W,H);
    }
    b.fillStyle='rgba(0,0,0,0.14)'; b.fillRect(0,0,W,H);
    const cw=c>3?c-1:c;
    for (let i=0;i<n;i++){
      const dr=drops[i];
      dr.y += E.dt*E.S.speed*dr.v*18*(1+E.pulse*1.5);
      const yy=Math.floor(dr.y)*c;
      b.fillStyle=col(i/n*0.25+E.t*0.03); b.fillRect(i*c,yy-c,cw,c);
      b.fillStyle='rgba(255,255,255,0.9)'; b.fillRect(i*c,yy,cw,c);
      if (yy>H && Math.random()<0.05){ dr.y=-Math.random()*10; dr.v=0.5+Math.random(); }
    }
  }
  function streifen(E){
    b.fillStyle='#000'; b.fillRect(0,0,W,H);
    const n=8, sw=W/n, o2=E.t*0.6, fo=fr(o2), base=Math.floor(o2);
    b.globalAlpha=0.55+0.45*E.pulse;
    for (let k=-1;k<=n;k++){
      b.fillStyle=col((k-base)*0.137);
      b.fillRect(Math.round((k+fo)*sw),0,Math.round(sw*0.7),H);
    }
    b.globalAlpha=1;
  }
  function geo(E){
    b.fillStyle='rgba(0,0,0,0.3)'; b.fillRect(0,0,W,H);
    const t=E.t, R=Math.hypot(W,H)*0.6, cx=W/2, cy=H/2, n=8, p2=t*0.35, f2=fr(p2), base=Math.floor(p2);
    b.lineJoin='round';
    for (let j=0;j<n;j++){
      const id=j-base, r=(j+f2)/n*R, dir=(((id%2)+2)%2)?1:-1;
      b.save(); b.translate(cx,cy); b.rotate(t*0.5*dir + id*0.4);
      b.beginPath();
      for (let p=0;p<=12;p++){
        const a=p/12*Math.PI*2, rr=p%2?r*0.62:r, px=Math.cos(a)*rr, py=Math.sin(a)*rr;
        p ? b.lineTo(px,py) : b.moveTo(px,py);
      }
      b.strokeStyle=col(id/n+t*0.08);
      b.lineWidth=Math.max(1,H/50)*(1+E.pulse*1.5)*(r/R+0.3);
      b.stroke(); b.restore();
    }
  }
  function beatcol(E){
    b.fillStyle=col(E.bi*0.29, 0.12+0.88*E.pulse);
    b.fillRect(0,0,W,H);
  }
  function feuer(E){
    if (!fire) fire=new Float32Array(PW*(PH+2));
    const f=fire, dec=1-2.2/PH, passes=Math.max(1,Math.round(PH/100*E.S.speed));
    for (let p=0;p<passes;p++){
      for (let x=0;x<PW;x++){
        f[PH*PW+x]=Math.random()<0.5?1:0.25+E.pulse*0.6;
        f[(PH+1)*PW+x]=Math.random()<0.5?1:0.3;
      }
      for (let y=0;y<PH;y++){
        const r0=y*PW, r1=r0+PW, r2=r1+PW;
        for (let x=0;x<PW;x++){
          const xl=x>0?x-1:x, xr=x<PW-1?x+1:x;
          f[r0+x]=(f[r1+xl]+f[r1+x]+f[r1+xr]+f[r2+x])*0.25*dec;
        }
      }
    }
    let i=0;
    for (let p=0;p<PW*PH;p++){
      const v=Math.min(1,f[p]*1.15), k=(v*254|0)*3, l=Math.min(1,v*1.6);
      d[i]=lut[k]*l; d[i+1]=lut[k+1]*l; d[i+2]=lut[k+2]*l; i+=4;
    }
    put();
  }
  const frac=v=>v-Math.floor(v), bph=E=>1-Math.cbrt(Math.max(0,E.pulse));
  function laser(E){
    b.fillStyle='rgba(0,0,0,0.38)'; b.fillRect(0,0,W,H);
    b.globalCompositeOperation='lighter'; b.lineCap='round';
    const t=E.t, L=Math.hypot(W,H)*1.2, org=[W*0.15,W*0.5,W*0.85];
    org.forEach((ox,oi)=>{ for (let i=0;i<4;i++){ const k=oi*4+i;
      const a=-Math.PI/2+Math.sin(t*0.8+k*0.9+oi*1.7)*0.95;
      b.strokeStyle=col(k/12+t*0.05);
      b.beginPath(); b.moveTo(ox,H); b.lineTo(ox+Math.cos(a)*L,H+Math.sin(a)*L);
      b.globalAlpha=0.22; b.lineWidth=Math.max(3,H*0.035)*(1+E.pulse*0.8); b.stroke();
      b.globalAlpha=0.95; b.lineWidth=Math.max(1,H*0.006); b.stroke(); } });
    b.globalAlpha=1; b.globalCompositeOperation='source-over';
  }
  function disco(E){
    b.fillStyle='rgba(0,0,0,0.55)'; b.fillRect(0,0,W,H);
    const t=E.t*0.35, N=140;
    for (let i=0;i<N;i++){
      const lat=frac(i*0.754877666), lon=frac(i*0.569840291);
      const th=lon*Math.PI*2+t, ph=(lat-0.5)*Math.PI*0.95;
      const x=Math.cos(ph)*Math.sin(th), z=Math.cos(ph)*Math.cos(th), y=Math.sin(ph);
      if (z<0.05) continue;
      const r=Math.max(1.5,Math.min(W,H)*0.03*(0.35+z))*(1+E.pulse*0.6);
      b.fillStyle=col(i/N*0.6+E.t*0.03,0.35+0.65*z);
      b.beginPath(); b.arc(W/2+x*W*0.56,H/2+y*H*0.62,r,0,6.283); b.fill();
    }
  }
  function rings(E){
    b.fillStyle='rgba(0,0,0,0.3)'; b.fillRect(0,0,W,H);
    const R=Math.hypot(W,H)/2, ph=bph(E), n=6;
    for (let k=n-1;k>=0;k--){
      const r=((ph+k)/n)*R; if (r<1) continue;
      b.strokeStyle=col((E.bi-k)*0.17, 1-k/n*0.6);
      b.lineWidth=Math.max(2,H*0.05*(1-k/n)+H*0.01);
      b.beginPath(); b.arc(W/2,H/2,r,0,6.283); b.stroke();
    }
  }
  function sterne(E){
    b.fillStyle='rgba(0,0,0,0.45)'; b.fillRect(0,0,W,H);
    if (!sky){ sky=[]; const n=Math.round(Math.min(600,W*H/900)); for (let i=0;i<n;i++) sky.push({x:Math.random()*W,y:Math.random()*H,f:0.5+Math.random()*2,p:Math.random()*6.28,c:Math.random(),s:0.5+Math.random()}); }
    const t=E.t;
    for (const s2 of sky){
      const v=Math.max(0,Math.sin(t*s2.f+s2.p))**3*(0.6+0.4*E.pulse), r=Math.max(1,H*0.008*s2.s)*(0.6+v);
      if (v<0.04) continue;
      b.fillStyle=col(s2.c,v); b.fillRect(s2.x-r,s2.y-r/4,r*2,r/2); b.fillRect(s2.x-r/4,s2.y-r,r/2,r*2);
    }
  }
  function spirale(E){
    b.fillStyle='rgba(0,0,0,0.32)'; b.fillRect(0,0,W,H);
    const arms=5, t=E.t, R=Math.hypot(W,H)*0.55; b.lineCap='round';
    for (let a=0;a<arms;a++){
      b.beginPath();
      for (let s2=0;s2<=70;s2++){ const f=s2/70, r=f*R, ang=a/arms*6.283+f*5-t*1.2; const x=W/2+Math.cos(ang)*r, y=H/2+Math.sin(ang)*r; s2?b.lineTo(x,y):b.moveTo(x,y); }
      b.strokeStyle=col(a/arms+t*0.05); b.lineWidth=Math.max(2,Math.min(W,H)*0.04)*(1+E.pulse*0.8); b.stroke();
    }
  }
  function schach(E){
    const m=6, n=Math.max(4,Math.round(W/H*m)), cw=W/n, ch=H/m;
    for (let y=0;y<m;y++) for (let x=0;x<n;x++){
      const on=(x+y+E.bi)&1, l=on?(0.25+0.75*E.pulse):0.07;
      b.fillStyle=col((x+y)/(n+m)*0.5+E.bi*0.13,l);
      b.fillRect(Math.floor(x*cw),Math.floor(y*ch),Math.ceil(cw),Math.ceil(ch));
    }
  }
  function oszi(E){
    b.fillStyle='rgba(0,0,0,0.35)'; b.fillRect(0,0,W,H);
    const L=4, t=E.t, step=Math.max(1,W/240), au=E.S.micOn&&E.au?E.au:null; b.lineJoin='round';
    for (let l=0;l<L;l++){
      b.beginPath();
      for (let x=0;x<=W+step;x+=step){ const u=x/W; const amp=au?(0.2+au.level*1.6):(0.5+0.5*E.pulse);
        const y=H/2+Math.sin(u*Math.PI*(3+l)+t*(1.5+l*0.4)+l)*H*0.3*amp*Math.sin(Math.min(1,u)*Math.PI)+(l-1.5)*H*0.04;
        x?b.lineTo(x,y):b.moveTo(x,y); }
      b.strokeStyle=col(l/L+t*0.04); b.lineWidth=Math.max(1.5,H*0.013); b.stroke();
    }
  }
  function konfetti(E){
    b.fillStyle='rgba(0,0,0,0.3)'; b.fillRect(0,0,W,H);
    if (!rain){ rain=[]; for (let i=0;i<240;i++) rain.push({x:Math.random()*W,y:Math.random()*H,v:0.5+Math.random(),r:Math.random()*6.28,c:Math.random(),s:0.6+Math.random()*0.8}); }
    const sp=E.dt*H*0.35*E.S.speed*(1+E.pulse);
    for (const q of rain){
      q.y+=sp*q.v; q.x+=Math.sin(E.t*2+q.c*10)*0.6; if (q.y>H+10){ q.y=-10; q.x=Math.random()*W; }
      const z=Math.max(2,H*0.02*q.s);
      b.save(); b.translate(q.x,q.y); b.rotate(q.r+E.t*2*q.v); b.fillStyle=col(q.c+E.t*0.02); b.fillRect(-z/2,-z/4,z,z/2); b.restore();
    }
  }
  const FX=[welle,plasma,tunnel,warp,eq,matrix,streifen,geo,beatcol,feuer,laser,disco,rings,sterne,spirale,schach,oszi,konfetti];
  function fitFont(str,max,weight,maxW,fam){
    fam = fam || '"Arial Black", Arial, sans-serif';
    o.font=weight+' '+max+'px '+fam;
    const w=o.measureText(str).width; const fs=w>maxW?Math.floor(max*maxW/w):max;
    o.font=weight+' '+fs+'px '+fam; return fs;
  }
  function testScreen(S){
    const solid=[null,null,'#ff0000','#00ff00','#0000ff','#ffffff',null,null,'#808080','#000000'][S.test];
    if (solid){ o.fillStyle=solid; o.fillRect(0,0,W,H); return; }
    const k=S._k||1, px=Math.max(1,Math.round(k));
    if (S.test===6){ /* Lauflinie: je eine 1-Pixel-Linie wandert waagerecht und senkrecht – zeigt Ruckeln, Versatz und tote Zeilen */
      o.fillStyle='#000'; o.fillRect(0,0,W,H);
      const t=Date.now()/1000, rw=S._rw||W, rh=S._rh||H;
      const xs=Math.floor((t*rw/6)%rw)*k, ys=Math.floor((t*rh/4)%rh)*k;
      o.fillStyle='#fff'; o.fillRect(xs,0,px,H); o.fillRect(0,ys,W,px);
      o.fillStyle='#ff6a00'; o.font=Math.max(9,Math.round(H*0.05))+'px Arial'; o.textAlign='left'; o.textBaseline='top';
      o.fillText('Spalte '+(Math.round(xs/k)+1)+' · Zeile '+(Math.round(ys/k)+1),Math.max(4,W*0.02),Math.max(4,H*0.03)); return; }
    if (S.test===10){ /* Graustufen: oben 16 Stufen 0–100 %, unten die dunklen Stufen 0–10 % (Schwarzwert prüfen) */
      const n=16, h1=Math.round(H*0.62); for (let i=0;i<n;i++){ const v=Math.round(i/(n-1)*255); o.fillStyle='rgb('+v+','+v+','+v+')'; o.fillRect(Math.floor(i*W/n),0,Math.ceil(W/n)+1,h1); }
      const m=11; for (let i=0;i<m;i++){ const v=Math.round(i/(m-1)*0.1*255); o.fillStyle='rgb('+v+','+v+','+v+')'; o.fillRect(Math.floor(i*W/m),h1,Math.ceil(W/m)+1,H-h1); }
      o.fillStyle='#ff6a00'; o.font=Math.max(8,Math.round(H*0.045))+'px Arial'; o.textAlign='left'; o.textBaseline='bottom'; o.fillText('0 %',3,H-2); o.textAlign='right'; o.fillText('10 %',W-3,H-2); return; }
    if (S.test===7){ /* Pixel-Check: Schachbrett aus Einzelpixeln, wechselt jede Sekunde */
      const ph=Math.floor(Date.now()/1000)%2, rw=Math.round(W/k), rh=Math.round(H/k);
      o.fillStyle='#000'; o.fillRect(0,0,W,H); o.fillStyle='#fff';
      for (let y=0;y<rh;y++) for (let x=(y+ph)%2;x<rw;x+=2) o.fillRect(x*k,y*k,px,px);
      return; }
    o.fillStyle='#000'; o.fillRect(0,0,W,H);
    const P=Math.max(4,(S.panel*k)|0), PV=Math.max(4,((S.panelH||S.panel)*k)|0), cx=W/2, cy=H/2, lw=Math.max(1,Math.round(Math.min(W,H)/160));
    o.fillStyle='#3c3c3c';
    for (let x=P;x<W;x+=P) o.fillRect(x,0,1,H);
    for (let y=PV;y<H;y+=PV) o.fillRect(0,y,W,1);
    if (Math.min(P,PV)>=24){
      o.fillStyle='#707070'; o.font=Math.round(Math.min(P,PV)*0.2)+'px Arial'; o.textAlign='left'; o.textBaseline='top';
      let n=1; for (let y=0;y<H;y+=PV) for (let x=0;x<W;x+=P) o.fillText(String(n++),x+3,y+2);
    }
    o.lineWidth=lw;
    o.strokeStyle='#4a4a4a'; o.beginPath(); o.moveTo(0,0); o.lineTo(W,H); o.moveTo(W,0); o.lineTo(0,H); o.stroke();
    o.strokeStyle='#999'; o.beginPath(); o.moveTo(0,cy); o.lineTo(W,cy); o.moveTo(cx,0); o.lineTo(cx,H); o.stroke();
    const r=Math.min(W,H)*0.44;
    o.strokeStyle='#fff'; o.beginPath(); o.arc(cx,cy,r,0,Math.PI*2); o.stroke();
    const a=Date.now()/1000*Math.PI;
    o.strokeStyle='#ff6a00'; o.lineWidth=lw*2; o.beginPath(); o.moveTo(cx,cy); o.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r); o.stroke();
    const bars=['#ffffff','#ffff00','#00ffff','#00ff00','#ff00ff','#ff0000','#0000ff','#000000'];
    const bx=Math.round(W*0.1), bw=W*0.8, by=Math.round(H*0.07), bh=Math.round(H*0.15);
    bars.forEach((c,i)=>{ o.fillStyle=c; o.fillRect(Math.round(bx+i*bw/8),by,Math.ceil(bw/8),bh); });
    const ry=Math.round(H*0.76), rh=Math.round(H*0.07), sh=Math.max(1,Math.round(H*0.035));
    ['#fff','#f00','#0f0','#00f'].forEach((c,i)=>{
      const g=o.createLinearGradient(bx,0,bx+bw,0); g.addColorStop(0,'#000'); g.addColorStop(1,c);
      o.fillStyle=g; o.fillRect(bx, i?ry+rh+(i-1)*sh:ry, bw, i?sh:rh);
    });
    const mw=W*0.56, mh=H*0.38, mx=cx-mw/2, my=cy-mh/2;
    o.fillStyle='#000'; o.fillRect(mx,my,mw,mh);
    o.strokeStyle='#ff6a00'; o.lineWidth=lw; o.strokeRect(mx,my,mw,mh);
    o.textAlign='center'; o.textBaseline='middle';
    fitFont('PIXELPULT',Math.round(mh*0.3),'900',mw*0.84); o.fillStyle='#f0a020'; o.fillText('PIXELPULT',cx,my+mh*0.3);
    if (S.event){ fitFont(S.event,Math.round(mh*0.15),'800',mw*0.92); o.fillStyle='#fff'; o.fillText(S.event,cx,my+mh*0.67); }
    const info=(S._rw||W)+' × '+(S._rh||H)+' px · Panel '+S.panel+(S.panelH&&S.panelH!==S.panel?'×'+S.panelH:'')+' px · '+Math.ceil((S._rw||W)/S.panel)+'×'+Math.ceil((S._rh||H)/(S.panelH||S.panel))+' Panels · '+new Date().toLocaleTimeString('de-DE');
    fitFont(info,Math.round(mh*0.09),'600',mw*0.92);
    o.fillStyle='#aaa'; o.fillText(info,cx,my+mh*0.86);
    o.strokeStyle='#fff'; o.lineWidth=1; o.strokeRect(0.5,0.5,W-1,H-1);
    const q=Math.max(3,Math.round(Math.min(W,H)*0.05));
    o.fillStyle='#f00'; o.fillRect(0,0,q,q); o.fillStyle='#0f0'; o.fillRect(W-q,0,q,q);
    o.fillStyle='#00f'; o.fillRect(0,H-q,q,q); o.fillStyle='#fff'; o.fillRect(W-q,H-q,q,q);
  }

  /* ---------- Bild zusammensetzen (Lite: Effekt → Post-FX → Strobo/Blitz → Überblendung → Helligkeit → Farbkorrektur) ---------- */
  function frame(S,au){
    const now=performance.now(), dt=Math.min(0.1,(now-last)/1000); last=now;
    size(S.resW,S.resH);
    const my=Array.isArray(S.myPal)&&S.myPal.length>=2?S.myPal:null, pk=S.pal+(S.pal===PALS.length&&my?':'+my.join(','):'');
    if (lp!==pk){ lut=buildLUT(S.pal===PALS.length&&my?my.concat([my[0]]):(PALS[S.pal]||PALS[0]).c); lp=pk; }
    tt+=dt*S.speed;
    const ms=Date.now(), bt=(ms-S.anchor)/(60000/S.bpm), ph=fr(bt);
    const E={dt, t:tt, pulse:Math.pow(1-ph,3), bi:Math.floor(bt), S, au};
    const key=S.test>0?'t'+S.test:'f'+S.fx+':'+S.pal;
    if (lastKey!==null && key!==lastKey && S.xfade>0){ sc.clearRect(0,0,W,H); sc.drawImage(X_ccUsed&&X_ccv.width===W&&X_ccv.height===H?X_ccv:out,0,0); fadeStart=now; fadeDur=S.xfade*1000; }
    lastKey=key;
    o.globalAlpha=1;
    if (S.test>0) testScreen(S);
    else {
      (FX[S.fx]||FX[0])(E);
      o.drawImage(buf,0,0);
      try{ postFx(S,E); }catch(e){}
      if (S.strobe && ms%(S.strobeP||90)<(S.strobeP||90)/3){ o.fillStyle='#fff'; o.fillRect(0,0,W,H); }
      if (ms<(S.flashUntil||0)){ o.fillStyle='rgba(255,255,255,'+((S.flashUntil-ms)/300).toFixed(3)+')'; o.fillRect(0,0,W,H); }
    }
    if (fadeDur>0){ const p=(now-fadeStart)/fadeDur; if (p<1){ o.globalAlpha=1-p; o.drawImage(snap,0,0); o.globalAlpha=1; } else fadeDur=0; }
    if (!(S.test>0)) try{ overlay(S,E); }catch(e){}
    if (S.blackout){ o.fillStyle='#000'; o.fillRect(0,0,W,H); }
    else if (S.bright<1){ o.fillStyle='rgba(0,0,0,'+(1-S.bright).toFixed(3)+')'; o.fillRect(0,0,W,H); }
    try{ colorCorr(S); }catch(e){ X_ccUsed=false; }
    if (S.wm) try{ drawWM(); }catch(e){}
    return E;
  }
  /* Eigenes Logo und Lauftext über dem Effekt */
  const IMG={src:'',img:null};
  function overlay(S,E){
    if (S.logoOn && S.logo){
      if (IMG.src!==S.logo){ IMG.src=S.logo; IMG.img=new Image(); IMG.img.src=S.logo; }
      const im=IMG.img;
      if (im && im.complete && im.naturalWidth){
        const u=Math.min(W,H), k=(S.logoSize||0.5)*(S.logoPulse?1+0.08*E.pulse:1);
        let h=u*k, w=h*im.naturalWidth/im.naturalHeight; if (w>W*0.96){ w=W*0.96; h=w*im.naturalHeight/im.naturalWidth; }
        const m=Math.round(u*0.05), pos=S.logoPos||'c';
        const x=pos==='c'?(W-w)/2:pos.indexOf('l')>=0?m:W-m-w, y=pos==='c'?(H-h)/2:pos.indexOf('t')>=0?m:H-m-h;
        o.save(); o.globalAlpha=1; o.imageSmoothingEnabled=true; o.drawImage(im,Math.round(x),Math.round(y),Math.round(w),Math.round(h)); o.restore();
      }
    }
    if (S.cdOn && S.cdEnd) drawCountdown(S,E);
    const t=(S.txt||'').trim();
    if (S.txtOn && t){
      const fs=Math.max(7,Math.round(H*(S.txtSize||0.22)));
      o.save(); o.globalAlpha=1; o.font='800 '+fs+'px "Segoe UI",system-ui,sans-serif'; o.textBaseline='middle';
      const tw=o.measureText(t).width, gap=fs*1.5, band=Math.round(fs*1.35), pos=S.txtPos||'b';
      const yc=pos==='t'?band/2:pos==='m'?H/2:H-band/2;
      if (S.txtBg){ o.globalAlpha=0.6; o.fillStyle='#000'; o.fillRect(0,Math.round(yc-band/2),W,band); o.globalAlpha=1; }
      o.fillStyle=S.txtCol||'#ffffff';
      if (tw<=W*0.9 && !S.txtScroll){ o.textAlign='center'; o.fillText(t,W/2,yc); }
      else { const v=(S.txtSpeed||1)*H*0.5, span=tw+gap, off=(performance.now()/1000*v)%span; o.textAlign='left';
        for (let x=((W-off)%span+span)%span-span; x<W; x+=span) o.fillText(t,Math.round(x),yc); }
      o.restore();
    }
  }
  /* Countdown: große Restzeit in der Mitte, bei 0 der Schlusstext */
  function drawCountdown(S,E){
    const left=S.cdEnd-Date.now(); let t, sub='';
    if (left>0){ const sec=Math.ceil(left/1000), h=Math.floor(sec/3600), m=Math.floor(sec/60)%60, s2=sec%60, p2=n=>String(n).padStart(2,'0');
      t=h>0?h+':'+p2(m)+':'+p2(s2):(m>0||sec>=60?m+':'+p2(s2):String(sec)); sub=(S.cdLabel||'').trim(); }
    else { t=(S.cdDone||'').trim(); if (!t || left<-60000) return; }
    o.save(); o.globalAlpha=1; o.textAlign='center'; o.textBaseline='middle';
    const big=left>0, last10=big&&left<=10000, k=last10?1+0.12*E.pulse:1;
    let fs=Math.round(H*(big?(sub?0.42:0.5):0.3)*k); const fam=(w)=>w+' '+fs+'px "Segoe UI",system-ui,sans-serif';
    o.font=fam(big?'800':'800'); let tw=o.measureText(t).width; if (tw>W*0.92){ fs=Math.max(7,Math.floor(fs*W*0.92/tw)); o.font=fam('800'); }
    const sfs=Math.max(7,Math.round(H*0.11)), yc=sub?H*0.56:H/2;
    o.shadowColor='rgba(0,0,0,0.85)'; o.shadowBlur=Math.max(2,fs*0.12);
    o.fillStyle=S.cdCol||'#ffffff'; o.fillText(t,W/2,yc);
    if (sub){ o.font='700 '+sfs+'px "Segoe UI",system-ui,sans-serif'; let sw=o.measureText(sub).width; if (sw>W*0.92){ o.font='700 '+Math.max(6,Math.floor(sfs*W*0.92/sw))+'px "Segoe UI",system-ui,sans-serif'; }
      o.fillText(sub,W/2,yc-fs*0.5-sfs*0.75); }
    o.restore();
  }
  /* Lite-Hinweis: nach 5 Stunden am Stück kleines PixelPult-Logo unten rechts */
  function drawWM(){
    const u=Math.min(W,H), s=Math.max(6,Math.round(u*0.11)), g=Math.max(1,Math.round(s/14)), c=(s-2*g)/3, m=Math.max(2,Math.round(u*0.04));
    const fs=Math.round(s*0.46), txt='PixelPult Lite', showT=fs>=7;
    o.save(); o.globalAlpha=1; o.font='600 '+fs+'px "Segoe UI",system-ui,sans-serif'; o.textBaseline='middle';
    const tw=showT?o.measureText(txt).width:0, gap=showT?Math.round(s*0.35):0, pad=Math.max(2,Math.round(s*0.22));
    const bw=s+gap+tw+pad*2, bh=s+pad*2, x=W-m-bw, y=H-m-bh;
    o.globalAlpha=0.55; o.fillStyle='#000'; o.fillRect(x,y,bw,bh); o.globalAlpha=0.9;
    for (let i=0;i<9;i++){ const cx=x+pad+(i%3)*(c+g), cy=y+pad+Math.floor(i/3)*(c+g); o.fillStyle=i%2===0?'#f39a1e':'rgba(255,255,255,0.35)'; o.fillRect(Math.round(cx),Math.round(cy),Math.max(1,Math.round(c)),Math.max(1,Math.round(c))); }
    if (showT){ o.fillStyle='#fff'; o.fillText(txt,x+pad+s+gap,y+bh/2+1); }
    o.restore();
  }
  return {frame};
}
