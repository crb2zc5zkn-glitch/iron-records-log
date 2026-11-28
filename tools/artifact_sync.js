
/* ================= artifact build: sync through the artifact database (replaces Supabase) =================
   State is split into chunks of 120k characters because one database document holds at most 256 KiB. */
const AD={col:null,meta:null,dev:"",busy:false,again:false,t:null,lastT:0};
function scheduleSync(ms){ if(!AD.col) return; clearTimeout(AD.t); AD.t=setTimeout(adSync,ms||1500); }
function paintSync(){
  const dot=$("#syncdot"), stat=$("#syncstat");
  const short={syncing:"☁ syncing…",ok:"☁ synced",offline:"☁ offline",err:"☁ sync problem",idle:"☁"}[sync.status]||"";
  if(dot) dot.textContent=AD.col?" · "+short:"";
  if(stat) stat.textContent=statusLine();
}
function syncCardHTML(){
  return `<div class="sect disp">Sync</div><div class="card">
    <div style="font-size:14px">${AD.col?"Your log is saved to your Claude account and shared with every device where you open this page.":"Cloud saving is not available in this view, so your data is kept on this device only."}</div>
    <div class="hint" id="syncstat">${esc(statusLine())}</div>
    ${AD.col?'<div class="formline" style="margin-top:10px"><button class="btn primary" id="syncnow">Sync now</button></div>':""}
  </div>`;
}
function wireSync(v){ const b=v.querySelector("#syncnow"); if(b) b.addEventListener("click",()=>{ AD.again=false; adSync(); }); }
async function adRead(){
  const m=await AD.meta.get(); if(!m.exists) return null;
  const md=m.data()||{}, parts=[];
  for(let i=0;i<(md.n||0);i++){ const c=await AD.col.doc("il-c"+i).get(); if(!c.exists) return null; parts.push(c.data().s); }
  return JSON.parse(parts.join(""));
}
async function adWrite(doc){
  const json=JSON.stringify(doc), CH=120000, n=Math.max(1,Math.ceil(json.length/CH));
  for(let i=0;i<n;i++) await AD.col.doc("il-c"+i).set({s:json.slice(i*CH,(i+1)*CH)});
  AD.lastT=Date.now(); await AD.meta.set({n,len:json.length,t:AD.lastT,dev:AD.dev});
}
async function adSync(){
  if(!AD.col) return;
  if(AD.busy){ AD.again=true; return; }
  if(entry){ scheduleSync(8000); return; }
  AD.busy=true; setSync("syncing");
  try{
    const remote=await adRead(); let doc=exportDoc();
    if(remote){ const merged=mergeDocs(doc,remote); if(contentHash(merged)!==contentHash(doc)){ applyDoc(merged); doc=exportDoc(); } }
    if(!remote||contentHash(remote)!==contentHash(doc)) await adWrite(doc);
    sync.lastSync=Date.now(); setSync("ok");
  }catch(e){
    if(e&&e.code==="revoked"){ AD.col=null; setSync("err","access removed"); }
    else if(e&&e.code==="quota_exceeded") setSync("err","storage is full");
    else { setSync("err",(e&&e.message)||"could not reach the database"); scheduleSync(30000); }
  }
  finally{ AD.busy=false; if(AD.again){ AD.again=false; scheduleSync(1500); } }
}
async function adInit(){
  try{
    const cl=window.claude; if(!cl||!cl.use) return;
    const db=await cl.use("db"), user=await cl.use("user"); if(!db||!user) return;
    const id=await user.id(); if(!id) return;
    AD.col=db.collection("data/users/"+id); AD.meta=AD.col.doc("il-meta"); AD.dev=Math.random().toString(36).slice(2);
    paintSync();
    AD.meta.onSnapshot(snap=>{ if(!snap.exists) return; const md=snap.data()||{}; if(md.dev===AD.dev) return; scheduleSync(400); },e=>{ if(e&&e.code==="revoked"){ AD.col=null; setSync("err","access removed"); } });
    try{ /* first run on this artifact: carry over what the old Macro Tracker saved (profile and diary; its short food list is skipped) */
      const hasNew=(await AD.meta.get()).exists;
      if(!hasNew&&!Food.has(state.food)){ const old=await AD.col.doc("state").get(); if(old.exists){ const d=Object.assign({},old.data()); delete d.foods; const r=Food.importLegacy(JSON.stringify(d)); if(!r.err){ save(); render(); toast("Brought over your Macro Tracker data"); } } }
    }catch(e){}
    await adSync();
    document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible") scheduleSync(400); });
  }catch(e){ setSync("err",(e&&e.message)||"cloud saving unavailable"); }
}
function initSync(){ paintSync(); adInit(); }
