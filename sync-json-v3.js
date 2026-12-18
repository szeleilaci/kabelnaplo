"use strict";
(() => {
  // Sync a plain JSON file in a dedicated private GitHub repository; SHA-conditional writes.
  const NS="kabelnaplo.github.v3";
  const CFG=NS+".config", SESSION=NS+".session", META=NS+".meta";
  const read=(key,fallback=null)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
  const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
  const remove=key=>{try{localStorage.removeItem(key)}catch{}};
  const copy=list=>list.map(x=>normalize(x));
  const equal=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
  const sameRows=(a,b)=>equal([...a].sort((x,y)=>x.uid.localeCompare(y.uid)),[...b].sort((x,y)=>x.uid.localeCompare(y.uid)));
  const byUID=list=>new Map(list.map(r=>[r.uid,r]));
  function mergeRows(base,local,remote,prefer=null){
    const bm=byUID(base), lm=byUID(local), rm=byUID(remote), conflicts=[], out=[];
    const ids=new Set([...rm.keys(),...lm.keys(),...bm.keys()]);
    const choose=(a,b)=>prefer==="remote"?b:a;
    for(const id of ids){
      const b=bm.get(id), l=lm.get(id), r=rm.get(id);
      let result;
      if(equal(l,r)) result=l;
      else if(equal(l,b)) result=r;
      else if(equal(r,b)) result=l;
      else if(l&&r&&b){
        result={};
        for(const field of Object.keys(b)){
          if(equal(l[field],r[field]))result[field]=l[field];
          else if(equal(l[field],b[field]))result[field]=r[field];
          else if(equal(r[field],b[field]))result[field]=l[field];
          else {conflicts.push((l.id||r.id)+": "+field);result[field]=choose(l[field],r[field]);}
        }
      } else {
        conflicts.push((l?.id||r?.id||b?.id||id)+": eltérő hozzáadás / törlés");
        result=choose(l,r);
      }
      if(result)out.push(result);
    }
    const seen=new Map(), rejected=new Set();
    for(const item of out){
      const k=item.id.toLocaleLowerCase("hu"), old=seen.get(k);
      if(!old){seen.set(k,item);continue}
      conflicts.push("Ismétlődő kábelazonosító: "+item.id);
      if(prefer){
        const map=prefer==="remote"?rm:lm;
        const matches=x=>map.get(x.uid)?.id?.toLocaleLowerCase("hu")===k;
        if(!matches(old)&&matches(item)){rejected.add(old.uid);seen.set(k,item)}
        else rejected.add(item.uid);
      }
    }
    return {rows:out.filter(x=>!rejected.has(x.uid)),conflicts:[...new Set(conflicts)]};
  }
  let config=read(CFG,{}), session=read(SESSION), meta=read(META), conflict=null;
  try{session=JSON.parse(sessionStorage.getItem(SESSION))||session}catch{}
  let busy=false, suspended=false, timer=null, pending=false, resolving=null, lastSync=null, authBusy=false;
  const FILENAME="kabelnaplo.json";
  function validConfig(repo,token){
    const value=repo.trim().replace(/^https:\/\/github\.com\//i,"").replace(/\/$/,"").replace(/\.git$/i,"");
    const match=value.match(/^([a-zA-Z0-9][a-zA-Z0-9-]{0,38})\/([A-Za-z0-9_.-]{1,100})$/);
    if(!match||match[2]==="."||match[2]==="..")throw Error("A repositoryt tulajdonos/repository alakban add meg.");
    token=token.trim();
    if(!/^github_pat_[A-Za-z0-9_]+$/.test(token))throw Error("Fine-grained tokent adj meg (github_pat_…); klasszikus, teljes hozzáférésű token nem használható.");
    return {repo:match[1]+"/"+match[2],token};
  }
  function owner(s=session,c=config){return c?.repo&&c?.branch?("github:"+c.repo.toLowerCase()+"|"+c.branch+"|"+FILENAME):null}
  function showState(title,message,kind=""){
    $("syncTitle").textContent=title;$("syncMessage").textContent=message;
    $("syncBar").classList.toggle("error",kind==="error");
    $("syncNowBtn").textContent=conflict?"Ütközés feloldása":session?"Szinkronizálás":"Beállítás";
    $("syncNowBtn").disabled=busy||authBusy;
    $("forceSync").disabled=busy||authBusy;$("logoutBtn").disabled=busy||authBusy;
  }
  function endpoint(cfg=config){return "/repos/"+cfg.repo.split("/").map(encodeURIComponent).join("/")}
  async function request(path,opts={},token=session?.token){
    if(!token)throw Error("Kapcsolódj a GitHubhoz.");
    const headers={Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28",Authorization:"Bearer "+token};
    if(opts.body)headers["Content-Type"]="application/json";
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch("https://api.github.com"+path,{...opts,headers,cache:"no-store",signal:controller.signal});
      const raw=await response.text();let data=null;try{data=raw?JSON.parse(raw):null}catch{}
      if(!response.ok){
        const err=Error(String(data?.message||("GitHub HTTP "+response.status)).slice(0,200));
        err.status=response.status;throw err;
      }return data;
    }finally{clearTimeout(timeout)}
  }
  async function checkPrivate(cfg=config,token=session?.token){
    const data=await request(endpoint(cfg),{},token);
    if(data?.private!==true)throw Error("Adatokat csak PRIVÁT GitHub-repositoryba mentünk. Ellenőrizd a repository láthatóságát.");
    if(data.archived||data.disabled)throw Error("A repository archivált vagy letiltott.");
    if(typeof data.default_branch!=="string"||!data.default_branch)throw Error("Hozz létre egy kezdeti commitot (pl. README) a privát repositoryban.");
    return {repo:data.full_name||cfg.repo,branch:data.default_branch};
  }
  function toBase64(text){
    const bytes=new TextEncoder().encode(text);let binary="";
    for(let i=0;i<bytes.length;i+=0x4000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x4000));
    return btoa(binary);
  }
  function fromBase64(encoded){
    const bin=atob(encoded.replace(/\s/g,"")),bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));
    return new TextDecoder("utf-8",{fatal:true}).decode(bytes);
  }
  function filePath(){return endpoint()+"/contents/"+FILENAME}
  async function getRemote(){
    const verified=await checkPrivate();
    if(verified.branch!==config.branch||verified.repo.toLowerCase()!==config.repo.toLowerCase())throw Error("A repository vagy alapértelmezett ága megváltozott. Ellenőrizd és kapcsolódj újra.");
    let data;
    try{data=await request(filePath()+"?ref="+encodeURIComponent(config.branch))}
    catch(e){if(e.status===404){if(meta?.owner===owner()&&meta.revision)throw Error("A távoli JSON-fájl eltűnt. Állítsd vissza a GitHub előzményeiből, a helyi adatokat megtartjuk.");return null}throw e}
    if(data?.type!=="file"||data.encoding!=="base64"||typeof data.content!=="string"||typeof data.sha!=="string")throw Error("A távoli fájl nem olvasható (vagy túl nagy). Nem írjuk felül.");
    let decoded;
    try{decoded=validated(JSON.parse(fromBase64(data.content)))}catch(e){throw Error("A távoli JSON érvénytelen. A program nem írja felül. "+e.message)}
    return {revision:data.sha,rows:decoded};
  }
  async function putRemote(list,remote){
    // Re-check privacy immediately before writes; never upload to a public repo.
    const verified=await checkPrivate();
    if(verified.branch!==config.branch||verified.repo.toLowerCase()!==config.repo.toLowerCase())throw Error("A repository beállításai megváltoztak.");
    const data={message:"Kábelnapló – automatikus JSON mentés",content:toBase64(JSON.stringify({version:1,rows:list},null,2)+"\n"),branch:config.branch};
    if(remote)data.sha=remote.revision;
    try{
      const result=await request(filePath(),{method:"PUT",body:JSON.stringify(data)});
      if(typeof result?.content?.sha!=="string")throw Error("A GitHub nem adott vissza fájlverziót. A következő szinkron újra ellenőrzi.");
      return {revision:result.content.sha,rows:copy(list)};
    }catch(e){if(e.status===409||(e.status===422&&/sha|already exists/i.test(e.message)))return null;throw e}
  }
  function forgetToken(){
    session=null;remove(SESSION);
    try{sessionStorage.removeItem(SESSION)}catch{}
  }
  function storeToken(s,remember){
    forgetToken();session=s;
    try{sessionStorage.setItem(SESSION,JSON.stringify(s))}catch{}
    if(remember&&!write(SESSION,s))toast("A token nem menthető tartósan ezen az eszközön.");
  }
  function getBase(){
    try{return meta?.owner===owner()?validated({version:1,rows:meta.base}):[]}
    catch{return []}
  }
  function displayConflict(base,local,remote,items){
    conflict={base:copy(base),local:copy(local),remote:copy(remote?.rows||[]),revision:remote?.revision??0,items};
    const list=$("conflictItems");list.replaceChildren();items.slice(0,40).forEach(item=>list.append(el("li","",item)));
    if(items.length>40)list.append(el("li","","… további "+(items.length-40)+" eltérés"));
    showState("Egyeztetés szükséges","Mindkét eszközön változott ugyanaz az adat. Válassz változatot.","error");
  }
  function persistIncoming(merged,committed){
    suspended=true;try{rows=copy(merged);save();renderAll()}finally{suspended=false}
    if(!storageOK){showState("Helyi mentési hiba","A GitHub-verzió megmaradt, de exportálj JSON-mentést.","error");return false}
    meta={owner:owner(),revision:committed.revision,base:copy(committed.rows)};
    if(!write(META,meta))toast("Szinkronmetaadat nem menthető. Exportálj biztonsági másolatot.");
    return true;
  }
  function connectedState(){
    if(!session){showState("Csak helyi mentés","Kapcsolj egy privát GitHub-repositoryt a JSON szinkronizálásához.");return}
    if(conflict){showState("Egyeztetés szükséges","Mindkét eszközön változott ugyanaz az adat.","error");return}
    if(!navigator.onLine){showState("Offline mód","A helyi változások megmaradnak; online állapotban újrapróbáljuk.","error");return}
    if(busy){showState("Szinkronizálás…","A helyi lista eközben használható.");return}
    if(!sameRows(rows,getBase())){showState("Helyben mentve","GitHubra küldésre váró változások.");return}
    showState("Szinkronizálva",lastSync?"Utolsó sikeres szinkron: "+lastSync.toLocaleTimeString("hu-HU",{hour:"2-digit",minute:"2-digit"}):"A GitHub JSON és az eszköz adatai megegyeznek.");
  }
  async function synchronize(){
    if(!session||authBusy||(conflict&&!resolving))return;
    if($("editor").open){connectedState();return;}
    if(!navigator.onLine){connectedState();return}
    if(busy){pending=true;return}
    busy=true;pending=false;let succeeded=false;connectedState();
    try{
      // Do not accidentally upload a list associated with a different account.
      if(meta?.owner&&meta.owner!==owner()&&rows.length)throw Error("Ez a helyi lista másik repositoryhoz tartozik. Exportáld, majd használd az eredeti adattárolót.");
      for(let attempt=0;attempt<4;attempt++){
        const remote=await getRemote();
        if($("editor").open)return;
        const snapshot=copy(rows),base=remote?getBase():[];
        let decision=null;
        if(resolving){
          // A user decision is valid only for the remote revision they reviewed.
          if(resolving.revision===(remote?.revision??0))decision=resolving.prefer;
          resolving=null;
        }
        const merged=mergeRows(base,snapshot,remote?.rows||[],decision);
        if(merged.conflicts.length&&!decision){displayConflict(base,snapshot,remote,merged.conflicts);return}
        let result=remote;
        if(!remote||!sameRows(merged.rows,remote.rows))result=await putRemote(merged.rows,remote);
        if(!result)continue; // Another device wrote first: fetch and merge again.
        if($("editor").open)return; // Reconcile on close, not while a form is being edited.
        // Changes made while the network request was running must not be overwritten.
        const live=copy(rows),after=mergeRows(snapshot,live,result.rows);
        if(after.conflicts.length){
          const retry=mergeRows(base,live,result.rows);
          displayConflict(base,live,result,retry.conflicts.length?retry.conflicts:after.conflicts);return;
        }
        conflict=null;
        if(!persistIncoming(after.rows,result))return;
        lastSync=new Date();succeeded=true;
        if(!sameRows(after.rows,result.rows))pending=true;
        return;
      }
      throw Error("Több eszköz egyszerre mentett. Újrapróbáljuk.");
    }catch(e){
      if(e.status===401){forgetToken();showState("A token lejárt vagy érvénytelen","Kapcsolódj új token használatával. A helyi adatokat megtartjuk.","error");}
      else if(!session)showState("Új kapcsolódás szükséges",e.message,"error");
      else showState("Helyben mentve – szinkron vár",e.name==="AbortError"?"A kapcsolat időtúllépést jelzett. Automatikusan újrapróbáljuk.":e.message,"error");
      return;
    }finally{
      busy=false;$("syncNowBtn").disabled=false;$("forceSync").disabled=false;$("logoutBtn").disabled=false;
      if(succeeded&&!conflict)connectedState();
      if(pending&&!conflict)schedule(1000);
    }
  }
  function schedule(delay=2500){if(!session||suspended)return;clearTimeout(timer);timer=setTimeout(()=>{if(conflict&&!resolving)return;synchronize()},delay)}
  function changed(){if(suspended)return;if(conflict){connectedState();return}if(busy)pending=true;else{connectedState();schedule()}}
  window.kabelSync={changed};
  function openCloud(){
    $("cloudError").textContent="";
    $("cloudLogin").classList.toggle("hidden",!!session);$("cloudLoggedIn").classList.toggle("hidden",!session);
    $("cloudAccount").textContent=session?config.repo+" / "+config.branch+" / "+FILENAME:"";
    $("cloudRepo").value=config?.repo||"";$("cloudToken").value="";$("cloudRemember").checked=false;
    $("cloudDialog").showModal();
  }
  function openConflict(){if(conflict&&!$("conflictDialog").open)$("conflictDialog").showModal()}
  $("cloudBtn").onclick=openCloud;
  $("syncNowBtn").onclick=()=>conflict?openConflict():session?synchronize():openCloud();
  $("closeCloud").onclick=()=>$("cloudDialog").close();
  $("closeConflict").onclick=()=>$("conflictDialog").close();
  $("forceSync").onclick=()=>{$("cloudDialog").close();if(conflict)openConflict();else synchronize()};
  $("cloudLogin").onsubmit=async e=>{
    e.preventDefault();if(authBusy)return;authBusy=true;$("loginBtn").disabled=true;$("cloudError").textContent="";
    try{
      const cfg=validConfig($("cloudRepo").value,$("cloudToken").value);
      const verified=await checkPrivate(cfg,cfg.token);
      if(meta?.owner&&meta.owner!==owner(null,verified)&&rows.length)throw Error("A helyi lista másik repositoryhoz tartozik. Az eredeti adattárolót használd; az adatokat nem küldjük váratlanul másik helyre.");
      if(meta?.owner!==owner(null,verified)){meta=null;remove(META)}
      config=verified;write(CFG,config);storeToken({repo:config.repo,token:cfg.token},$("cloudRemember").checked);
      $("cloudToken").value="";$("cloudDialog").close();toast("GitHub-kapcsolat létrejött.");
    }catch(err){$("cloudError").textContent=err.message==="Failed to fetch"?"Nem érhető el a GitHub. Ellenőrizd az internetkapcsolatot.":err.message}
    finally{authBusy=false;$("loginBtn").disabled=false;if(session)synchronize()}
  };
  $("logoutBtn").onclick=()=>{
    if(busy||authBusy||!session)return;
    if(!confirm("Leválasztod a GitHubot? A helyi lista és a távoli JSON is megmarad."))return;
    forgetToken();conflict=null;resolving=null;$("cloudDialog").close();connectedState();
  };
  $("saveConflictBackup").onclick=()=>{
    if(!conflict)return;
    download("kabelnaplo-utkozes.json",JSON.stringify({local:{version:1,rows:copy(rows)},remote:{version:1,rows:conflict.remote}},null,2),"application/json");
  };
  function resolve(prefer){if(!conflict)return;if(!confirm("A vitás mezőkben a "+(prefer==="local"?"helyi":"felhőben lévő")+" változat marad meg. A többi, nem ütköző változás megmarad. Folytatod?"))return;resolving={revision:conflict.revision,prefer};conflict=null;$("conflictDialog").close();synchronize()}
  $("keepLocal").onclick=()=>resolve("local");$("keepRemote").onclick=()=>resolve("remote");
  if(session?.repo?.toLowerCase()!==config?.repo?.toLowerCase())forgetToken();
  try{if(session)validConfig(config.repo,session.token)}catch{forgetToken()}
  $("editor").addEventListener("close",()=>schedule(200));
  window.addEventListener("online",()=>{connectedState();schedule(100)});
  window.addEventListener("offline",connectedState);
  window.addEventListener("focus",()=>schedule(200));
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)schedule(100)});
  setInterval(()=>{if(!document.hidden&&session&&!conflict)synchronize()},20000);
  connectedState();if(session)schedule(100);
  if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./sw.js").catch(e=>console.warn("Offline alkalmazáshéj nem települt",e));
  // Pure merge helper exposed only to the non-networked automated test.
  if(window.__KABELNAPLO_TEST__)window.__KABELNAPLO_TEST__.mergeRows=mergeRows;
})();
