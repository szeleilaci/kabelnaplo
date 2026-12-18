const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
class Element{
constructor(){this.children=[];this.value='';this.textContent='';this.dataset={};this.style={setProperty(){}};this._classes=new Set();this.classList={toggle:(k,v)=>(v===undefined?(this._classes.has(k)?(this._classes.delete(k),false):(this._classes.add(k),true)):(v?this._classes.add(k):this._classes.delete(k),v)),add:k=>this._classes.add(k),remove:k=>this._classes.delete(k)};}
append(...nodes){this.children.push(...nodes)}replaceChildren(){this.children=[]}setAttribute(){}get options(){return this.children}focus(){}showModal(){this.open=true}close(){this.open=false}setCustomValidity(v){this.validityMessage=v}reportValidity(){}click(){return this.onclick?.()}remove(){}addEventListener(){}
}
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const main=html.match(/<script>([\s\S]*?)<\/script>/)[1],sync=fs.readFileSync(path.join(root,'sync-json-v3.js'),'utf8');
let cloud=null,requests=0,injectRace=false,privateRepo=true,badJSON=false,invalidToken=false,writes=0,sequence=0;
const res=(status,body)=>({ok:status>=200&&status<300,status,text:async()=>JSON.stringify(body)});
const newSHA=()=>String(++sequence).padStart(40,'0');
async function fetchMock(url,opts){
 requests++;assert.match(url,/^https:\/\/api.github.com\/repos\/test\/data/);
 assert.equal(opts.headers.Authorization,'Bearer github_pat_test');
 if(invalidToken)return res(401,{message:'Bad credentials'});
 if(!url.includes('/contents/'))return res(200,{private:privateRepo,default_branch:'main',full_name:'test/data'});
 if(opts.method==='PUT'){
   writes++;const x=JSON.parse(opts.body);
   if(injectRace){injectRace=false;cloud.sha=newSHA();cloud.document.rows[0].room='Másik helyiség';return res(409,{message:'SHA mismatch'})}
   if(cloud&&cloud.sha!==x.sha)return res(409,{message:'SHA mismatch'});
   if(!cloud&&x.sha)return res(409,{message:'SHA mismatch'});
   cloud={sha:newSHA(),document:JSON.parse(Buffer.from(x.content,'base64').toString('utf8'))};
   assert.equal(x.branch,'main');
   return res(200,{content:{sha:cloud.sha}})
 }
 return cloud?res(200,{type:'file',encoding:'base64',sha:cloud.sha,content:Buffer.from(badJSON?'not a JSON':JSON.stringify(cloud.document),'utf8').toString('base64')}):res(404,{message:'Not Found'})
}
function makeDevice(seed=[]){
 const ids=new Map(),storage=new Map(),sessionStore=new Map(),doc={getElementById(id){if(!ids.has(id))ids.set(id,new Element());return ids.get(id)},createElement(){return new Element()},createTextNode(t){return t},querySelectorAll(){return[]},addEventListener(){},body:new Element(),hidden:false};
 const win={addEventListener(){},KABELNAPLO_CONFIG:{},__KABELNAPLO_TEST__:{}};
 const nav={onLine:true};
 const ctx=vm.createContext({document:doc,window:win,navigator:nav,location:{protocol:'http:'},console,Intl,Math,Date,JSON,Number,Array,String,Object,Map,Set,crypto:globalThis.crypto,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},sessionStorage:{getItem:k=>sessionStore.get(k)??null,setItem:(k,v)=>sessionStore.set(k,v),removeItem:k=>sessionStore.delete(k)},TextEncoder,TextDecoder,btoa,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,confirm:()=>true,alert:m=>{throw Error(m)},URL,Blob,AbortController,atob,fetch:fetchMock,assert});
 vm.runInContext(main,ctx);
 ctx.seed=seed;vm.runInContext('rows=seed.map(normalize);save()',ctx);
 vm.runInContext(sync,ctx);
 return {ctx,nav,win,storage,run:code=>vm.runInContext(code,ctx),click:id=>vm.runInContext('$("'+id+'").onclick()',ctx)};
}
const settle=()=>new Promise(r=>setImmediate(r));
async function login(dev){
 await dev.run(`$("cloudRepo").value="test/data";$("cloudToken").value="github_pat_test";$("cloudRemember").checked=false;$("cloudLogin").onsubmit({preventDefault(){}})`);
 await settle();await settle();
}
(async()=>{
 const row={uid:'one',id:'A01-01',category:'lighting',room:'Háló',from:'Elosztótábla',to:'Kapcsoló',status:0,planned:12};
 const pc=makeDevice([row]),phone=makeDevice();
 await login(pc);assert.equal(cloud.document.rows.length,1);assert.equal(writes,1);
 await login(phone);assert.equal(phone.run('rows.length'),1);
 assert.ok(!JSON.stringify([...pc.storage.values()]).includes('github_pat_test'));
 // Independent edits made while phone is offline: both must remain.
 phone.nav.onLine=false;phone.run('rows[0].status=2;save()');const before=requests;await phone.click('syncNowBtn');assert.equal(requests,before);
 pc.run('rows[0].notes="PC megjegyzés";save()');await pc.click('syncNowBtn');
 phone.nav.onLine=true;await phone.click('syncNowBtn');
 assert.equal(cloud.document.rows[0].status,2);assert.equal(cloud.document.rows[0].notes,'PC megjegyzés');
 await pc.click('syncNowBtn');assert.equal(pc.run('rows[0].status'),2);
 // Simultaneous changes to same field: no blind overwrite.
 pc.run('rows[0].status=3;save()');phone.run('rows[0].status=4;save()');await pc.click('syncNowBtn');
 await phone.click('syncNowBtn');assert.equal(cloud.document.rows[0].status,3);assert.equal(phone.run('rows[0].status'),4);assert.match(phone.run('$("syncTitle").textContent'),/Egyeztetés/);
 phone.click('keepLocal');await settle();await settle();assert.equal(cloud.document.rows[0].status,4);
 // CAS race: another writer changes room between GET and PATCH.
 await pc.click('syncNowBtn');pc.run('rows[0].notes="Új megjegyzés";save()');injectRace=true;await pc.click('syncNowBtn');
 assert.equal(cloud.document.rows[0].notes,'Új megjegyzés');assert.equal(cloud.document.rows[0].room,'Másik helyiség');
 // Different devices add distinct rows (same circuit, nonduplicate IDs).
 await phone.click('syncNowBtn');pc.run('rows.push(normalize({uid:"two",id:"A01-02",room:"Háló",from:"Kapcsoló",to:"Lámpa 1"}));save()');phone.run('rows.push(normalize({uid:"three",id:"A02-01",room:"Konyha",from:"Elosztótábla",to:"Dugalj"}));save()');
 await pc.click('syncNowBtn');await phone.click('syncNowBtn');assert.equal(cloud.document.rows.length,3);
 // Pure helper: deletion+edit conflict and duplicates.
 const merge=pc.win.__KABELNAPLO_TEST__.mergeRows;
 let m=merge([row],[],[{...row,notes:'remote'}]);assert.ok(m.conflicts.length);
 m=merge([], [{...row,uid:'left'}],[{...row,uid:'right'}]);assert.ok(m.conflicts.length);
 m=merge([], [{...row,uid:'left'}],[{...row,uid:'right'}],'remote');assert.equal(m.rows.length,1);assert.equal(m.rows[0].uid,'right');
 assert.equal(phone.run('$("totalCount").textContent'),'3');
 // No writes on unchanged data or while remote file is corrupt/public.
 const count=writes;await phone.click('syncNowBtn');assert.equal(writes,count);
 badJSON=true;phone.run('rows[0].notes="Helyi új";save()');await phone.click('syncNowBtn');assert.equal(writes,count);assert.match(phone.run('$("syncMessage").textContent'),/JSON érvénytelen/);
 badJSON=false;privateRepo=false;await phone.click('syncNowBtn');assert.equal(writes,count);assert.match(phone.run('$("syncMessage").textContent'),/PRIVÁT/);
 privateRepo=true;await phone.click('syncNowBtn');assert.equal(cloud.document.rows[0].notes,'Helyi új');
 const beforeToken=writes;invalidToken=true;phone.run('rows[0].notes="Offline módosítás";save()');await phone.click('syncNowBtn');assert.equal(writes,beforeToken);assert.equal(phone.run('rows[0].notes'),'Offline módosítás');
 invalidToken=false;
 console.log('PASS: private GitHub JSON adapter, upload, download, offline save, merge, SHA conflict retry, concurrent additions, invalid JSON/public repo refusal, expired token retention, no redundant commits, token not saved persistently by default.');
})().catch(err=>{console.error(err);process.exit(1)});
