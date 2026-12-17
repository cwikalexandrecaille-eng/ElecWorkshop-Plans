/* ElecWork Plan — static GitHub Pages edition. No privileged key in this file. */
(()=>{'use strict';
const cfg=window.EW_CONFIG||{}, app=document.getElementById('app'), sessionBar=document.getElementById('session');
const configured=cfg.supabaseUrl&&!cfg.supabaseUrl.includes('REMPLACER')&&cfg.supabaseAnonKey&&!cfg.supabaseAnonKey.includes('REMPLACER');
const roleNames={cableur:'Atelier',terrain:'Chantier',referent:'Référent'};
const urlParams=new URLSearchParams(location.search);
const clientPage=urlParams.get('client')==='1';
const professionalEntry=urlParams.get('pro')==='1'&&!clientPage;
const viewNonce=urlParams.get('ew-view');
const roleContext=!clientPage&&window.parent!==window&&/^[a-f0-9-]{36}$/i.test(viewNonce||'');
let profileDialog=null;
function createPublicClient(){
 return configured&&window.supabase?window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey,{
  auth:{storageKey:'ew-public-reader-v1',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
 }):null;
}
const sb=clientPage?createPublicClient():roleContext?createRoleClient():configured&&window.supabase?window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey):null;
if(roleContext)document.documentElement.classList.add('ew-role-context');
let currentUser=null, profile=null, tab='home', data={clients:[],end_clients:[],affairs:[],cabinets:[],documents:[],profiles:[],notifications:[],reports:[],annotations:[],correction_requests:[]}, selectedCabinet=null, recycleBin=[], lastTouch=Date.now(), activityWasSet=false;
const $=(s,scope=document)=>scope.querySelector(s), $$=(s,scope=document)=>[...scope.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const uuid=()=>crypto.randomUUID(), short=v=>String(v||'').slice(0,8), fmt=v=>v?new Date(v).toLocaleString('fr-FR'):'—';
function alertBox(msg,bad=false){const e=document.createElement('div');e.className=bad?'error':'success';e.textContent=msg;app.prepend(e);setTimeout(()=>e.remove(),8500)}
function error(e){console.error(e);alertBox(e?.message||String(e),true)}
const drawingPageSizes={annotations:25,correction_requests:3};
const rowVersion=Symbol('serverVersion');
let drawingOwner=null;
async function q(table,signal,scope){
 if(!roleContext&&drawingPageSizes[table])return drawingRows(table,scope);
 const query=sb.from(table).select('*');
 const r=await (signal?query.abortSignal(signal):query);
 if(r.error)throw r.error;
 return r.data||[];
}
async function batches(table,size,ids){
 const rows=[];
 let lastId;
 for(;;){
  let query=sb.from(table).select('*').order('id').limit(size).abortSignal(AbortSignal.timeout(12000));
  if(ids)query=query.in('id',ids);
  if(lastId)query=query.gt('id',lastId);
  const {data:batch,error:failure}=await query;
  if(failure)throw failure;
  rows.push(...batch);
  if(ids||batch.length<size)return rows;
  lastId=batch.at(-1).id;
 }
}
// Reuse only rows still visible under RLS, for the same account and tuple version.
// Missing or changed rows are fetched in bounded batches. Never persist this cache.
async function drawingRows(table,scope){
 const owner=currentUser?.id,notes=table==='annotations',size=drawingPageSizes[table];
 const cached=new Map(drawingOwner===owner?data[table].map(row=>[row.id,row]):[]);
 const index=await batches(notes?'ew_note_index':'ew_request_index',500);
 const result=new Map(),missing=[];
 for(const meta of index){
  const old=cached.get(meta.id);
  if(old&&old[rowVersion]&&old[rowVersion]===meta.row_version){result.set(meta.id,old);continue}
  // Completed requests determine which drawings the offline viewer must hide.
  if(!scope||scope.has(meta.document_id)||(!notes&&meta.status==='done'))missing.push(meta);
  else if(!notes){const {row_version,...header}=meta;result.set(meta.id,header)}
 }
 for(let i=0;i<missing.length;i+=size){
  if(currentUser?.id!==owner)throw Error('Compte modifié.');
  const chunk=missing.slice(i,i+size);
  const rows=await batches(table,size,chunk.map(r=>r.id));
  for(const row of rows){
   const copy=Object.defineProperty({...row},rowVersion,{value:chunk.find(r=>r.id===row.id)?.row_version});
   result.set(row.id,copy);
  }
 }
 if(currentUser?.id!==owner)throw Error('Compte modifié.');
 return index.map(r=>result.get(r.id)).filter(Boolean);
}
async function loadPlanRequests(documentId){
 data.correction_requests=await q('correction_requests',null,new Set([documentId]));
}
async function completeDrawings(){
 const [annotations,correction_requests]=await Promise.all([q('annotations'),q('correction_requests')]);
 const ids=new Set(data.documents.map(d=>d.id));
 return {annotations:annotations.filter(n=>ids.has(n.document_id)),correction_requests};
}
async function add(table,value){const r=await sb.from(table).insert(value).select().single();if(r.error)throw r.error;return r.data}
async function update(table,value,id){const r=await sb.from(table).update(value).eq('id',id).select().single();if(r.error)throw r.error;return r.data}
const accountRoles={referent:'Référent',cableur:'Atelier',terrain:'Chantier'};
const permissionLabels={
 folders:'Créer les clients, affaires et armoires',
 upload:'Importer des PDF en brouillon',
 annotate:'Annoter les schémas',
 send:'Envoyer les corrections et les signalements',
 review:'Traiter les demandes affectées à ce compte'
};
const accountDefaults={
 referent:['annotate','send','review'],
 cableur:['folders','upload','annotate','send'],
 terrain:['annotate','send']
};
const deviceModeKey='ew-personal-device', activityKey='ew-last-activity';
const idleLimit=15*60*1000;
let personalDevice=false, expiring=false;
try{personalDevice=!roleContext&&localStorage.getItem(deviceModeKey)==='true'}catch(_){}
async function storeDeviceMode(value){
 if(roleContext)return;
 if(!value)await window.EW_PUSH?.disable();
 try{localStorage.setItem(deviceModeKey,String(value))}catch(_){
  throw Error('Ce navigateur ne peut pas mémoriser le choix de l’appareil.');
 }
 personalDevice=value;recordActivity();
}
async function signOutDevice(){
 if(roleContext)return {error:null};
 drawingOwner=null;
 profileDialog?.close();
 window.EW_OFFLINE?.logout();
 await window.EW_PUSH?.disable().catch(err=>console.error(err));
 return sb.auth.signOut({scope:'local'});
}
function recordActivity(){
 lastTouch=Date.now();
 try{localStorage.setItem(activityKey,String(lastTouch))}catch(_){}
}
function savedActivity(){
 try{const value=Number(localStorage.getItem(activityKey));return value>0?value:0}catch(_){return 0}
}
async function checkInactivity(){
 if(!currentUser||personalDevice||expiring||Date.now()-lastTouch<idleLimit)return;
 expiring=true;
 try{
  const result=await signOutDevice();
  if(result.error)throw result.error;
  currentUser=null;profile=null;
  document.querySelectorAll('.modal-bg,.ew-editor-backdrop').forEach(el=>{el._resizeCtl?.abort();el.remove()});
  document.body.classList.remove('ew-editing');
  showLogin();alertBox('Session terminée après 15 minutes d’inactivité.');
 }catch(err){error(err)}finally{expiring=false}
}
function handleActivity(){
 if(currentUser&&!personalDevice&&Date.now()-lastTouch>=idleLimit){checkInactivity();return}
 recordActivity();

}
function isManager(person=profile){return ['admin','chef'].includes(person?.role)}
function canPublish(person=profile){return person?.active&&(isManager(person)||person.role==='referent')}
function hasPermission(key,person=profile){
 if(!person?.active)return false;
 if(isManager(person))return true;
 if(person.permissions)return person.permissions.includes(key);
 if(person.role==='referent')return true;
 return accountDefaults[person.role]?.includes(key)||false;
}
function isLimited(person=profile){return !!person&&!isManager(person)&&Array.isArray(person.allowed_affair_ids)}
function isSiteView(){return profile?.role==='terrain'&&isLimited()}
function canOpenBackup(){return !!profile?.active&&!['terrain','cableur'].includes(profile.role)}
function hasMySites(){return profile?.active&&Object.hasOwn(roleNames,profile.role)}
function canAccessDocument(doc){
 if(!isLimited())return true;
 const affair=doc.affair_id||data.cabinets.find(c=>c.id===doc.cabinet_id)?.affair_id;
 return affair?profile.allowed_affair_ids.includes(affair):(profile.offline_cabinet_ids||[]).includes(doc.cabinet_id);
}
function isCreator(){return hasPermission('folders')}
function canManageAccounts(){return !roleContext&&profile?.active&&profile.role==='admin'}
function canReviewReport(report){return isManager()||(hasPermission('review')&&report.referent_id===currentUser.id)}
function main(html){app.innerHTML=html}
function ewIcon(name,size=21){const p={
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-8h6v8"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h7"/>',
 pen:'<path d="m14 5 5 5M4 20l5-.8L20 8a2.2 2.2 0 0 0-4-4L5 15z"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-7 8-7s8 2 8 7"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M18 6a3 3 0 0 1 0 6m1 3a6 6 0 0 1 3 5"/>',
 briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
 cabinet:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16M8 5.5h2M16 12v4M7 21v1M17 21v1"/>',
 message:'<path d="M20 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.8-4A8.5 8.5 0 1 1 20 11.5z"/>',
 database:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
 scan:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M7 12h10M9 8h1v1H9zM14 15h1v1h-1z"/>',
 refresh:'<path d="M20 5v5h-5M4 19v-5h5"/><path d="M5.2 9a7 7 0 0 1 11.6-3L20 10M4 14l3.2 4A7 7 0 0 0 18.8 15"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
 chevron:'<path d="m9 18 6-6-6-6"/>',
 shield:'<path d="m12 22 8-4V6l-8-4-8 4v12z"/><path d="m9 12 2 2 4-4"/>',
 logout:'<path d="M10 17l5-5-5-5M15 12H3M13 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 qr:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h2v2h-2zM20 14v3h-3M14 20h3m2 0h2"/>'
};return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(p[name]||p.file)+'</svg>'}
function buttonEvents(obj){Object.keys(obj).forEach(k=>$$(`[data-action="${k}"]`).forEach(b=>b.addEventListener('click',e=>obj[k](e,b))))}
function appLink(key,value){const url=new URL('./',location.href);url.searchParams.set(key,value);return url.href}
function publicUrl(c){return appLink('qr',c.public_token)}
function qrAccessUrl(token,mode){
 const url=new URL(appLink('qr',token));
 url.searchParams.set(mode,'1');
 return url.href;
}
function isUuid(value){return /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value||'')}
let activeSitesOwner=null,activeSites=new Map(),activeSitesUnavailable=false;
const pendingSiteAdds=new Map();
async function loadMySites(){
 const owner=currentUser?.id;
 if(!owner||!hasMySites())return;
 if(activeSitesOwner!==owner){activeSitesOwner=owner;activeSites=new Map();activeSitesUnavailable=false}
 try{
  await Promise.all([...pendingSiteAdds].filter(([key])=>key.startsWith(owner+':')).map(([,write])=>write));
  const result=await sb.from('my_active_affairs').select('affair_id,added_at').eq('user_id',owner).abortSignal(AbortSignal.timeout(8000));
  if(result.error)throw result.error;
  if(currentUser?.id===owner){
   activeSites=new Map((result.data||[]).map(row=>[row.affair_id,row.added_at]));
   activeSitesUnavailable=false;
  }
 }catch{
  if(currentUser?.id===owner)activeSitesUnavailable=true;
 }
}
function rememberAffair(id){
 const owner=currentUser?.id;
 if(!owner||!hasMySites()||!affairById(id)||!navigator.onLine)return;
 if(activeSitesOwner!==owner){activeSitesOwner=owner;activeSites=new Map();activeSitesUnavailable=false}
 if(activeSites.has(id))return;
 const mark=new Date().toISOString();
 activeSites.set(id,mark);
 const key=owner+':'+id;
 const write=Promise.resolve(sb.from('my_active_affairs').insert({user_id:owner,affair_id:id}))
  .then(result=>{if(result.error&&result.error.code!=='23505')throw result.error})
  .catch(()=>{
   if(currentUser?.id===owner&&activeSites.get(id)===mark){
    activeSites.delete(id);
    if($('#myActiveSites[data-personal-sites]'))renderMySites();
    alertBox('Ce chantier n’a pas pu être ajouté à ta liste.',true);
   }
  }).finally(()=>pendingSiteAdds.delete(key));
 pendingSiteAdds.set(key,write);
}
async function removeMySite(id,button){
 const owner=currentUser?.id;
 if(!owner||!hasMySites())return;
 button.disabled=true;
 try{
  await pendingSiteAdds.get(owner+':'+id);
  if(currentUser?.id!==owner)return;
  const result=await sb.from('my_active_affairs').delete().eq('user_id',owner).eq('affair_id',id);
  if(result.error)throw result.error;
  if(currentUser?.id!==owner)return;
  activeSites.delete(id);
  const url=new URL(location.href),qr=url.searchParams.get('qr'),doc=url.searchParams.get('document');
  const docCabinet=cabinetById(documentById(doc)?.cabinet_id);
  if(url.searchParams.get('chantier')===id)url.searchParams.delete('chantier');
  if(qr&&[...data.cabinets,...catalogue.cabinets].some(c=>c.affair_id===id&&c.public_token===qr))url.searchParams.delete('qr');
  if(docCabinet?.affair_id===id)url.searchParams.delete('document');
  if(url.href!==location.href)history.replaceState(history.state,'',url);
  if($('#myActiveSites[data-personal-sites]'))renderMySites();
  alertBox('Chantier retiré de ta liste.');
 }catch(err){error(err)}finally{button.disabled=false}
}
function openCabinet(c){rememberAffair(c.affair_id);selectedCabinet=c.id;renderCabinet()}
function openAffair(id){
 const affair=affairById(id);
 if(!affair){render();alertBox('Ce chantier est indisponible pour ton compte.',true);return}
 rememberAffair(id);tab='home';render();renderSiteHome(id);
}
function showLink(id){
 const url=appLink('chantier',id);
 const m=modal('<h2>Lien du chantier</h2><label>Adresse du chantier <input readonly></label><div class="toolbar"><button id="copySiteLink">Copier le lien</button></div><p role="status"></p>');
 const input=$('input',m);input.value=url;input.onclick=()=>input.select();
 $('#copySiteLink',m).onclick=async()=>{try{await navigator.clipboard.writeText(url);$('p',m).textContent='Lien copié.'}catch{input.focus();input.select()}};
}
function publicPdfUrl(path,client=sb){return client.storage.from('plans-public').getPublicUrl(path).data.publicUrl}
let publishedCatalogueUnavailable=false,catalogue={affairs:[],cabinets:[],documents:[]};
function setPublishedCatalogue(rows){
 const affairs=new Map(),cabinets=new Map();
 const documents=rows.map(row=>{
  affairs.set(row.affair_id,{id:row.affair_id,name:row.affair_name,year:row.affair_year,client_name:row.client_name,end_client_name:row.end_client_name});
  cabinets.set(row.cabinet_id,{id:row.cabinet_id,affair_id:row.affair_id,name:row.cabinet_name,public_token:row.public_token,catalogueOnly:true});
  return {id:row.document_id,cabinet_id:row.cabinet_id,filename:row.filename,revision:row.revision,storage_path:row.storage_path,status:'published',catalogueOnly:true};
 });
 catalogue={affairs:[...affairs.values()],cabinets:[...cabinets.values()],documents};
}
async function loadPublishedCatalogue(){
 publishedCatalogueUnavailable=false;
 setPublishedCatalogue([]);
 if(!hasMySites()||!isLimited())return;
 try{
  const result=await sb.rpc('published_plan_catalogue').abortSignal(AbortSignal.timeout(8000));
  if(result.error)throw result.error;
  setPublishedCatalogue(result.data||[]);
 }catch(err){
  publishedCatalogueUnavailable=true;
  console.error(err);
 }
}
function cabinetById(id){return data.cabinets.find(x=>x.id===id)||catalogue.cabinets.find(x=>x.id===id)}
function affairById(id){return data.affairs.find(x=>x.id===id)||catalogue.affairs.find(x=>x.id===id)}
function documentById(id){return data.documents.find(x=>x.id===id)||catalogue.documents.find(x=>x.id===id)}
function clientOf(a){return a?.client_name||data.clients.find(c=>c.id===a?.client_id)?.name}
function openQr(token){
 const cabinet=[...data.cabinets,...catalogue.cabinets].find(c=>c.public_token===token);
 if(cabinet)openCabinet(cabinet);
 else alertBox('QR code inconnu ou armoire sans schéma publié accessible.',true);
}
function cabinetName(id){return cabinetById(id)?.name||'Armoire'}
function affairName(id){return affairById(id)?.name||'Affaire'}
function makeQr(container,text,size=180){container.innerHTML='';if(!window.QRCode){container.textContent='Service QR indisponible';return}new window.QRCode(container,{text,width:size,height:size,correctLevel:window.QRCode.CorrectLevel.M})}
function downloads(name,blob){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name.replace(/[^a-z0-9._-]/gi,'_');a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function clientLogo(){return cfg.companyLogoUrl?`<img class="client-logo" src="${esc(cfg.companyLogoUrl)}" alt="Logo entreprise">`:`<h2>${esc(cfg.companyName||'Entreprise')}</h2>`}
async function publicPage(token,client=clientPage?sb:createPublicClient()){
 sessionBar.innerHTML='';
 if(!isUuid(token)){main('<section class="card">QR code inconnu.</section>');return}
main('<section class="card" role="status">Chargement de la documentation…</section>');if(!client){main('<section class="card error">Configuration Supabase manquante. Voir config.js.</section>');return}
 try{const res=await client.rpc('public_cabinet',{p_token:token});if(res.error)throw res.error;const v=res.data;if(!v){main('<section class="card">QR code inconnu.</section>');return}
 const docs=v.documents||[];main(`<section class="card client-header">${clientLogo()}<h1>Documentation de l’armoire</h1><p><b>Armoire :</b> ${esc(v.name)}<br><b>Affaire :</b> ${esc(v.affair)}</p><div id="publicDocs"></div><hr><p class="small muted">ElecWork Plan</p></section><div style="text-align:center"><a class="btn secondary" href="${esc(qrAccessUrl(token,'pro'))}">Accès professionnel</a> <button type="button" data-action="refresh-public" class="secondary">Rafraîchir</button></div>`);
 $('#publicDocs').innerHTML=docs.length?docs.map((d,index)=>`<div class="item"><button type="button" data-public-pdf="${index}">Consulter ${esc(d.name)} — Rév. ${esc(d.revision)}</button></div>`).join(''):`<div class="empty"><h2>Documentation en préparation…</h2><p>La documentation de cette armoire n’est pas encore disponible à la consultation.</p><p>Nous vous invitons à réessayer ultérieurement.</p><p>Merci de votre compréhension.</p></div>`;
 $$('[data-public-pdf]').forEach(button=>button.onclick=async()=>{
  const d=docs[Number(button.dataset.publicPdf)];if(!d)return;
  button.disabled=true;
  try{
   let annotationRows=[];
   try{
    const result=await client.rpc('client_correction_view',{p_token:token,p_path:d.path}).abortSignal(AbortSignal.timeout(6000));
    if(!result.error&&Array.isArray(result.data))annotationRows=result.data;
   }catch(_){/* The original PDF is still available. */}
   await window.EW_PDF_EDITOR.open({document:{filename:d.name,revision:d.revision},user:{id:null},
    docUrl:async()=>publicPdfUrl(d.path,client),readOnly:true,startAtOriginal:true,downloadOriginal:true,annotationRows,catalogRows:[]});
  }catch(err){error(err)}finally{button.disabled=false}
 });
 buttonEvents({'refresh-public':()=>publicPage(token,client)})
 }catch(e){main('<section class="card error">Documentation indisponible. Vérifie la connexion et réessaie.</section>');error(e)}}
function showLogin(){sessionBar.innerHTML='';if(!sb){main('<section class="card error">Connexion à la base indisponible.</section>');return}
 main(`<div class="ew-login"><section class="ew-login-card"><div class="ew-login-brand"><div class="ew-brand-symbol"><img src="./icon.svg" alt="" width="42" height="42"></div><strong>ElecWork <span>Plan</span></strong></div><div class="ew-login-intro"><h1>Bienvenue</h1><p>Accès sécurisé aux schémas électriques</p></div><form id="loginForm" class="ew-login-form"><label for="ew-login-id">Identifiant</label><div class="ew-login-control">${ewIcon('user',21)}<input id="ew-login-id" type="text" name="username" required minlength="3" maxlength="40" pattern="[a-zA-Z0-9._-]+" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Votre identifiant"></div><label for="ew-login-pass">Mot de passe</label><div class="ew-login-control">${ewIcon('shield',21)}<input id="ew-login-pass" type="password" name="password" required autocomplete="current-password" placeholder="Votre mot de passe"><button type="button" id="ew-password-toggle" class="ew-eye" aria-label="Afficher le mot de passe">Voir</button></div><label for="ew-personal-device" class="ew-device-choice"><input id="ew-personal-device" type="checkbox" name="personalDevice" ${personalDevice?'checked':''}> Cet appareil est personnel</label><small class="ew-device-help">Cochez pour garder la connexion. En mode partagé, déconnexion après 15 minutes d’inactivité.</small><button type="submit" class="ew-login-submit">Se connecter ${ewIcon('arrow',18)}</button></form><div id="loginError" class="error" hidden></div><p class="ew-login-footer">Espace professionnel privé · ElecWork Plan</p>${professionalEntry&&isUuid(urlParams.get('qr'))?`<a class="ew-subtle-link" href="${esc(qrAccessUrl(urlParams.get('qr'),'client'))}">Retour à la vue client</a>`:''}</section></div>`);
 $('#ew-password-toggle').onclick=()=>{const x=$('#ew-login-pass');x.type=x.type==='password'?'text':'password'};
 $('#loginForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{const r=await sb.auth.signInWithPassword({email:String(f.get('username')||'').trim().toLowerCase()+'@elecworkshop.invalid',password:f.get('password')});if(r.error)throw r.error;await storeDeviceMode(f.has('personalDevice'));await signedIn()}catch(ex){$('#loginError').hidden=false;$('#loginError').textContent=ex.message}}}
function validAccountPassword(value){
 return Array.from(value).length>=10&&new TextEncoder().encode(value).length<=72;
}
function showPasswordSetup(){
 currentUser=null;profile=null;if(!roleContext)window.EW_OFFLINE?.logout();
 sessionBar.innerHTML='';
 main(`<div class="ew-login"><section class="ew-login-card">
 <div class="ew-login-brand"><div class="ew-brand-symbol"><img src="./icon.svg" alt="" width="42" height="42"></div><strong>ElecWork <span>Plan</span></strong></div>
 <div class="ew-login-intro"><h1>Choisis ton mot de passe</h1><p>Remplace le mot de passe provisoire pour accéder à ton compte.</p></div>
 <form id="ew-password-setup" class="ew-login-form">
  <label for="ew-personal-password">Nouveau mot de passe</label>
  <input id="ew-personal-password" type="password" name="password" autocomplete="new-password" required minlength="10" maxlength="72" aria-describedby="ew-password-rule">
  <label for="ew-confirm-password">Confirmer le mot de passe</label>
  <input id="ew-confirm-password" type="password" name="confirmation" autocomplete="new-password" required minlength="10" maxlength="72">
  <small id="ew-password-rule" class="muted">Au moins 10 caractères.</small>
  <p class="error" role="alert" hidden></p>
  <button type="submit" class="ew-login-submit">Enregistrer et continuer</button>
  <button type="button" class="secondary" id="ew-password-signout">Revenir à la connexion</button>
 </form></section></div>`);
 const form=$('#ew-password-setup'),button=$('button[type=submit]',form),message=$('[role=alert]',form),back=$('#ew-password-signout',form);
 let changed=false;
 back.onclick=async()=>{
  back.disabled=button.disabled=true;message.hidden=true;
  try{
   const result=await sb.auth.signOut({scope:'local'});
   if(result.error)throw result.error;
   showLogin();
  }catch(err){message.textContent=err.message;message.hidden=false;back.disabled=button.disabled=false}
 };
 form.onsubmit=async e=>{
  e.preventDefault();button.disabled=back.disabled=true;message.hidden=true;
  try{
   if(!changed){
    const value=$('#ew-personal-password',form).value,confirmation=$('#ew-confirm-password',form).value;
    if(!validAccountPassword(value))throw Error('Choisis au moins 10 caractères, sans dépasser 72 octets.');
    if(value!==confirmation)throw Error('Les mots de passe ne correspondent pas.');
    const {error:authError}=await sb.auth.updateUser({password:value});
    if(authError){
     const errors={
      same_password:'Choisis un mot de passe différent du mot de passe provisoire.',
      weak_password:'Choisis un mot de passe moins facile à deviner.',
      reauthentication_needed:'Reviens à la connexion et reconnecte-toi avec ton mot de passe provisoire.',
      session_not_found:'Ta session a expiré. Reviens à la connexion.',
     };
     throw Error(errors[authError.code]||'Le mot de passe n’a pas pu être enregistré. Réessaie.');
    }
    changed=true;
    $$('input',form).forEach(input=>{input.value='';input.disabled=true});
    button.textContent='Continuer';
   }
   await signedIn();
  }catch(err){message.textContent=err.message;message.hidden=false}
  finally{button.disabled=back.disabled=false}
 };
}
function connectionError(err){return err?.code==='57014'||/fetch|network|timeout|timed out|délai/i.test(err?.message||'')||err?.name==='AuthRetryableFetchError'}
async function authRequest(request){
 let timer;
 try{return await Promise.race([request,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Délai de connexion dépassé.')),8000)})])}
 finally{clearTimeout(timer)}
}
async function signedIn(canContinue=()=>true){
 const s=await authRequest(sb.auth.getUser());
 if(!canContinue())return;
 if(s.error&&connectionError(s.error))throw s.error;
 if(s.error||!s.data.user){if(!roleContext)window.EW_OFFLINE?.logout();currentUser=null;profile=null;showLogin();return}
 const passwordSetup=s.data.user.app_metadata?.ew_password_setup;
 if(passwordSetup&&passwordSetup!=='complete'){showPasswordSetup();return}
 const r=await authRequest(sb.from('profiles').select('*').eq('id',s.data.user.id).single());
 if(!canContinue())return;
 if(r.error&&connectionError(r.error))throw r.error;
 if(r.error||!r.data?.active){
  await signOutDevice();currentUser=null;profile=null;showLogin();
  alertBox('Compte sans profil actif : contactez l’administrateur.',true);return;
 }
 currentUser=s.data.user;profile=r.data;
 lastTouch=savedActivity();
 if(!personalDevice&&(!lastTouch||Date.now()-lastTouch>=idleLimit)){lastTouch=0;await checkInactivity();return}
 if(personalDevice)recordActivity();
 if(!activityWasSet){['click','keydown','touchstart','pointermove','scroll'].forEach(ev=>window.addEventListener(ev,handleActivity,{passive:true}));activityWasSet=true}
 await loadAll(AbortSignal.timeout(12000));
 if(!canContinue())return;
 await loadMySites();
 if(!canContinue())return;
 checkPlanStorage();
 try{await window.EW_OFFLINE?.remember({...profile,offline_cabinet_ids:data.cabinets.map(c=>c.id)})}catch(err){console.error('Stockage hors connexion indisponible',err)}
 if(!canContinue())return;
 window.EW_OFFLINE?.syncAll().catch(err=>console.error(err));
 window.EW_PUSH?.sync().catch(err=>console.error(err));
 const params=new URL(location.href).searchParams,token=params.get('qr'),affairId=params.get('chantier');
 if(token){
  render();openQr(token);
  return;
 }
 if(affairId){openAffair(affairId);return}
 const correctionId=params.get('correction'),chatPeer=requestedChatPeer||params.get('message');
 if(isUuid(chatPeer)){openDirectChat(chatPeer);return}
 if(correctionId)tab='notifications';
 render();
 if(correctionId)openCorrectionRequest(correctionId,true);
 const documentId=new URL(location.href).searchParams.get('document');
 if(documentId){if(documentById(documentId))openDocument(documentId);else alertBox('Schéma indisponible.',true)}
}
async function loadAll(signal){
 const owner=currentUser?.id,full=roleContext||tab==='annotations';
 const tables=['clients','end_clients','affairs','cabinets','documents','profiles','notifications','reports','annotations','correction_requests'];
 const results=await Promise.all(tables.map(async t=>[t,!full&&t==='annotations'?[]:await q(t,signal,full?undefined:new Set())]));
 if(currentUser?.id!==owner)throw Error('Compte modifié.');
 for(const [t,rows]of results)data[t]=rows;
 drawingOwner=owner;
 recycleBin=[
   ...data.profiles.filter(p=>p.trashed_at&&!p.purged_at).map(p=>({kind:'account',id:p.id,name:p.full_name,date:p.trashed_at})),
   ...data.affairs.filter(a=>a.trashed_at).map(a=>({kind:'affair',id:a.id,name:a.name,date:a.trashed_at})),
   ...data.cabinets.filter(c=>c.trashed_at).map(c=>({kind:'cabinet',id:c.id,name:c.name,date:c.trashed_at,context:data.affairs.find(a=>a.id===c.affair_id)?.name,parentDates:[data.affairs.find(a=>a.id===c.affair_id)?.trashed_at]})),
   ...data.documents.filter(d=>d.status==='trashed').map(d=>({kind:'document',id:d.id,name:d.filename,date:d.trashed_at,context:[data.cabinets.find(c=>c.id===d.cabinet_id)?.name,'Rév. '+d.revision].filter(Boolean).join(' · '),
      parentDates:[data.cabinets.find(c=>c.id===d.cabinet_id)?.trashed_at,data.affairs.find(a=>a.id===data.cabinets.find(c=>c.id===d.cabinet_id)?.affair_id)?.trashed_at]}))
 ];
 data.affairs=data.affairs.filter(a=>!a.trashed_at);
 const affairs=new Set(data.affairs.map(a=>a.id));
 data.cabinets=data.cabinets.filter(c=>!c.trashed_at&&affairs.has(c.affair_id));
 const cabinets=new Set(data.cabinets.map(c=>c.id));
 data.documents=data.documents.filter(d=>d.status!=='trashed'&&cabinets.has(d.cabinet_id));
 const documents=new Set(data.documents.map(d=>d.id));
 data.annotations=data.annotations.filter(n=>documents.has(n.document_id));
 data.reports=data.reports.filter(r=>cabinets.has(r.cabinet_id)&&(!r.document_id||documents.has(r.document_id)));
 if(!roleContext)await loadPublishedCatalogue();
}
const planStorageLimit=1_000_000_000;
let planStorage=null;
function drawPlanStorageWarning(){
 const warning=$('#plan-storage-warning');
 if(!warning)return;
 const used=planStorage?.owner===currentUser?.id?planStorage.bytes:0;
 warning.hidden=used<planStorageLimit*0.7;
 if(!warning.hidden){
  const percent=Math.floor(used/planStorageLimit*100);
  warning.textContent=`Stockage ElecWork Plan à ${percent} % du quota gratuit de 1 Go.`;
 }
}
async function checkPlanStorage(){
 if(!canManageAccounts()||!navigator.onLine)return;
 const owner=currentUser.id;
 try{
  const {data:bytes,error:failure}=await sb.rpc('plan_storage_usage');
  if(failure)throw failure;
  const used=Number(bytes);
  if(currentUser?.id!==owner||!canManageAccounts()||!Number.isSafeInteger(used)||used<0)return;
  planStorage={owner,bytes:used};
  drawPlanStorageWarning();
 }catch(err){console.error('Vérification du stockage indisponible',err)}
}
async function refresh(){await loadAll();render();checkPlanStorage()}
async function refreshWorkspace(button){
 if(!navigator.onLine){alertBox('Reconnecte-toi pour rafraîchir.',true);return}
 const owner=currentUser.id,view=$('#view');
 const affairId=$('[data-open-site]',view)?.dataset.openSite;
 const cabinetId=$('[data-open-cabinet]',view)?.dataset.openCabinet;
 const directory=$('#myActiveSites:not([data-personal-sites])',view);
 const originalView=view.firstElementChild;
 button.disabled=true;
 button.setAttribute('aria-busy','true');
 try{
  if(!roleContext)window.EW_UPDATES?.check();
  await Promise.all([loadAll(),loadMySites()]);
  checkPlanStorage();
  if(currentUser?.id!==owner||!button.isConnected||view.firstElementChild!==originalView)return;
  if(cabinetId&&cabinetById(cabinetId))renderCabinet();
  else if(affairId&&affairById(affairId))renderSiteHome(affairId);
  else if(directory)renderMySites(true);
  else render();
  $('#ew-refresh')?.focus({preventScroll:true});
  alertBox(publishedCatalogueUnavailable||activeSitesUnavailable?'Rafraîchissement partiel. Réessaie dans un instant.':'Plans rafraîchis.',publishedCatalogueUnavailable||activeSitesUnavailable);
 }catch(err){error(err)}finally{
  button.disabled=false;
  button.removeAttribute('aria-busy');
 }
}
const chatRoles={referent:'Référent',cableur:'Atelier',terrain:'Chantier',admin:'Admin',chef:'Chef atelier'};
const chatDefaultRoles=['referent'];
const chatDrafts=new Map();
async function chatRpc(action,args={}){
 const request=sb.rpc('direct_chat',{p_action:action,p_args:args});
 const {data:result,error:failure}=await (request.abortSignal?.(AbortSignal.timeout(12000))||request);
 if(failure)throw new Error(failure.message);
 return result;
}
async function openChatSettings(){
 const roles=await chatRpc('settings');
 const box=modal(`<h2>Réglages des messages</h2><form class="ew-chat-settings">
 <fieldset><legend>Avec qui les comptes Chantier peuvent-ils échanger ?</legend>
 <label><input type="checkbox" id="chat-all-roles"> Tout le monde</label>
 ${Object.entries(chatRoles).map(([role,label])=>`<label><input type="checkbox" name="role" value="${role}" ${roles.includes(role)?'checked':''}> ${label}</label>`).join('')}
 </fieldset><div class="toolbar"><button type="submit">Enregistrer</button></div><p role="status"></p></form>`);
 const form=box.querySelector('form'),all=form.querySelector('#chat-all-roles'),checks=[...form.querySelectorAll('[name=role]')];
 const updateAll=()=>{all.checked=checks.every(check=>check.checked);all.indeterminate=!all.checked&&checks.some(check=>check.checked)};
 updateAll();
 checks.forEach(check=>check.onchange=updateAll);
 all.onchange=()=>{checks.forEach(check=>check.checked=all.checked);updateAll()};
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button'),status=form.querySelector('[role=status]');
  button.disabled=true;
  try{await chatRpc('save_settings',{roles:checks.filter(check=>check.checked).map(check=>check.value)});box.remove()}
  catch(err){status.textContent=err.message;button.disabled=false}
 };
}
function fakeChat(action,args,changes){
 const own=currentUser.id,roles=data.chatSettings||chatDefaultRoles,rows=data.direct_messages||[];
 const canSend=person=>!!person&&((profile.role!=='terrain'||roles.includes(person.role))&&(person.role!=='terrain'||roles.includes(profile.role)));
 const thread=rows.filter(row=>[row.sender_id,row.recipient_id].includes(own)&&[row.sender_id,row.recipient_id].includes(args.peer))
  .sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));
 if(action==='inbox')return {data:data.profiles.filter(person=>person.id!==own).map(person=>{
  const messages=rows.filter(row=>[row.sender_id,row.recipient_id].includes(person.id));
  const latest=[...messages].sort((a,b)=>b.created_at.localeCompare(a.created_at))[0];
  return {id:person.id,full_name:person.full_name,role:person.role,can_send:canSend(person),
   last_at:latest?.created_at,preview:latest?.body||(latest?.photo?'Photo':'Schéma'),
   unread:messages.filter(row=>row.recipient_id===own&&!row.read_at).length};
 }).filter(person=>person.can_send||person.last_at).sort((a,b)=>(b.last_at||'').localeCompare(a.last_at||''))};
 if(action==='thread')return {data:thread.filter(row=>!args.before_at||row.created_at<args.before_at||
  (row.created_at===args.before_at&&row.id<args.before_id)).slice(0,25)};
 if(action==='read'){
  const read=thread.filter(row=>row.recipient_id===own&&!row.read_at&&
   (row.created_at<args.through_at||(row.created_at===args.through_at&&row.id<=args.through_id)));
  changes('direct_messages',read.map(row=>({...row,read_at:new Date().toISOString()})));
  const ids=new Set(read.map(row=>row.id));
  changes('notifications',data.notifications.filter(row=>ids.has(row.id)).map(row=>({...row,is_read:true})));
  return {data:true};
 }
 if(action==='send'&&canSend(data.profiles.find(person=>person.id===args.peer))){
  const existing=thread.find(row=>row.sender_id===own&&row.nonce===args.nonce);
  if(existing)return {data:existing.id};
  const row={id:uuid(),nonce:args.nonce,sender_id:own,recipient_id:args.peer,body:args.body,photo:args.photo,
   document_id:args.document_id,created_at:new Date().toISOString()};
  changes('direct_messages',[row]);
  changes('notifications',[{id:row.id,recipient_id:row.recipient_id,kind:'direct_message',body:'Un collègue t’a écrit.',
   url:'?message='+own,is_read:false,created_at:row.created_at}]);
  return {data:row.id};
 }
 return {error:{message:'Action indisponible avec les droits de ce profil.'}};
}
async function chatPhoto(file){
 if(file.size>20*1024*1024)throw new Error('Choisis une photo de moins de 20 Mo.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d',{alpha:false});
  for(const size of [1000,800,550,350]){
   const scale=Math.min(1,size/Math.max(image.width,image.height));
   canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
   context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
   context.drawImage(image,0,0,canvas.width,canvas.height);
   const photo=canvas.toDataURL('image/jpeg',0.78);
   if(photo.length<=350000&&photo.startsWith('data:image/jpeg;base64,'))return photo;
  }
  throw new Error('Cette photo est trop volumineuse.');
 }finally{URL.revokeObjectURL(url)}
}
function chooseChatPlan(onChoose){
 const plans=[...new Map([...catalogue.documents,...data.documents].filter(doc=>doc.status==='published').map(doc=>[doc.id,doc])).values()]
  .map(doc=>({doc,title:[affairById(cabinetById(doc.cabinet_id)?.affair_id)?.name,cabinetById(doc.cabinet_id)?.name,doc.filename].filter(Boolean).join(' · ')}))
  .sort((a,b)=>a.title.localeCompare(b.title,'fr'));
 const box=modal('<h2>Joindre un schéma</h2><input type="search" placeholder="Rechercher un schéma" aria-label="Rechercher un schéma"><div class="ew-chat-plan-options"></div>');
 const input=box.querySelector('input'),list=box.querySelector('.ew-chat-plan-options');
 const refresh=()=>{
  const keyword=input.value.trim().toLocaleLowerCase('fr');
  const matches=plans.filter(plan=>plan.title.toLocaleLowerCase('fr').includes(keyword));
  list.innerHTML=matches.slice(0,40).map(({doc,title})=>`<button type="button" class="secondary" data-document="${esc(doc.id)}">${esc(title)}</button>`).join('')
   +(matches.length>40?'<p>Précise la recherche pour afficher les autres résultats.</p>':'')
   ||'<p>Aucun schéma publié trouvé.</p>';
 };
 list.onclick=event=>{const id=event.target.closest('[data-document]')?.dataset.document;if(id){onChoose(id);box.remove()}};
 input.oninput=refresh;refresh();input.focus();
}
let requestedChatPeer=null,chatNoticeOwner=null,chatNoticeIds=new Set(),chatNoticeBusy=false;
function messagePeer(value){
 const peer=typeof value==='string'&&value.startsWith('?message=')?value.slice(9):null;
 return isUuid(peer)?peer:null;
}
function openDirectChat(peer){
 if(!currentUser||!isUuid(peer))return;
 requestedChatPeer=peer;
 tab='messages';
 render();
}
async function pollChatNotices(){
 const owner=currentUser?.id;
 const canShow=()=>!document.hidden&&!document.querySelector('.ew-editor-backdrop,.modal-bg,dialog[open]');
 if(!owner||!canShow()||!navigator.onLine||!$('#ew-notifs')||chatNoticeBusy)return;
 chatNoticeBusy=true;
 try{
  const result=await sb.from('notifications').select('id,url').eq('recipient_id',owner)
   .eq('kind','direct_message').eq('is_read',false).order('created_at',{ascending:false}).limit(30)
   .abortSignal(AbortSignal.timeout(6000));
  if(result.error)throw result.error;
  if(currentUser?.id!==owner||!canShow())return;
  if(chatNoticeOwner!==owner){chatNoticeOwner=owner;chatNoticeIds=new Set()}
  const thread=tab==='messages'&&($('#view')?.dataset.chatPeer||requestedChatPeer);
  const unread=result.data||[];
  const fresh=unread.find(n=>!chatNoticeIds.has(n.id)&&messagePeer(n.url)&&messagePeer(n.url)!==thread);
  chatNoticeIds=new Set(unread.map(n=>n.id));
  if(!fresh)return;
  const peer=messagePeer(fresh.url);
  $('.ew-chat-notice')?.remove();
  const banner=document.createElement('div');
  banner.className='ew-chat-notice';
  banner.innerHTML='<span role="status">Nouveau message</span><button type="button">Ouvrir</button><button type="button" class="secondary" aria-label="Fermer l’alerte">×</button>';
  const [open,close]=banner.querySelectorAll('button');
  open.onclick=()=>{banner.remove();if(currentUser?.id===owner)openDirectChat(peer)};
  close.onclick=()=>banner.remove();
  // It lives with the signed-in interface, so a reload or sign-out removes it.
  app.append(banner);
  setTimeout(()=>banner.remove(),10000);
  if(!roleContext&&!document.hidden)await sb.rpc('acknowledge_message_banner',{p_notification:fresh.id})
   .abortSignal(AbortSignal.timeout(6000));
 }catch(err){console.error('Vérification des nouveaux messages',err)}
 finally{chatNoticeBusy=false}
}
function renderDirectMessages(){
 const view=$('#view'),actor=currentUser.id;
 view.classList.add('ew-messages-view');
 const active=()=>view.isConnected&&currentUser?.id===actor&&tab==='messages';
 let inbox=[],peer=null,directory=false,lastInbox='',threadBusy=false;
 const date=value=>value?new Date(value).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
 view.innerHTML=`<div class="ew-screen-title"><h1>Messages</h1></div>
 <div class="ew-chat"><section class="ew-chat-inbox" aria-label="Conversations">
 <button type="button" class="ew-chat-new">Nouveau message</button>
 <input class="ew-chat-search" type="search" placeholder="Rechercher un contact" aria-label="Rechercher un contact" hidden>
 <div class="ew-chat-list">Chargement…</div></section>
 <div class="ew-chat-placeholder">Choisis une conversation ou écris un nouveau message.</div>
 <section class="ew-chat-thread" aria-label="Conversation" hidden></section>
 <p class="ew-chat-status" role="status"></p></div>`;
 const grid=view.querySelector('.ew-chat'),list=grid.querySelector('.ew-chat-list'),thread=grid.querySelector('.ew-chat-thread');
 const search=grid.querySelector('.ew-chat-search'),newButton=grid.querySelector('.ew-chat-new'),status=grid.querySelector('.ew-chat-status');
 function showInbox(){
  const term=search.value.trim().toLocaleLowerCase('fr');
  const contacts=inbox.filter(contact=>directory?contact.can_send&&contact.full_name.toLocaleLowerCase('fr').includes(term):contact.last_at);
  const html=contacts.map(contact=>`<button type="button" class="ew-chat-contact" data-peer="${esc(contact.id)}" ${contact.id===peer?'aria-current="true"':''}>
   <span><strong>${esc(contact.full_name)}</strong><small>${esc(directory?chatRoles[contact.role]:contact.preview)}</small></span>
   ${!directory&&contact.unread?`<b aria-label="${contact.unread} non lus">${contact.unread}</b>`:''}</button>`).join('')
   ||`<p>${directory?'Aucun contact disponible.':'Aucune conversation.'}</p>`;
  if(html!==lastInbox){
   const focused=list.contains(document.activeElement)?document.activeElement.dataset.peer:null,scroll=list.scrollTop;
   list.innerHTML=html;lastInbox=html;list.scrollTop=scroll;
   if(focused)[...list.querySelectorAll('[data-peer]')].find(button=>button.dataset.peer===focused)?.focus({preventScroll:true});
  }
 }
 async function refreshInbox(){
  const rows=await chatRpc('inbox');
  if(!active())return;
  inbox=rows;showInbox();
  const form=thread.querySelector('form'),contact=inbox.find(row=>row.id===peer);
  if(form){
   form.hidden=!contact?.can_send;
   thread.querySelector('.ew-chat-restricted').hidden=!!contact?.can_send;
  }
 }
 function closeThread(){
  peer=null;delete view.dataset.chatPeer;thread.hidden=true;thread.replaceChildren();grid.classList.remove('has-thread');showInbox();
  newButton.focus();
 }
 newButton.onclick=()=>{directory=!directory;newButton.textContent=directory?'Retour aux conversations':'Nouveau message';search.hidden=!directory;search.value='';showInbox();if(directory)search.focus()};
 search.oninput=showInbox;
 list.onclick=event=>{
  const contact=inbox.find(row=>row.id===event.target.closest('[data-peer]')?.dataset.peer);
  if(contact)openThread(contact);
 };
 function openThread(contact){
  peer=contact.id;view.dataset.chatPeer=peer;showInbox();
  thread.hidden=false;grid.classList.add('has-thread');status.textContent='';
  const key=actor+'/'+peer,draft=chatDrafts.get(key)||{body:'',photo:null,document_id:null,nonce:uuid()};
  if(!chatDrafts.has(key))chatDrafts.set(key,draft);
  thread.innerHTML=`<div class="ew-chat-thread-heading"><button type="button" class="secondary ew-chat-back">Retour</button><h2>${esc(contact.full_name)}</h2></div>
   <div class="ew-chat-history" tabindex="0"><button class="secondary ew-chat-older" type="button" hidden>Messages précédents</button><div class="ew-chat-bubbles"></div></div>
   <p class="ew-chat-restricted" ${contact.can_send?'hidden':''}>Les réglages actuels permettent de consulter cet échange.</p>
   <form class="ew-chat-compose" ${contact.can_send?'':'hidden'}>
    <textarea rows="2" maxlength="4000" placeholder="Écrire un message" aria-label="Écrire un message"></textarea>
    <div class="ew-chat-attachments"></div>
    <div class="toolbar"><button type="button" class="secondary ew-chat-photo">Photo</button><input type="file" accept="image/*" hidden>
    <button type="button" class="secondary ew-chat-plan">Schéma</button><button type="submit">Envoyer</button></div>
   </form>`;
  const form=thread.querySelector('form'),input=form.querySelector('textarea'),file=form.querySelector('input');
  const history=thread.querySelector('.ew-chat-history'),bubbles=thread.querySelector('.ew-chat-bubbles'),older=thread.querySelector('.ew-chat-older');
  const attachmentArea=form.querySelector('.ew-chat-attachments');
  let messages=[],previousMarkup='',hasOlder=false,loaded=false,loading=false,sending=false,photoBusy=false;
  const stillOpen=()=>active()&&peer===contact.id&&form.isConnected;
  input.value=draft.body;
  const updateDraft=()=>{draft.nonce=uuid();status.textContent=''};
  const showAttachments=()=>{
   attachmentArea.innerHTML=(draft.photo?'<button type="button" class="secondary" data-remove="photo">Retirer la photo</button>':'')
    +(draft.document_id?`<button type="button" class="secondary" data-remove="document_id">Retirer ${esc(documentById(draft.document_id)?.filename||'le schéma')}</button>`:'');
  };
  showAttachments();
  input.oninput=()=>{draft.body=input.value;updateDraft()};
  attachmentArea.onclick=event=>{const key=event.target.dataset.remove;if(key&&!sending){draft[key]=null;updateDraft();showAttachments()}};
  form.querySelector('.ew-chat-plan').onclick=()=>chooseChatPlan(id=>{if(stillOpen()&&!sending){draft.document_id=id;updateDraft();showAttachments()}});
  form.querySelector('.ew-chat-photo').onclick=()=>file.click();
  file.onchange=async()=>{
   if(!file.files[0]||photoBusy||sending)return;
   photoBusy=true;form.querySelector('[type=submit]').disabled=true;
   try{const photo=await chatPhoto(file.files[0]);if(stillOpen()){draft.photo=photo;updateDraft();showAttachments()}}
   catch{if(stillOpen())status.textContent='Impossible de préparer cette photo.'}
   finally{file.value='';photoBusy=false;if(!sending)form.querySelector('[type=submit]').disabled=false}
  };
  thread.querySelector('.ew-chat-back').onclick=closeThread;
  function paintMessages(direction){
   const sorted=[...messages].reverse();
   const html=sorted.map(row=>{
    const photo=typeof row.photo==='string'&&row.photo.startsWith('data:image/jpeg;base64,')?row.photo:null;
    return `<article class="ew-chat-bubble ${row.sender_id===actor?'is-own':''}">
     ${row.body?`<p>${esc(row.body)}</p>`:''}
     ${photo?`<img src="${esc(photo)}" alt="Photo jointe au message">`:''}
     ${row.document_id?`<a href="${roleContext?'#':esc(appLink('document',row.document_id))}" data-chat-document="${esc(row.document_id)}">${esc(documentById(row.document_id)?.filename||'Ouvrir le schéma')}</a>`:''}
     <time datetime="${esc(row.created_at)}">${esc(date(row.created_at))}</time></article>`;
   }).join('')||'<p>Aucun message dans cette conversation.</p>';
   if(html===previousMarkup)return;
   const oldTop=history.scrollTop,oldHeight=history.scrollHeight;
   const atBottom=oldHeight-oldTop-history.clientHeight<80;
   bubbles.innerHTML=html;previousMarkup=html;
   if(direction==='older')history.scrollTop=oldTop+history.scrollHeight-oldHeight;
   else if(direction==='send'||atBottom)history.scrollTop=history.scrollHeight;
   else history.scrollTop=oldTop;
  }
  bubbles.onclick=event=>{
   const link=event.target.closest('[data-chat-document]');
   if(!link||(!roleContext&&(event.metaKey||event.ctrlKey||event.shiftKey)))return;
   event.preventDefault();
   const id=link.dataset.chatDocument;
   if(documentById(id))openDocument(id);
   else status.textContent='Ce schéma est indisponible. Rafraîchis l’application pour réessayer.';
  };
  async function loadMessages(direction){
   if(loading||!stillOpen())return;
   loading=true;
   try{
    const before=direction==='older'?messages.at(-1):null;
    const rows=await chatRpc('thread',{peer:contact.id,...(before?{before_at:before.created_at,before_id:before.id}:{})});
    if(!stillOpen())return;
    if(!loaded||before)hasOlder=rows.length===25;
    loaded=true;older.hidden=!hasOlder;
    messages=[...new Map([...messages,...rows].map(row=>[row.id,row])).values()]
     .sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));
    paintMessages(direction);
    const received=rows.find(row=>row.sender_id!==actor);
    if(!before&&received&&!document.hidden&&inbox.find(row=>row.id===contact.id)?.unread){
     await chatRpc('read',{peer:contact.id,through_at:received.created_at,through_id:received.id});
     if(stillOpen())await refreshInbox();
    }
   }finally{loading=false}
  }
  older.onclick=()=>loadMessages('older').catch(err=>{if(stillOpen())status.textContent=err.message});
  form.onsubmit=async event=>{
   event.preventDefault();
   const body=draft.body.trim();
   if(sending||photoBusy||(!body&&!draft.photo&&!draft.document_id))return;
   sending=true;status.textContent='';
   const controls=[...form.querySelectorAll('button,textarea')];controls.forEach(control=>control.disabled=true);
   try{
    const nonce=draft.nonce;
    await chatRpc('send',{peer:contact.id,nonce,body,photo:draft.photo,document_id:draft.document_id});
    if(draft.nonce===nonce)Object.assign(draft,{body:'',photo:null,document_id:null,nonce:uuid()});
    if(stillOpen()){
     input.value=draft.body;showAttachments();
     await loadMessages('send');await refreshInbox();
    }
   }catch(err){if(stillOpen())status.textContent=err.message}
   finally{sending=false;controls.forEach(control=>control.disabled=false)}
  };
  thread.refresh=()=>loadMessages('latest');
  thread.refresh().catch(err=>{if(stillOpen())status.textContent=err.message});
 }
 async function poll(){
  if(!active())return;
  if(!document.hidden&&!threadBusy){
   threadBusy=true;
   try{
    await refreshInbox();
    if(!active())return;
    if(requestedChatPeer){
     const contact=inbox.find(row=>row.id===requestedChatPeer);
     requestedChatPeer=null;
     if(contact)openThread(contact);
     else status.textContent='Conversation indisponible.';
    }else if(peer)await thread.refresh?.();
    if(status.dataset.offline){status.textContent='';delete status.dataset.offline}
   }
   catch{if(active()&&!status.textContent){status.textContent='Messages indisponibles. Vérifie la connexion.';status.dataset.offline='true'}}
   finally{threadBusy=false}
  }
  if(active())setTimeout(poll,5000);
 }
 poll();
}

function render(){if(!currentUser)return showLogin();sessionBar.innerHTML='';
 const nav=isSiteView()?[['home','cabinet','Mes chantiers'],['annotations','pen','Mes corrections'],['notifications','bell','Notifications'],['messages','message','Messages'],['account','user','Compte']]:[['home','home',hasMySites()?'Mes chantiers':'Accueil'],['folders','folder','Dossiers'],...(profile.role==='terrain'?[]:[['documents','file','Documents']]),['annotations','pen','Annotations'],['messages','message','Messages'],['account','user','Compte']];
 const managementPages=canOpenBackup();
 const extra=isSiteView()?[]:[
  ['notifications','bell','Notifications'],
  ...(managementPages?[['backup','database','Sauvegardes']]:[]),
  ...(canManageAccounts()?[['accounts','users','Utilisateurs']]:[])
 ];
 if((!managementPages&&tab==='backup')||
    (isSiteView()&&!nav.some(item=>item[0]===tab)&&tab!=='offline'))tab='home';
 const tabs=[...nav,...extra],selected=tabs.find(x=>x[0]===tab)||nav[0],notifCount=data.notifications.filter(n=>n.recipient_id===currentUser.id&&!n.is_read&&!notificationTreated(n)).length;
 main(`<div class="ew-app"><aside class="ew-sidebar"><div class="ew-logo"><img src="./icon.svg" alt="" class="ew-app-logo" width="34" height="34"><span><strong>ElecWork</strong><small>Plan</small></span></div><span class="ew-menu-caption">ESPACE DE TRAVAIL</span><nav class="ew-side-nav">${tabs.map(t=>`<button class="${tab===t[0]?'active':''}" data-tab="${t[0]}">${ewIcon(t[1],20)} <span>${t[2]}</span></button>`).join('')}</nav><div class="ew-side-user">${ewIcon('user',20)} <span>${esc(profile.full_name)}<small>${esc(profile.role)}</small></span></div></aside><div class="ew-app-main"><div class="ew-header"><div class="ew-header-brand"><img src="./icon.svg" alt="" class="ew-app-logo" width="34" height="34"><span><strong>ElecWork</strong> Plan</span></div><div class="ew-header-actions"><button type="button" class="ew-icon-button" id="ew-refresh" aria-label="Rafraîchir" title="Rafraîchir">${ewIcon("refresh",22)}</button><button class="ew-icon-button" id="ew-search-open" aria-label="Rechercher un plan ou un chantier">${ewIcon("search",23)}</button><button class="ew-icon-button" id="ew-scan" aria-label="Scanner un QR code">${ewIcon("scan",23)}</button><button class="ew-icon-button" id="ew-notifs" aria-label="Notifications">${ewIcon('bell',23)}${notifCount?'<span class="ew-notif-dot"></span>':''}</button><button class="ew-icon-button" id="ew-account" aria-label="Compte">${ewIcon('user',23)}</button></div></div>${canManageAccounts()?'<p class="warning" id="plan-storage-warning" role="alert" hidden></p>':''}<main class="ew-content" id="view"></main></div><nav class="ew-bottom-nav${profile.role==='terrain'?' ew-site-nav':''}" aria-label="Navigation principale" style="--ew-nav-items:${nav.length}">${nav.map(t=>`<button class="${tab===t[0]?'active':''}" data-tab="${t[0]}">${ewIcon(t[1],22)}<span>${t[2]}</span></button>`).join('')}</nav></div>`);
 $$('[data-tab]').forEach(el=>el.onclick=()=>{tab=el.dataset.tab;render()});
 $('#ew-refresh').onclick=event=>refreshWorkspace(event.currentTarget);
 $('#ew-search-open').onclick=openSearch;$('#ew-scan').onclick=openScanner;
 $('#ew-notifs').onclick=async()=>{tab='notifications';render();await refreshNotificationList()};$('#ew-account').onclick=()=>{tab='account';render()};
 drawPlanStorageWarning();
 const pages={home:hasMySites()?renderMySites:renderHome,folders:renderFolders,documents:renderDocuments,annotations:()=>{$('#view').textContent='Chargement des annotations…';refreshNotificationList(true)},messages:renderDirectMessages,account:renderAccount,notifications:renderNotifications,backup:renderBackup,accounts:renderAccounts,trash:renderRecycleBin,offline:()=>window.EW_OFFLINE.render($('#view')).catch(error)};
 (pages[tab]||renderHome)();}
const roleWritableTables=new Set(['clients','end_clients','affairs','cabinets','documents','annotations','correction_requests','reports','notifications','direct_messages','affair_messages','affair_followers','my_active_affairs']);
function profileViewRows(person,workspace,people){
 const visibleToUser=row=>row.user_id===person.id;
 const fakeReferent=people.referent;
 const scoped=isLimited(person);
 const affairs=workspace.affairs.filter(a=>!scoped||person.allowed_affair_ids.includes(a.id));
 const affairIds=new Set(affairs.map(a=>a.id));
 const cabinets=workspace.cabinets.filter(c=>affairIds.has(c.affair_id));
 const cabinetIds=new Set(cabinets.map(c=>c.id));
 const documents=workspace.documents.filter(d=>cabinetIds.has(d.cabinet_id)&&
  (['published','archived'].includes(d.status)||hasPermission('upload',person)||canPublish(person)));
 const documentIds=new Set(documents.map(d=>d.id));
 return {
  affairs:affairs.map(a=>({...a,referent_id:a.referent_id?fakeReferent.id:null})),cabinets,documents,
  clients:workspace.clients.filter(c=>!scoped||affairs.some(a=>a.client_id===c.id)),
  end_clients:workspace.end_clients.filter(c=>!scoped||affairs.some(a=>a.end_client_id===c.id)),
  profiles:Object.values(people),
  notifications:workspace.notifications.filter(n=>n.recipient_id===person.id),
  annotations:workspace.annotations.filter(n=>documentIds.has(n.document_id)&&(n.visibility==='shared'||n.author_id===person.id)),
  reports:workspace.reports.filter(n=>cabinetIds.has(n.cabinet_id)),
  correction_requests:workspace.correction_requests.filter(n=>documentIds.has(n.document_id)&&(n.author_id===person.id||n.referent_id===person.id)),
  my_active_affairs:workspace.my_active_affairs.filter(visibleToUser),
  affair_followers:workspace.affair_followers.filter(visibleToUser),
  direct_messages:workspace.direct_messages.filter(row=>[row.sender_id,row.recipient_id].includes(person.id)),
  affair_messages:workspace.affair_messages.filter(n=>affairIds.has(n.affair_id)&&[n.participant_id,n.referent_id].includes(person.id))
 };
}
async function openProfileSwitcher(){
 if(!canManageAccounts()||profileDialog?.open)return;
 if(!navigator.onLine){alertBox('Reconnecte-toi pour consulter les vrais schémas.',true);return}
 const adminId=currentUser.id,dialog=document.createElement('dialog');
 dialog.className='ew-profile-dialog';
 dialog.setAttribute('aria-label','Voir comme');
 dialog.innerHTML=`<div class="ew-profile-dialog-bar">
  <label for="ew-real-role">Voir comme</label>
  <select id="ew-real-role">${Object.entries(roleNames).map(([role,label])=>`<option value="${role}">${label}</option>`).join('')}</select>
  <button type="button" class="secondary">Retour Admin</button>
 </div>
 <div class="ew-role-options"><span>Profil fictif · Essais isolés</span>
 <label hidden>Accès <select id="ew-view-affair"></select></label></div>
 <iframe title="Vue du profil sélectionné"></iframe>`;
 const frame=dialog.querySelector('iframe'),role=dialog.querySelector('#ew-real-role');
 const affair=dialog.querySelector('#ew-view-affair');
 let annotations;
 try{annotations=await q('annotations')}catch(err){error(err);return}
 if(currentUser?.id!==adminId||profileDialog?.open||!canManageAccounts())return;
 const workspace=structuredClone({...data,annotations}),files=new Map();
 const realDocuments=new Map(data.documents.map(d=>[d.id,d]));
 const symbols=q('electrical_symbols').catch(()=>[]);
 const chatSettings=chatRpc('settings').catch(()=>chatDefaultRoles);
 const people=Object.fromEntries(Object.entries(roleNames).map(([role,name])=>[role,{
  id:uuid(),full_name:name+' (essai)',role,active:true,permissions:accountDefaults[role],allowed_affair_ids:null
 }]));
 Object.assign(workspace,{notifications:[],reports:[],correction_requests:[],my_active_affairs:[],affair_followers:[],affair_messages:[],direct_messages:[]});
 let nonce,snapshot;
 const authorized=()=>dialog.open&&currentUser?.id===adminId&&canManageAccounts();
 function showProfile(){
  const person={...people[role.value],allowed_affair_ids:role.value==='terrain'&&affair.value?[affair.value]:null};
  const rows=profileViewRows(person,workspace,people),allowed=new Set(rows.affairs.map(a=>a.id));
  const cabinetsById=new Map(workspace.cabinets.map(c=>[c.id,c]));
  const affairsById=new Map(workspace.affairs.map(a=>[a.id,a]));
  const published=workspace.documents.filter(d=>d.status==='published').flatMap(d=>{
   const c=cabinetsById.get(d.cabinet_id),a=affairsById.get(c?.affair_id);
   if(!a||allowed.has(a.id))return [];
   return [{affair_id:a.id,affair_name:a.name,affair_year:a.year,client_name:workspace.clients.find(client=>client.id===a.client_id)?.name,
    end_client_name:workspace.end_clients.find(client=>client.id===a.end_client_id)?.name,
    cabinet_id:c.id,cabinet_name:c.name,public_token:c.public_token,document_id:d.id,
    filename:d.filename,revision:d.revision,storage_path:d.storage_path}];
  });
  const allowedPaths=new Set([...rows.documents,...published].map(d=>d.storage_path));
  snapshot={person,rows,published,files:[...files].filter(([path])=>allowedPaths.has(path))};
  nonce=uuid();
  const url=new URL('./',location.href);
  url.searchParams.set('ew-view',nonce);
  frame.src=url.href;
 }
 function selectRole(){
  affair.parentElement.hidden=role.value!=='terrain';
  showProfile();
 }
 const relay=async e=>{
  if(!authorized()||e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.nonce!==nonce)return;
  if(e.data.type==='ew-view-ready'){
   const ticket=nonce;
   const [electrical_symbols,roles]=await Promise.all([symbols,chatSettings]);
   if(authorized()&&nonce===ticket)frame.contentWindow.postMessage({type:'ew-view-data',nonce,...snapshot,
    rows:{...snapshot.rows,electrical_symbols,chatSettings:roles}},location.origin);
  }
  if(e.data.type==='ew-view-activity')handleActivity();
  if(e.data.type==='ew-view-changes'&&roleWritableTables.has(e.data.table)){
   const {table,put,remove}=e.data,deleted=new Set(remove),next=new Map(workspace[table].filter(row=>!deleted.has(row.id)).map(row=>[row.id,row]));
   for(const row of put)next.set(row.id,row);
   workspace[table]=[...next.values()];
  }
  if(e.data.type==='ew-view-upload'&&typeof e.data.path==='string'&&e.data.blob instanceof Blob)files.set(e.data.path,e.data.blob);
  if(e.data.type==='ew-view-pdf'){
   const ticket=nonce,request=e.data.request;
   const allowed=snapshot.rows.documents.some(d=>d.id===e.data.documentId)||snapshot.published.some(d=>d.document_id===e.data.documentId);
   const document=allowed&&realDocuments.get(e.data.documentId);
   if(!document)return;
   try{
    const url=await docUrl(document);
    if(authorized()&&nonce===ticket)frame.contentWindow.postMessage({type:'ew-view-url',nonce,request,url},location.origin);
   }catch(error){
    if(authorized()&&nonce===ticket)frame.contentWindow.postMessage({type:'ew-view-url',nonce,request,error:error.message},location.origin);
   }
  }
 };
 affair.replaceChildren(new Option('Tous les dossiers',''),...data.affairs.map(a=>new Option(a.name,a.id)));
 role.onchange=selectRole;affair.onchange=showProfile;
 dialog.querySelector('button').onclick=()=>dialog.close();
 window.addEventListener('message',relay);
 dialog.addEventListener('close',()=>{
  window.removeEventListener('message',relay);profileDialog=null;dialog.remove();
  $('#ew-profile-entry')?.focus();
 },{once:true});
 document.body.append(dialog);
 profileDialog=dialog;
 dialog.showModal();
 selectRole();
}
let roleClientFiles=new Map();
const roleFileUrls=new Map();
const draftValues=new Map();
const roleDraftStorage={
 getItem:key=>draftValues.get(key),
 setItem:(key,value)=>draftValues.set(key,value),
 removeItem:key=>draftValues.delete(key)
};
function createRoleClient(){
 const send=(type,values)=>window.parent.postMessage({type,nonce:viewNonce,...values},location.origin);
 const failure=message=>({error:{message}});
 const blocked=()=>failure('Cette action est indisponible dans le profil fictif.');
 const changes=(table,put,remove=[])=>{
  const before=data[table]||[],removed=new Set(remove),next=new Map(before.filter(row=>!removed.has(row.id)).map(row=>[row.id,row]));
  for(const row of put)next.set(row.id,row);
  data[table]=[...next.values()];
  send('ew-view-changes',{table,put,remove});
  if(table==='annotations'){
   for(const documentId of new Set([...put,...before.filter(row=>removed.has(row.id))].filter(row=>row.visibility==='shared').map(row=>row.document_id)))syncFakeRequest(documentId);
  }
 };
 const stamp=()=>new Date().toISOString();
 const newRow=value=>({id:uuid(),created_at:stamp(),...value});
 const annotations=id=>(data.annotations||[]).filter(row=>row.document_id===id);
 const notify=(recipient,kind,body,url)=>{
  if(recipient)changes('notifications',[newRow({recipient_id:recipient,kind,body,url,is_read:false})]);
 };
 function syncFakeRequest(documentId){
  if(!hasPermission('send'))return;
  const document=documentById(documentId);
  const referent=affairById(cabinetById(document?.cabinet_id)?.affair_id)?.referent_id;
  if(!referent)return;
  const pages=annotations(documentId).filter(row=>row.author_id===currentUser.id&&row.visibility==='shared'&&row.status!=='closed'&&hasAnnotationContent(row));
  const existing=data.correction_requests.find(r=>r.document_id===documentId&&r.author_id===currentUser.id);
  if(JSON.stringify(existing?.pages)===JSON.stringify(pages)||(!existing&&!pages.length))return;
  const request={...existing||newRow({document_id:documentId,author_id:currentUser.id}),author_name:profile.full_name,referent_id:referent,
   pages,status:pages.length?'unseen':'done',submitted_at:stamp()};
  changes('correction_requests',[request]);
  if(pages.length&&referent!==currentUser.id)notify(referent,'correction_schema',document.filename,'?correction='+request.id);
 }
 function rpc(name,args){
  if(name==='direct_chat')return fakeChat(args.p_action,args.p_args,changes);
  const document=documentById(args.p_document||args.p_document_id||args.p_id);
  if(name==='offline_snapshot'&&document&&!document.catalogueOnly){
   const current=orderedDocuments(data.documents.filter(row=>row.cabinet_id===document.cabinet_id&&row.status==='published'))[0]||document;
   return {data:{document,current,rows:annotations(document.id)}};
  }
  if(name==='sync_offline_annotation'&&document&&!document.catalogueOnly&&hasPermission('annotate')){
   const old=annotations(document.id).filter(row=>row.author_id===currentUser.id&&row.page===args.p_page
    &&row.visibility===args.p_visibility&&isDrawing(row));
   const row={...old[0]||newRow({document_id:document.id,author_id:currentUser.id,page:args.p_page,visibility:args.p_visibility}),
    content:args.p_content,status:'open'};
   changes('annotations',[row],old.slice(1).map(item=>item.id));
   return {data:{status:'synced',rows:annotations(document.id)}};
  }
  if(name==='clear_own_page_annotations'&&document&&hasPermission('annotate')){
   const ids=new Set((args.p_expected||[]).map(row=>row.id));
   const removed=annotations(document.id).filter(row=>row.author_id===currentUser.id&&row.page===args.p_page&&ids.has(row.id)).map(row=>row.id);
   changes('annotations',[],removed);return {data:removed};
  }
  if(name==='submit_corrections'&&document&&hasPermission('send')){
   syncFakeRequest(document.id);return {data:null};
  }
  if(name==='set_shared_annotation_status'){
   const note=data.annotations.find(row=>row.id===args.p_annotation&&row.content===args.p_content&&row.visibility==='shared'&&row.status==='open');
   const plan=documentById(note?.document_id);
   if(!note||!canReviewPlan(plan))return blocked();
   const pages=annotations(plan.id).filter(row=>row.author_id===note.author_id&&row.visibility==='shared'&&row.status==='open'&&hasAnnotationContent(row));
   const existing=data.correction_requests.find(row=>row.author_id===note.author_id&&row.document_id===plan.id);
   const request={...existing||newRow({document_id:plan.id,author_id:note.author_id,referent_id:currentUser.id}),
    pages,status:args.p_status,submitted_at:stamp(),review_comment:args.p_comment};
   changes('correction_requests',[request]);
   notify(request.author_id,'correction_feedback',plan.filename,'?correction='+request.id);
   return {data:true};
  }
  if(name==='set_correction_status'&&hasPermission('review')){
   const request=data.correction_requests.find(row=>row.id===args.p_id&&canReviewPlan(documentById(row.document_id)));
   if(!request)return blocked();
   changes('correction_requests',[{...request,status:args.p_status,review_comment:args.p_comment}]);
   notify(request.author_id,'correction_feedback',documentById(request.document_id)?.filename,'?correction='+request.id);
   return {data:true};
  }
  if(name==='publish_document'&&canPublish()&&document?.status==='draft'
    &&args.p_public_path===document.cabinet_id+'/'+document.id+'.pdf'&&roleClientFiles.has(args.p_public_path)){
   const earlier=data.documents.filter(row=>row.cabinet_id===document.cabinet_id&&row.status==='published');
   changes('documents',[...earlier.map(row=>({...row,status:'archived'})),{
    ...document,status:'published',draft_storage_path:document.storage_path,storage_path:args.p_public_path,published_at:stamp(),published_by:currentUser.id
   }]);
   return {data:true};
  }
  return blocked();
 }
 return {
  from(table){
   let single=false,mutation,sorts=[],filters=[],bounds;
   const query={
    select:()=>query,abortSignal:()=>query,
    eq:(field,value)=>{filters.push(row=>row[field]===value||(typeof value==='string'&&row[field]&&typeof row[field]==='object'&&JSON.stringify(row[field])===value));return query},
    is:(field,value)=>{filters.push(row=>(row[field]??null)===value);return query},
    order:(field,{ascending=true}={})=>{sorts.push([field,ascending]);return query},
    range:(from,to)=>{bounds=[from,to+1];return query},
    limit:count=>{bounds=[0,count];return query},
    single:()=>{single=true;return query},
    maybeSingle:()=>{single=true;return query},
    insert:value=>mutate('insert',value),update:value=>mutate('update',value),delete:()=>mutate('delete'),
    then(resolve,reject){
     const result=Promise.resolve().then(run);
     return result.then(resolve,reject);
    }
   };
   function mutate(type,value){mutation={type,value};return query}
   function run(){
    let rows=(data[table]||[]).filter(row=>filters.every(filter=>filter(row)));
    if(mutation){
     if(!roleWritableTables.has(table))return blocked();
     const {type,value}=mutation;
     if(type==='insert'){
      rows=(Array.isArray(value)?value:[value]).map(entry=>newRow({
       ...(table==='cabinets'?{public_token:uuid()}:{}),
       ...(table==='annotations'?{status:'open'}:{}),
       ...(table==='affair_messages'?{sender_id:currentUser.id}:{}),...entry
      }));
      changes(table,rows);
     }else if(type==='update'){
      rows=rows.map(row=>({...row,...value}));changes(table,rows);
     }else changes(table,[],rows.map(row=>row.id));
    }
    if(sorts.length)rows.sort((left,right)=>{
     for(const [field,ascending] of sorts){
      const diff=String(left[field]??'').localeCompare(String(right[field]??''),undefined,{numeric:true});
      if(diff)return ascending?diff:-diff;
     }
     return 0;
    });
    if(bounds)rows=rows.slice(...bounds);
    return {data:structuredClone(single?(rows[0]||null):rows),error:null};
   }
   return query;
  },
  rpc(name,args={}){
   const result=Promise.resolve().then(()=>rpc(name,args));
   result.abortSignal=()=>result;return result;
  },
  storage:{from:bucket=>({
   async upload(path,blob){
    if(bucket==='plans-drafts'?!hasPermission('upload'):bucket!=='plans-public'||!canPublish())return blocked();
    roleClientFiles.set(path,blob);
    send('ew-view-upload',{path,blob});return {data:{path}};
   },
   async download(path){
    const blob=roleClientFiles.get(path);
    if(blob)return {data:blob};
    const document=data.documents.find(row=>row.storage_path===path);
    if(!document)return blocked();
    const response=await fetch(await docUrl(document));
    return response.ok?{data:await response.blob()}:failure('Impossible de télécharger le PDF.');
   }
  })},
  functions:{invoke:async()=>blocked()},
  auth:{getUser:async()=>({data:{user:currentUser}}),signOut:async()=>blocked()},
 };
}
function previewPdfUrl(d){
 return new Promise((resolve,reject)=>{
  const request=uuid();
  const timer=setTimeout(()=>finish(null,'Impossible d’ouvrir ce PDF dans la vue de profil.'),10000);
  function finish(url,message){
   clearTimeout(timer);window.removeEventListener('message',receive);
   if(url)resolve(url);else reject(Error(message));
  }
  function receive(e){
   if(e.origin!==location.origin||e.source!==window.parent||e.data?.nonce!==viewNonce||
    e.data.type!=='ew-view-url'||e.data.request!==request)return;
   finish(e.data.url,e.data.error);
  }
  window.addEventListener('message',receive);
  window.parent.postMessage({type:'ew-view-pdf',nonce:viewNonce,request,documentId:d.id},location.origin);
 });
}
function initRoleView(){
 window.addEventListener('message',function receive(e){
  if(e.origin!==location.origin||e.source!==window.parent||e.data?.nonce!==viewNonce||e.data.type!=='ew-view-data')return;
  window.removeEventListener('message',receive);
  profile=e.data.person;currentUser={id:profile.id};data=e.data.rows;
  roleClientFiles=new Map(e.data.files||[]);setPublishedCatalogue(e.data.published||[]);
  loadMySites().then(render);
 });
 let last=0;
 for(const event of ['pointerdown','keydown','scroll']){
  window.addEventListener(event,()=>{
   if(Date.now()-last<1000)return;
   last=Date.now();
   window.parent.postMessage({type:'ew-view-activity',nonce:viewNonce},location.origin);
  },{passive:true});
 }
 window.parent.postMessage({type:'ew-view-ready',nonce:viewNonce},location.origin);
}
function renderMySites(showAll=false){
 const view=$('#view');
 const available=[...data.affairs,...catalogue.affairs];
 const affairs=showAll?available:available.filter(a=>activeSites.has(a.id));
 if(showAll)affairs.sort((a,b)=>a.name.localeCompare(b.name,'fr'));
 else affairs.sort((a,b)=>String(activeSites.get(b.id)).localeCompare(String(activeSites.get(a.id))));
 view.innerHTML=`<div class="ew-screen-title"><div><h1>${showAll?'Tous les chantiers':'Mes chantiers'}</h1></div>
  ${showAll?'<button type="button" class="secondary" id="backMySites">Mes chantiers</button>':''}</div>
  <div class="toolbar ew-my-sites-toolbar">
   <button type="button" class="secondary" id="findMySite">${ewIcon('search',18)} Rechercher</button>
   <button type="button" class="secondary" id="scanMySite">${ewIcon('scan',18)} Scanner un QR</button>
   ${showAll?'':'<button type="button" class="secondary" id="listAllSites">Tous les chantiers</button>'}
  </div>
  ${!showAll&&activeSitesUnavailable?'<p role="status">Liste personnelle indisponible. <button type="button" class="secondary" id="retryMySites">Réessayer</button></p>':''}
  ${publishedCatalogueUnavailable?'<p role="status">Une partie des chantiers est indisponible. <button type="button" class="secondary" id="retryCatalogue">Réessayer</button></p>':''}
  <div class="ew-list ew-my-sites" id="myActiveSites" ${showAll?'':'data-personal-sites'}>${affairs.map(a=>`<div class="ew-my-site">
    <button type="button" class="ew-recent" data-my-site="${esc(a.id)}">${ewIcon('folder',20)}
     <span class="ew-recent-main"><strong>${esc(a.name)}</strong><small>${esc([clientOf(a),a.year].filter(Boolean).join(' · '))}</small></span>
     ${ewIcon('chevron',17)}
    </button>
    ${!showAll?`<button type="button" class="secondary ew-my-site-remove" data-remove-my-site="${esc(a.id)}" aria-label="Retirer ${esc(a.name)} de mes chantiers" title="Fin de chantier">×</button>`:''}
   </div>`).join('')||`<p class="ew-empty">${showAll?'Aucun chantier disponible.':'Aucun chantier en cours. Ouvre un chantier par QR, recherche ou lien pour l’ajouter ici.'}</p>`}</div>`;
 $('#retryMySites',view)?.addEventListener('click',async event=>{
  const button=event.currentTarget;
  button.disabled=true;
  await loadMySites();
  if(button.isConnected)renderMySites();
 });
 $('#retryCatalogue',view)?.addEventListener('click',async event=>{
  const button=event.currentTarget;
  button.disabled=true;
  await loadPublishedCatalogue();
  if(button.isConnected)renderMySites(showAll);
 });
 $('#findMySite',view).onclick=openSearch;
 $('#scanMySite',view).onclick=openScanner;
 $('#listAllSites',view)?.addEventListener('click',()=>renderMySites(true));
 $('#backMySites',view)?.addEventListener('click',()=>renderMySites());
 $$('[data-my-site]',view).forEach(button=>button.onclick=()=>openAffair(button.dataset.mySite));
 $$('[data-remove-my-site]',view).forEach(button=>button.onclick=()=>removeMySite(button.dataset.removeMySite,button));
}
function renderSiteHome(affairId){
 const v=$('#view'),a=affairById(affairId);
 const cabinets=[...data.cabinets,...catalogue.cabinets].filter(c=>c.affair_id===affairId);
 const documents=[...data.documents,...catalogue.documents];
 v.innerHTML=`<div class="ew-screen-title"><div><h1>Chantier</h1></div>${hasMySites()?'<button type="button" class="secondary" id="backMySites">Mes chantiers</button>':''}</div>${a?`<section class="card" data-open-site="${esc(a.id)}"><h2>${esc(a.name)}</h2><p class="muted">${esc(clientOf(a)||'')}</p>${affairActions(a)}<div class="ew-list">${cabinets.map(c=>`<button class="ew-recent" data-site-cabinet="${esc(c.id)}"><span class="ew-recent-icon">${ewIcon('cabinet',26)}</span><span class="ew-recent-main"><strong>${esc(c.name)}</strong><span>${documents.filter(d=>d.cabinet_id===c.id).length} schéma(s)</span></span>${ewIcon('chevron',20)}</button>`).join('')||'<p>Aucune armoire disponible pour le moment.</p>'}</div></section>`:''}`;
 $('#backMySites',v)?.addEventListener('click',()=>renderMySites());
 bindAffairActions(v);
 $$('[data-site-cabinet]',v).forEach(b=>b.onclick=()=>{const cabinet=cabinetById(b.dataset.siteCabinet);if(cabinet)openCabinet(cabinet)});
}
function renderSiteCabinet(){
 tab='home';render();
 const c=cabinetById(selectedCabinet);if(!c)return;
 const a=affairById(c.affair_id),v=$('#view'),docs=orderedDocuments((c.catalogueOnly?catalogue.documents:data.documents).filter(d=>d.cabinet_id===c.id));
 v.innerHTML=`<div class="ew-screen-title"><div><small>${esc(a?.name||'Mon chantier')}</small><h1>${esc(c.name)}</h1></div><button class="secondary" id="siteBack">Retour au chantier</button></div><section class="card" data-open-cabinet="${esc(c.id)}"><h2>Schémas</h2>${a?affairActions(a):''}${c.public_token?'<button type="button" class="secondary" id="siteQr">Voir le QR code</button>':''}${docs.map(d=>`<div class="item"><strong>${esc(d.filename)}</strong><p>Rév. ${esc(String(d.revision).toUpperCase())} · ${d.status==='published'?'En vigueur':'Ancienne révision'}</p><div class="toolbar"><button class="secondary" data-site-view="${esc(d.id)}">Consulter</button>${!d.catalogueOnly&&hasPermission('annotate')?`<button data-site-edit="${esc(d.id)}">Modifier le schéma</button><button class="secondary" data-site-annotation="${esc(d.id)}">Commentaire de folio</button>`:''}${offlineIndicator(d,!d.catalogueOnly)}</div></div>`).join('')||'<p>Documentation en préparation.</p>'}</section>`;
 $('#siteBack',v).onclick=()=>a?openAffair(a.id):render();
 $('#siteQr',v)?.addEventListener('click',()=>{
  const dialog=modal(`<h2>QR code · ${esc(c.name)}</h2><div class="qrwrap"></div><label>Lien du QR code <input readonly></label>`);
  const url=publicUrl(c),input=$('input',dialog);
  makeQr($('.qrwrap',dialog),url);
  input.value=url;input.onclick=()=>input.select();
 });
 bindAffairActions(v);
 refreshOfflineIndicators(v);
 $$('[data-site-annotation]',v).forEach(b=>b.onclick=()=>openAnnotation(data.documents.find(d=>d.id===b.dataset.siteAnnotation)));
 $$('[data-site-view]',v).forEach(b=>b.onclick=()=>openCorrections(b.dataset.siteView,1));
 $$('[data-site-edit]',v).forEach(b=>b.onclick=async()=>{
  const d=data.documents.find(row=>row.id===b.dataset.siteEdit);if(!d||!canAccessDocument(d)||!hasPermission('annotate'))return;
  b.disabled=true;try{await window.EW_OFFLINE.onlineEditor(d)}catch(err){error(err)}finally{b.disabled=false}
 });
}
function renderHome(){const v=$('#view');
 const last=data.cabinets.slice().reverse().slice(0,4);
 const stat=(kind,label,value)=>`<div class="ew-stat" data-open="${kind}"><span class="ew-stat-icon">${ewIcon(kind==='clients'?'users':kind==='affairs'?'briefcase':kind==='cabinets'?'cabinet':'file',25)}</span><span class="ew-stat-label">${label}</span><strong>${value}</strong>${ewIcon('chevron',17)}</div>`;
 v.innerHTML=`<section class="ew-hero"><div class="ew-hero-top"><h1>Bonjour ${esc(profile.full_name)}</h1><span class="ew-admin-pill">${ewIcon('shield',15)} ${esc(profile.role)}</span></div></section>
 ${!roleContext&&canManageAccounts()?'<button type="button" class="secondary ew-profile-entry" id="ew-profile-entry">Voir comme</button>':''}
 <button type="button" class="ew-search ew-search-trigger" id="ew-global-search">${ewIcon('search',22)}<span>Rechercher un plan, une armoire ou un chantier</span></button>
 <div class="ew-stats">${stat('clients','Clients',data.clients.length)}${stat('affairs','Affaires',data.affairs.length)}${stat('cabinets','Armoires',data.cabinets.length)}${stat('documents','Documents',data.documents.length)}</div>
 <section class="ew-section"><div class="ew-section-header"><h2>Armoires récentes</h2><button data-action="folders">Voir tout ${ewIcon('chevron',18)}</button></div><div class="ew-list">${last.map(c=>{const a=affairById(c.affair_id),cl=data.clients.find(x=>x.id===a?.client_id),pub=data.documents.find(d=>d.cabinet_id===c.id&&d.status==='published');return `<button class="ew-recent" data-cabinet="${c.id}"><span class="ew-recent-icon">${ewIcon('cabinet',28)}</span><span class="ew-recent-main"><small>${esc(cl?.name||'Client')} · ${esc(a?.year||'')}</small><strong>${esc(a?.name||'Affaire')}</strong><span>${esc(c.name)}</span></span><span class="ew-recent-right"><em class="ew-status ${pub?'is-live':''}">${pub?'PDF publié':'En préparation'}</em>${ewIcon('chevron',19)}</span></button>`}).join('')||'<p class="ew-empty">Aucune armoire. Vous pouvez créer votre première affaire.</p>'}</div></section>
 ${!roleContext&&isCreator()?`<button class="ew-fab" data-action="create" aria-label="Créer une affaire">${ewIcon('plus',24)}</button>`:''}`;
 $('#ew-profile-entry')?.addEventListener('click',openProfileSwitcher);
 buttonEvents({create:openCreateAffair,folders:()=>{tab='folders';render()}});
 $$('[data-cabinet]').forEach(b=>b.onclick=()=>{selectedCabinet=b.dataset.cabinet;renderCabinet()});
 $$('[data-open]').forEach(b=>b.onclick=()=>{tab=b.dataset.open==='clients'||b.dataset.open==='affairs'||b.dataset.open==='cabinets'?'folders':'documents';render()});
 $('#ew-global-search').onclick=openSearch;
}
const openFolderGroups=new Set();
function renderFolders(){
 const view=$('#view'),editable=isCreator(),manager=!roleContext&&isManager();
 view.innerHTML=`<div class="ew-screen-title"><div><h1>Mes dossiers</h1></div>
  ${editable?'<button data-action="create">+ Nouvelle affaire</button>':''}</div>
  <div class="ew-search">${ewIcon('search',22)}<input id="filterCabinet" type="search" placeholder="Rechercher dans les dossiers…" aria-label="Rechercher"></div>
  <div id="foldersList" class="ew-folder-tree"></div>`;
 const input=$('#filterCabinet',view),list=$('#foldersList',view);
 const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const byName=(a,b)=>a.label.localeCompare(b.label,'fr',{numeric:true});
 const group=(map,id,label)=>{
  if(!map.has(id))map.set(id,{id,label,children:new Map(),count:0});
  return map.get(id);
 };
 const cabinetRows=new Map();
 for(const cabinet of data.cabinets){
  if(!cabinetRows.has(cabinet.affair_id))cabinetRows.set(cabinet.affair_id,[]);
  cabinetRows.get(cabinet.affair_id).push(cabinet);
 }
 const clients=new Map(data.clients.map(c=>[c.id,c.name]));
 const finalClients=new Map(data.end_clients.map(c=>[c.id,c.name]));
 function details(node,path,icon,body,searching){
  const key=JSON.stringify([...path,node.id]),open=searching||openFolderGroups.has(key);
  return `<details class="ew-folder-group" data-folder-key="${esc(key)}" ${open?'open':''}>
   <summary>${ewIcon('chevron',16)}${ewIcon(icon,18)}<strong>${esc(node.label)}</strong>
   <span class="ew-folder-total" aria-label="${node.count} armoire(s)">${node.count}</span></summary>
   <div class="ew-folder-children">${body}</div>
  </details>`;
 }
 function draw(){
  const terms=normalize(input.value).trim().split(/\s+/).filter(Boolean),searching=terms.length>0;
  const tree=new Map();
  for(const affair of data.affairs){
   const client=clients.get(affair.client_id)||'Client';
   const year=String(affair.year||'Sans année');
   const final=finalClients.get(affair.end_client_id)||'Sans client final';
   const common=[client,year,final,affair.name].join(' ');
   const all=cabinetRows.get(affair.id)||[];
   const cabinets=all.filter(c=>terms.every(term=>normalize(common+' '+c.name).includes(term)));
   const empty=!all.length&&(editable||manager)&&terms.every(term=>normalize(common).includes(term));
   if(!cabinets.length&&!empty)continue;
   const clientNode=group(tree,affair.client_id||'',client);
   const yearNode=group(clientNode.children,year,year);
   const finalNode=group(yearNode.children,affair.end_client_id||'',final);
   for(const node of [clientNode,yearNode,finalNode])node.count+=cabinets.length;
   finalNode.children.set(affair.id,{affair,label:affair.name,cabinets});
  }
  const affairRows=node=>[...node.children.values()].sort(byName).map(({affair,label,cabinets})=>`
   <section class="ew-folder-affair">
    <h2>${esc(label)}</h2>
    ${cabinets.length?cabinets.slice().sort((a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true})).map(c=>`
     <button type="button" class="ew-folder-cabinet" data-cabinet="${esc(c.id)}">
      ${ewIcon('cabinet',18)}<span>${esc(c.name)}</span>${ewIcon('chevron',16)}
     </button>`).join(''):`
     <p class="ew-folder-empty">Aucune armoire</p>
     <div class="toolbar">
      ${editable?`<button class="secondary" data-add-empty-affair="${esc(affair.id)}">Ajouter une armoire</button>`:''}
      ${manager?`<button class="secondary" data-empty-affair="${esc(affair.id)}">Supprimer l’affaire</button>`:''}
     </div>`}
   </section>`).join('');
  const finalRows=(node,path)=>[...node.children.values()].sort(byName).map(final=>details(final,path,'users',affairRows(final),searching)).join('');
  const yearRows=node=>[...node.children.values()].sort((a,b)=>(Number(b.id)||0)-(Number(a.id)||0)).map(year=>details(year,[node.id],'folder',finalRows(year,[node.id,year.id]),searching)).join('');
  list.innerHTML=[...tree.values()].sort(byName).map(node=>details(node,[],'briefcase',yearRows(node),searching)).join('')||
   `<p class="ew-empty">${searching?'Aucun dossier trouvé.':'Aucun dossier disponible.'}</p>`;
  if(!searching)$$('details',list).forEach(group=>group.addEventListener('toggle',()=>{
   if(group.open)openFolderGroups.add(group.dataset.folderKey);else openFolderGroups.delete(group.dataset.folderKey);
  }));
 }
 list.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.dataset.cabinet){const cabinet=cabinetById(button.dataset.cabinet);if(cabinet)openCabinet(cabinet)}
  if(button.dataset.addEmptyAffair)openAddCabinet(affairById(button.dataset.addEmptyAffair));
  if(button.dataset.emptyAffair){const a=affairById(button.dataset.emptyAffair);if(a)changeTrash('affair',a.id,a.name,true)}
 });
 input.oninput=draw;draw();buttonEvents({create:openCreateAffair});
}
function askUnsaved(saveLabel='Enregistrer'){
 const existing=document.querySelector('.ew-unsaved-dialog[open]');
 if(existing)return Promise.resolve('cancel');
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');
  dialog.className='ew-unsaved-dialog';
  dialog.setAttribute('aria-label','Modifications non enregistrées');
  dialog.innerHTML=`<h2>Modifications non enregistrées</h2>
   <p>Veux-tu les enregistrer avant de fermer ?</p>
   <div class="ew-unsaved-actions">
    <button type="button" data-choice="save">${esc(saveLabel)}</button>
    <button type="button" class="secondary" data-choice="discard">Fermer sans enregistrer</button>
    <button type="button" class="secondary" data-choice="cancel" autofocus>Annuler</button>
   </div>`;
  let answer='cancel';
  dialog.addEventListener('click',event=>{
   const button=event.target.closest('[data-choice]');
   if(button){answer=button.dataset.choice;dialog.close()}
  });
  dialog.addEventListener('close',()=>{dialog.remove();resolve(answer)},{once:true});
  document.body.append(dialog);dialog.showModal();
 });
}
window.EW_UNSAVED={ask:askUnsaved};
function snapshotForm(form){
 return JSON.stringify([...form.elements].filter(el=>el.matches('input:not([type=hidden]),textarea,select')).map(el=>{
  if(el.type==='checkbox'||el.type==='radio')return el.checked;
  if(el.type==='file')return [...el.files].map(f=>[f.name,f.lastModified,f.size]);
  if(el.multiple)return [...el.selectedOptions].map(option=>option.value);
  return el.value;
 }));
}
function modal(html){
 const bg=document.createElement('div');
 bg.className='modal-bg';
 bg.innerHTML=`<div class="modal"><div class="row between"><b>ElecWork Plan</b><button type="button" class="secondary" data-close>Fermer</button></div>${html}</div>`;
 document.body.appendChild(bg);
 const initial=new Map();
 queueMicrotask(()=>{$$('form',bg).forEach(form=>initial.set(form,snapshotForm(form)))});
 let asking=false;
 async function close(){
  if(asking)return;
  const form=$$('form',bg).find(f=>!f.matches('[data-close-ignore]')&&initial.has(f)&&snapshotForm(f)!==initial.get(f));
  const options=bg.closeOptions;
  const submit=form&&[...form.elements].find(el=>el.type==='submit');
  if(options?.busy?.()||submit?.disabled)return;
  if(!(options?options.dirty():form)){bg.remove();return}
  asking=true;
  const choice=await askUnsaved(options?.saveLabel);
  asking=false;
  if(!bg.isConnected)return;
  if(choice==='discard')bg.remove();
  if(choice==='save'){
   if(options?.save)await options.save();
   else if(form)form.requestSubmit(submit);
  }
 }
 $('[data-close]',bg).onclick=close;
 bg.addEventListener('click',e=>{if(e.target===bg)close()});
 return bg;
}
function affairActions(a){
 return `<div class="toolbar ew-affair-actions"><button type="button" class="secondary" data-site-link="${esc(a.id)}">Lien du chantier</button>${a.referent_id?`<button type="button" class="secondary" data-site-messages="${esc(a.id)}">${a.referent_id===currentUser.id?'Messages du chantier':'Écrire au référent'}</button>`:''}</div>`;
}
function bindAffairActions(container){
 $$('[data-site-link]',container).forEach(button=>button.onclick=()=>showLink(button.dataset.siteLink));
 $$('[data-site-messages]',container).forEach(button=>button.onclick=()=>openAffairMessages(affairById(button.dataset.siteMessages)));
}
function openAffairMessages(affair){
 if(!affair?.referent_id)return;
 const owner=currentUser.id,isReferent=owner===affair.referent_id;
 const m=modal(`<h2>${esc(affair.name)}</h2><p>${isReferent?'Messages du chantier':'Conversation avec '+esc(data.profiles.find(p=>p.id===affair.referent_id)?.full_name||'le référent')}</p>
 <label id="threadPicker" hidden>Correspondant <select id="threadParticipant"></select></label>
 <div class="ew-site-messages" role="log" aria-label="Messages"></div>
 <form><label for="siteMessage">Message</label><textarea id="siteMessage" maxlength="2000" rows="3" required></textarea><button type="submit">Envoyer</button></form>
 <p class="muted" role="status">Chargement…</p>`);
 const area=$('.ew-site-messages',m),form=$('form',m),picker=$('select',m),input=$('textarea',m),status=$('[role=status]',m),send=$('form button',m);
 let rows=[],participant=isReferent?null:owner,request=0,renderedKey='',closeAfterSend=false;
 m.closeOptions={dirty:()=>!!input.value.trim(),busy:()=>send.disabled,saveLabel:'Envoyer et fermer',save:()=>{
  if(!participant||!form.reportValidity())return;
  closeAfterSend=true;form.requestSubmit();
 }};
 if(isReferent){$('#threadPicker',m).hidden=false;form.hidden=true}
 function renderMessages(){
  const thread=rows.filter(row=>row.participant_id===participant).slice().reverse();
  const key=participant+':'+thread.map(row=>row.id).join(',');
  if(key===renderedKey)return;renderedKey=key;
  area.innerHTML=thread.length?thread.map(row=>{
   const name=row.sender_id===owner?'Moi':data.profiles.find(person=>person.id===row.sender_id)?.full_name||(isReferent?'Intervenant':'Référent');
   return `<article class="${row.sender_id===owner?'is-mine':''}"><small>${esc(name)} · ${fmt(row.created_at)}</small><p>${esc(row.content)}</p></article>`;
  }).join(''):'<p class="muted">Aucun message.</p>';
  area.scrollTop=area.scrollHeight;
  form.hidden=!participant;
 }
 async function refresh(){
  const version=++request;
  try{
   const result=await sb.from('affair_messages').select('id,participant_id,sender_id,content,created_at')
    .eq('affair_id',affair.id).order('created_at',{ascending:false}).order('id',{ascending:false}).range(0,199).abortSignal(AbortSignal.timeout(8000));
   if(result.error)throw result.error;
   if(version!==request||!m.isConnected||currentUser?.id!==owner)return;
   rows=result.data||[];
   if(isReferent){
    const people=[...new Set(rows.map(row=>row.participant_id))];
    if(!people.includes(participant))participant=people[0]||null;
    picker.innerHTML=people.map((id,i)=>`<option value="${esc(id)}">${esc(data.profiles.find(p=>p.id===id)?.full_name||'Intervenant '+(i+1))}</option>`).join('');
    picker.value=participant||'';
   }
   status.textContent='';renderMessages();
  }catch(err){if(version===request)status.textContent=err.message||'Messages indisponibles.'}
 }
 picker.onchange=()=>{participant=picker.value;input.value='';renderMessages()};
 form.onsubmit=async e=>{
  e.preventDefault();const content=input.value.trim(),receiver=participant;
  if(!receiver||!content||currentUser?.id!==owner)return;
  send.disabled=picker.disabled=input.disabled=true;
  try{
   const result=await sb.from('affair_messages').insert({affair_id:affair.id,referent_id:affair.referent_id,participant_id:receiver,content});
   if(result.error)throw result.error;
   input.value='';
   if(closeAfterSend)m.remove();else await refresh();
  }catch(err){status.textContent=err.message||'Le message n’a pas été envoyé.'}
  finally{closeAfterSend=false;send.disabled=picker.disabled=input.disabled=false}
 };
 refresh();
 const interval=setInterval(()=>{if(!m.isConnected||currentUser?.id!==owner){clearInterval(interval);m.remove();return}if(!document.hidden&&!send.disabled)refresh()},8000);
}
function openSearch(){
 if(document.querySelector('.ew-search-menu[open]'))return;
 const trigger=document.activeElement,dialog=document.createElement('dialog');
 dialog.className='ew-search-menu';
 dialog.setAttribute('aria-label','Rechercher un plan ou un chantier');
 dialog.innerHTML=`<div class="ew-search-field" role="search">
  ${ewIcon('search',21)}
  <input id="siteSearch" aria-label="Plan, armoire ou chantier" type="search" autocomplete="off" placeholder="Plan, armoire ou chantier">
  <button type="button" class="secondary ew-search-close" aria-label="Fermer">×</button>
 </div>
 <div id="siteSearchResults" class="ew-search-results" hidden></div>
 <p class="ew-search-status" role="status" aria-live="polite"></p>`;
 const input=$('input',dialog),list=$('#siteSearchResults',dialog),status=$('[role=status]',dialog);
 const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const affairContext=a=>[clientOf(a),a?.end_client_name||data.end_clients.find(c=>c.id===a?.end_client_id)?.name,a?.name].filter(Boolean).join(' · ');
 const entries=[
  ...[...data.affairs,...catalogue.affairs].map(a=>({type:'Chantier',icon:'briefcase',label:a.name,context:affairContext(a),subtitle:clientOf(a),open:()=>openAffair(a.id)})),
  ...[...data.cabinets,...catalogue.cabinets].map(c=>{
   const a=affairById(c.affair_id);
   return {type:'Armoire',icon:'cabinet',label:c.name,context:affairContext(a),subtitle:a?.name,open:()=>openCabinet(c)};
  }),
  ...orderedDocuments([...data.documents.filter(canAccessDocument),...catalogue.documents]).map(d=>{
   const c=cabinetById(d.cabinet_id);
   return {type:'Plan',icon:'file',document:d,label:d.filename,context:[c?.name,affairContext(affairById(c?.affair_id)),'Rév. '+d.revision].filter(Boolean).join(' · '),
    subtitle:[c?.name,d.revision?'Rév. '+d.revision:''].filter(Boolean).join(' · '),open:()=>isSiteView()?openCorrections(d.id,1):openDocument(d.id)};
  }),
 ].map(entry=>({...entry,key:normalize(entry.label),haystack:normalize(entry.label+' '+entry.context)}));
 const initialLimit=4;
 let hits=[],limit=initialLimit;
 function openHit(index){
  if(!dialog.open||!hits[index])return;
  const result=hits[index];dialog.close();result.open();
 }
 function draw(){
  list.hidden=!hits.length;
  list.innerHTML=hits.slice(0,limit).map(({type,icon,label,subtitle,document},i)=>`<button type="button" class="ew-search-result" data-search-result="${i}">${ewIcon(icon,19)}
   <span class="ew-search-result-text"><strong>${esc(label)}</strong>${subtitle?`<small>${esc(subtitle)}</small>`:''}${document?offlineIndicator(document):''}</span>
   <span class="ew-search-result-type">${type}</span>
  </button>`).join('')+(hits.length>limit?`<button type="button" class="ew-search-more">Afficher plus (${hits.length-limit})</button>`:'');
  refreshOfflineIndicators(list);
 }
 function search(){
  const query=normalize(input.value).trim(),terms=query.split(/\s+/).filter(Boolean);
  const rank=entry=>entry.key===query?0:entry.key.startsWith(query)?1:terms.every(t=>entry.key.includes(t))?2:3;
  hits=terms.length?entries.filter(entry=>terms.every(t=>entry.haystack.includes(t))).sort((a,b)=>rank(a)-rank(b)):[];
  limit=initialLimit;
  status.textContent=query?(hits.length===0?'Aucun résultat.':hits.length+' résultat'+(hits.length===1?'':'s')):'';
  status.classList.toggle('ew-search-no-results',!!query&&!hits.length);
  draw();
 }
 list.addEventListener('click',event=>{
  const result=event.target.closest('[data-search-result]');
  if(result){openHit(Number(result.dataset.searchResult));return}
  if(event.target.closest('.ew-search-more')){
   const first=limit;limit+=12;draw();$('[data-search-result="'+first+'"]',list)?.focus();
  }
 });
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&event.target===input&&hits.length){event.preventDefault();openHit(0);return}
  if(!['ArrowDown','ArrowUp'].includes(event.key))return;
  const options=[input,...$$('button',list)],index=options.indexOf(document.activeElement);
  if(index<0)return;
  const next=options[index+(event.key==='ArrowDown'?1:-1)];
  if(next){event.preventDefault();next.focus()}
 });
 input.addEventListener('input',search);
 $('.ew-search-close',dialog).onclick=()=>dialog.close();
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
 const viewport=window.visualViewport;
 function resize(){
  const triggerBottom=trigger instanceof HTMLElement?trigger.getBoundingClientRect().bottom+8:72;
  const height=viewport?.height??window.innerHeight;
  const top=Math.max(12,Math.min(96,triggerBottom,Math.max(12,height-180)));
  dialog.style.setProperty('--search-top',top+'px');
  dialog.style.setProperty('--search-height',Math.max(128,height-top-12)+'px');
 }
 dialog.addEventListener('close',()=>{
  viewport?.removeEventListener('resize',resize);
  window.removeEventListener('resize',resize);
  dialog.remove();
 },{once:true});
 document.body.append(dialog);resize();dialog.showModal();input.focus();
 viewport?.addEventListener('resize',resize);window.addEventListener('resize',resize);
}
function parseAppQr(value){
 try{
  const url=new URL(value.trim()),root=new URL('./',location.href);
  if(url.origin!==root.origin||![root.pathname,root.pathname+'index.html'].includes(url.pathname))return null;
  const token=url.searchParams.get('qr'),affair=url.searchParams.get('chantier');
  if(isUuid(token))return {token};
  if(isUuid(affair))return {affair};
 }catch{}
 return null;
}
function openScanner(){
 const m=modal('<h2>Scanner un QR code</h2><video class="ew-qr-camera" playsinline muted></video><p role="status">Autorise l’accès à l’appareil photo.</p><form data-close-ignore><label for="scanLink">Ou coller le lien du QR</label><input id="scanLink" type="url" required><button>Ouvrir</button></form>');
 const video=$('video',m),status=$('[role=status]',m),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 const owner=currentUser.id;
 let stream,frame,closed=false,last=0;
 function stop(){
  closed=true;cancelAnimationFrame(frame);stream?.getTracks().forEach(track=>track.stop());
  video.srcObject=null;observer.disconnect();
 }
 const observer=new MutationObserver(()=>{if(!m.isConnected)stop()});
 observer.observe(document.body,{childList:true});
 function openLink(value){
  const found=parseAppQr(value);
  if(!found){status.textContent='QR code ElecWork Plan attendu.';return false}
  stop();m.remove();
  if(currentUser?.id!==owner)return true;
  if(found.affair)openAffair(found.affair);
  else openQr(found.token);
  return true;
 }
 $('form',m).onsubmit=e=>{e.preventDefault();openLink($('input',m).value)};
 function scan(now){
  if(closed)return;
  if(now-last>150&&video.readyState>=2){
   last=now;const scale=Math.min(1,640/Math.max(video.videoWidth,video.videoHeight));
   canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
   ctx.drawImage(video,0,0,canvas.width,canvas.height);
   const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),result=window.jsQR(pixels.data,pixels.width,pixels.height);
   if(result?.data&&openLink(result.data))return;
  }
  frame=requestAnimationFrame(scan);
 }
 (async()=>{
  try{
   if(!navigator.mediaDevices?.getUserMedia||!window.jsQR)throw Error('Caméra indisponible sur cet appareil.');
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(closed||!m.isConnected){stream.getTracks().forEach(track=>track.stop());return}
   video.srcObject=stream;await video.play();if(closed)return;
   status.textContent='Place le QR code dans le cadre.';frame=requestAnimationFrame(scan);
  }catch{stop();video.hidden=true;status.textContent='Caméra indisponible. Tu peux coller le lien du QR.'}
 })();
}

function openCreateAffair(){if(!isCreator())return;let stage=0,model={client:'',end:'',year:String(new Date().getFullYear()),affair:'',referent:'',cabinets:['']};const m=modal('<div id="wizard"></div>');const w=$('#wizard',m);
 const draftKey='ew-new-affair-draft:'+currentUser.id,draftStorage=roleContext?roleDraftStorage:personalDevice?localStorage:sessionStorage;
 let wizardDirty=false,captureStep=()=>{};
 try{
  const draft=JSON.parse(draftStorage.getItem(draftKey)||'null');
  if(draft?.model&&Array.isArray(draft.model.cabinets)&&Number.isInteger(draft.stage)&&draft.stage>=0&&draft.stage<=5){
   model=draft.model;stage=draft.stage;
  }
 }catch(_){}
 for(const event of ['input','change'])w.addEventListener(event,()=>{wizardDirty=true});
 w.addEventListener('click',event=>{if(event.target.closest('#plus,[data-remove]'))wizardDirty=true});
 m.closeOptions={dirty:()=>wizardDirty,busy:()=>stage===5&&$('#next',w)?.disabled,
  save:()=>{
   captureStep();
   if(stage===5){$('#next',w)?.click();return}
   try{
    draftStorage.setItem(draftKey,JSON.stringify({stage,model}));
    m.remove();alertBox('Brouillon enregistré sur cet appareil.');
   }catch(_){alertBox('Impossible d’enregistrer le brouillon sur cet appareil.',true)}
  }
 };
 const stages=['Client','Client du client (facultatif)','Année','Affaire et référent','Armoires / coffrets','Confirmation'];
 const renderStep=()=>{w.innerHTML=`<h2>${stage+1}/6 — ${stages[stage]}</h2><div id="stepContent"></div><div class="toolbar" style="margin-top:16px"><button class="secondary" id="prev" ${stage===0?'disabled':''}>Retour</button><button id="next">${stage===5?'Créer les armoires':'Suivant'}</button></div>`;const content=$('#stepContent',w),opt=(arr,selected)=>arr.map(x=>`<option value="${esc(x.id)}" ${selected===x.id?'selected':''}>${esc(x.name)}</option>`).join('');
 if(stage===0)content.innerHTML=`<label>Choisir un client existant ou saisir un nouveau nom</label><select id="existingClient"><option value="">Nouveau client</option>${opt(data.clients,model.client)}</select><input id="newClient" placeholder="Nom du client" value="${esc(data.clients.some(c=>c.id===model.client)?'':model.client)}">`;
 if(stage===1)content.innerHTML=`<p class="muted">Pour les affaires en direct, laissez vide.</p><label>Client du client (optionnel)</label><input id="endClient" value="${esc(model.end)}" placeholder="Ex. : LFB">`;
 if(stage===2)content.innerHTML=`<label>Année</label><input id="year" type="number" min="2000" max="2100" value="${esc(model.year)}">`;
 if(stage===3)content.innerHTML=`<label>Nom de l'affaire (souvent le nom du client)</label><input id="affair" value="${esc(model.affair)}" placeholder="Nom de l'affaire"><label>Référent / bureau d'études</label><select id="ref"><option value="">À attribuer plus tard</option>${opt(data.profiles.filter(p=>hasPermission('review',p)&&!isManager(p)).map(p=>({...p,name:p.full_name})),model.referent)}</select>`;
 if(stage===4){content.innerHTML=`<p class="muted">Une case par défaut. Ajoutez autant d'armoires ou coffrets que nécessaire.</p><div id="cabinetFields"></div><button class="secondary" id="plus">+ Ajouter une armoire / un coffret</button>`;const draw=()=>{$('#cabinetFields',w).innerHTML=model.cabinets.map((n,i)=>`<div class="row field"><input data-cabname="${i}" style="flex:1;min-width:180px" placeholder="TGBT, TD1, Coffret régulation…" value="${esc(n)}"><button data-remove="${i}" class="danger" ${model.cabinets.length===1?'disabled':''}>×</button></div>`).join('');$$('[data-cabname]',w).forEach(el=>el.oninput=()=>model.cabinets[+el.dataset.cabname]=el.value);$$('[data-remove]',w).forEach(el=>el.onclick=()=>{model.cabinets.splice(+el.dataset.remove,1);draw()})};draw();$('#plus',w).onclick=()=>{model.cabinets.push('');draw()}}
 if(stage===5)content.innerHTML=`<p><b>Client :</b> ${esc(data.clients.find(c=>c.id===model.client)?.name||model.client)}</p><p><b>Client final :</b> ${esc(model.end||'Aucun')}</p><p><b>Année :</b> ${esc(model.year)}</p><p><b>Affaire :</b> ${esc(model.affair)}</p><p><b>Armoires :</b> ${model.cabinets.map(esc).join(' · ')}</p><p class="success">Un QR code sera généré pour chaque armoire même sans PDF.</p>`;
 $('#prev',w).onclick=()=>{readStep();stage=Math.max(0,stage-1);renderStep()};$('#next',w).onclick=async()=>{readStep();if(stage===0&&!model.client.trim())return alert('Indiquez un client.');if(stage===3&&!model.affair.trim())return alert('Indiquez une affaire.');if(stage===4){const names=model.cabinets.map(s=>s.trim());if(names.some(n=>!n)||new Set(names.map(s=>s.toLowerCase())).size!==names.length)return alert('Indiquez des noms différents pour chaque armoire.')}if(stage===5){try{$('#next',w).disabled=true;let client=data.clients.find(c=>c.id===model.client);if(!client)client=await add('clients',{name:model.client.trim()});let end=null;if(model.end.trim()){end=data.end_clients.find(x=>x.client_id===client.id&&x.name.toLowerCase()===model.end.toLowerCase());if(!end)end=await add('end_clients',{client_id:client.id,name:model.end.trim()})}const a=await add('affairs',{client_id:client.id,end_client_id:end?.id||null,year:+model.year,name:model.affair.trim(),referent_id:model.referent||null});for(const n of model.cabinets)await add('cabinets',{affair_id:a.id,name:n.trim()});try{draftStorage.removeItem(draftKey)}catch(_){}m.remove();await refresh();alertBox('Affaire et QR codes créés !')}catch(e){error(e);$('#next',w).disabled=false}return}stage++;renderStep()};
 function readStep(){if(stage===0)model.client=$('#existingClient',w).value||$('#newClient',w).value.trim();if(stage===1)model.end=$('#endClient',w).value.trim();if(stage===2)model.year=$('#year',w).value;if(stage===3){model.affair=$('#affair',w).value.trim();model.referent=$('#ref',w).value}}
 captureStep=readStep;
 if(stage===0){$('#existingClient',w).onchange=()=>{$('#newClient',w).disabled=!!$('#existingClient',w).value};$('#newClient',w).disabled=!!$('#existingClient',w).value}}
 renderStep()}
function orderedDocuments(rows){
 const date=d=>{const value=Date.parse(d.published_at||d.created_at||'');return Number.isFinite(value)?value:0};
 return rows.slice().sort((a,b)=>Number(b.status==='published')-Number(a.status==='published')||date(b)-date(a)||String(b.revision||'').localeCompare(String(a.revision||''),'fr',{numeric:true,sensitivity:'base'})||String(a.id).localeCompare(String(b.id)));
}
function annotationRequest(n){
 if(n.visibility!=='shared'||n.legacyReport)return null;
 return data.correction_requests.find(r=>r.document_id===n.document_id&&r.author_id===n.author_id&&Array.isArray(r.pages)&&r.pages.some(saved=>Number(saved.page)===Number(n.page)&&saved.content===n.content&&(!saved.id||saved.id===n.id)&&(!saved.visibility||saved.visibility===n.visibility)))||null;
}
function historicalReport(note){return note.legacyReport||data.reports.find(report=>report.annotation_id===note.id)}
const historicalReportStatuses={open:'Pas encore vu',progress:'En cours',accepted:'Accepté',rejected:'Refusé',closed:'Réalisé'};
function annotationTreated(n){
 const request=annotationRequest(n),report=historicalReport(n);
 return request?request.status==='done':report?['closed','rejected'].includes(report.status):n.status==='closed';
}
function annotationStatusLabel(n){
 const request=annotationRequest(n),report=historicalReport(n);
 return request?correctionStatuses[request.status]:report?historicalReportStatuses[report.status]:n.status==='closed'?'Traitée':'À traiter';
}
async function openAnnotationDetails(id,afterSaved){
 try{
  const note=typeof id==='object'?id:data.annotations.find(n=>n.id===id);if(!note)return;
  await loadPlanRequests(note.document_id);
  const request=annotationRequest(note);
  if(request){openCorrectionRequest(request.id,false,afterSaved);return}
  const d=documentById(note.document_id),report=historicalReport(note);
  if(!d&&!report)return;
  const canReview=report&&canReviewReport(report);
  if(d&&!report&&canReviewPlan(d)&&note.visibility==='shared'&&note.status==='open'&&hasAnnotationContent(note)){
   openAnnotationSummary(d,[note],{status:annotationStatusLabel(note),afterSaved});return;
  }
  const review=canReview?`<form data-history-review><label for="history-status">Statut</label><select id="history-status">
   ${['open','progress','closed',...(report.status==='accepted'||report.status==='rejected'?[report.status]:[])].map(value=>`<option value="${value}" ${report.status===value?'selected':''}>${historicalReportStatuses[value]}</option>`).join('')}
   </select><button>Enregistrer le statut</button><p class="error" hidden></p></form>`:'';
  const m=modal(`<h2>${esc(d?.filename||report.title)}</h2><p>${note.page?'Page '+esc(note.page)+' · ':''}${esc(annotationStatusLabel(note))}</p>
   ${report?`<p><strong>${esc(report.title)}</strong></p><p>${isDrawing({content:report.body})?'Correction graphique':esc(report.body)}</p>`:isDrawing(note)?'<p>Correction graphique partagée sur ce plan.</p>':`<p>${esc(note.content)}</p>`}
   ${d?`<button type="button" class="secondary" data-view-annotation>Voir le schéma</button>`:''}${review}`);
  if(d)$('[data-view-annotation]',m).onclick=()=>openCorrections(d.id,note.page||1);
  if(canReview)$('[data-history-review]',m).onsubmit=async event=>{
   event.preventDefault();
   const form=event.currentTarget,button=$('button',form),status=$('.error',form);
   button.disabled=true;status.hidden=true;
   try{
    const changed=await update('reports',{status:$('#history-status',form).value},report.id);
    data.reports=data.reports.map(row=>row.id===report.id?changed:row);
    m.remove();await afterSaved?.();
   }catch(err){status.textContent=err.message;status.hidden=false}
   finally{button.disabled=false}
  };
 }catch(err){error(err)}
}
function hasAnnotationContent(n){
 if(!isDrawing(n))return Boolean(n.content?.trim());
 try{const items=JSON.parse(n.content.slice('EW_DRAW_V1:'.length));return Array.isArray(items)&&items.length>0}catch{return false}
}
function isActiveAnnotation(n){return hasAnnotationContent(n)&&!annotationTreated(n)}
function annotationRows(rows,filter){return rows.filter(n=>hasAnnotationContent(n)&&(filter==='all'||(filter==='closed'?annotationTreated(n):!annotationTreated(n))));}
function annotationFilters(rows,filter,includeAll=true){
 return `<div class="toolbar" role="group" aria-label="Filtrer les annotations">${[['open','À traiter'],['closed','Traitées'],...(includeAll?[['all','Toutes']]:[])].map(([value,label])=>`<button type="button" class="${value===filter?'':'secondary'}" data-note-filter="${value}" aria-pressed="${value===filter}">${label} (${annotationRows(rows,value).length})</button>`).join('')}</div>`;
}
function renderCabinet(){if(isSiteView()||cabinetById(selectedCabinet)?.catalogueOnly)return renderSiteCabinet();tab='folders';render();const c=cabinetById(selectedCabinet);if(!c)return;const a=affairById(c.affair_id),cl=data.clients.find(x=>x.id===a?.client_id),docs=orderedDocuments(data.documents.filter(x=>x.cabinet_id===c.id)),siblings=data.cabinets.filter(x=>x.affair_id===c.affair_id),container=$('#view');
 const nameOfStatus=s=>({published:'publié',archived:'archivé',draft:'brouillon',trashed:'corbeille'}[s]||s);
 container.innerHTML=`<div class="ew-breadcrumb" data-open-cabinet="${esc(c.id)}"><button id="back" aria-label="Retour aux dossiers">${ewIcon('home',17)}</button><span>${esc(cl?.name||'Client')}</span>${ewIcon('chevron',14)}<span>${esc(a?.year||'')}</span>${ewIcon('chevron',14)}<span>${esc(a?.name||'Affaire')}</span>${ewIcon('chevron',14)}<strong>${esc(c.name)}</strong></div>
 <div class="ew-cab-identity"><span class="ew-cab-avatar">${ewIcon('cabinet',44)}</span><span><h1>${esc(c.name)}</h1><p>Armoire électrique</p><small>Projet : ${esc(a?.name)} · Année : ${esc(a?.year)} · Client : ${esc(cl?.name)}</small><p>Référent · ${esc(data.profiles.find(p=>p.id===a?.referent_id&&p.active)?.full_name||'À affecter')}</p>${a&&isManager()?'<div class="toolbar"><button class="secondary" id="assignReferent">Affecter le référent</button><button class="secondary" id="cabinetOptions">Options</button></div>':''}</span></div>
 <section class="card" aria-label="Armoires de cette affaire"><h2>Armoires de cette affaire (${siblings.length})</h2><div class="toolbar">${siblings.map(item=>`<button type="button" class="secondary" data-affair-cabinet="${esc(item.id)}" ${item.id===c.id?'disabled aria-current="true"':''}>${esc(item.name)}</button>`).join('')}</div>${a&&isCreator()?'<div class="toolbar"><button type="button" id="addAffairCabinet">+ Ajouter une armoire à cette affaire</button></div>':''}</section>
 ${a?affairActions(a):''}<section class="ew-qr-group"><div class="ew-qr-box"><h2>QR code armoire</h2><div class="ew-qr-box-inner"><div class="qrwrap" id="qr"></div><p>Identifie l'armoire et donne accès à la documentation publiée.</p></div><a id="publicLink" class="ew-subtle-link" target="_blank" rel="noopener">Voir la page client ${ewIcon('arrow',16)}</a></div><div class="ew-label-box"><button type="button" id="openLabel">${ewIcon('qr',27)}<strong>Étiquette QR</strong><span>Aperçu et export</span></button></div></section>
 <section class="ew-section ew-doc-section"><div class="ew-section-header"><h2>${ewIcon('file',22)} Documents</h2>${hasPermission('upload')?'<button id="upload">+ Ajouter un document</button>':''}</div><div class="ew-doc-list" id="cDocs"></div></section>
 <section class="ew-more"><button id="seeAnnotations">${ewIcon('pen',21)}<span>Annotations</span><small>…</small>${ewIcon('chevron',18)}</button></section>`;
 makeQr($('#qr'),publicUrl(c),154);$('#publicLink').href=qrAccessUrl(c.public_token,'client');
 $('#back').onclick=renderFolders;$('#openLabel').onclick=()=>openLabelEditor(c);
 if($('#addAffairCabinet'))$('#addAffairCabinet').onclick=()=>openAddCabinet(a);
 $$('[data-affair-cabinet]',container).forEach(b=>b.onclick=()=>{selectedCabinet=b.dataset.affairCabinet;renderCabinet()});
 if($('#upload'))$('#upload').onclick=()=>openUpload(c);
 if($('#assignReferent'))$('#assignReferent').onclick=()=>assignReferent(a);
 if(a){
  const follow=document.createElement('button');follow.type='button';follow.className='secondary';
  const identity=$('.ew-cab-identity>span:last-child',container);identity.append(follow);
  follow.disabled=true;follow.textContent='Suivre les nouvelles révisions';
  const currentUserId=currentUser.id;
  const loadFollow=async()=>{
   const r=await sb.from('affair_followers').select('affair_id').eq('affair_id',a.id).eq('user_id',currentUserId).maybeSingle();
   if(r.error)throw r.error;follow.dataset.followed=String(!!r.data);follow.textContent=r.data?'Ne plus suivre l’affaire':'Suivre les nouvelles révisions';follow.disabled=false;
  };
  loadFollow().catch(error);
  follow.onclick=async()=>{
   follow.disabled=true;
   try{
    const r=follow.dataset.followed==='true'?await sb.from('affair_followers').delete().eq('affair_id',a.id).eq('user_id',currentUserId):
     await sb.from('affair_followers').insert({affair_id:a.id,user_id:currentUserId});
    if(r.error)throw r.error;await loadFollow();
   }catch(err){error(err);follow.disabled=false}
  };
 }
 if($('#cabinetOptions'))$('#cabinetOptions').onclick=()=>{
  const m=modal(`<h2>Options du dossier</h2><div class="toolbar"><button class="secondary" id="trashCabinet">Supprimer l’armoire</button><button class="secondary" id="trashAffair">Supprimer l’affaire</button></div>`);
  $('#trashCabinet',m).onclick=()=>changeTrash('cabinet',c.id,c.name,true,()=>m.remove());
  $('#trashAffair',m).onclick=()=>changeTrash('affair',a.id,a.name,true,()=>m.remove());
 };
 const counter=$('#seeAnnotations small'),scope=new Set(docs.map(d=>d.id));
 Promise.all([q('annotations',null,scope),q('correction_requests',null,scope)]).then(([notes,requests])=>{
  if(!counter.isConnected)return;
  data.annotations=notes;data.correction_requests=requests;
  counter.textContent=notes.filter(n=>scope.has(n.document_id)&&isActiveAnnotation(n)).length;
 }).catch(err=>{console.error(err);if(counter.isConnected)counter.textContent='—'});
 $('#seeAnnotations').onclick=()=>{tab='annotations';render()};
 bindAffairActions(container);
 $('#cDocs').innerHTML=docs.map(d=>`<div class="ew-document"><span class="ew-pdf-logo">${ewIcon('file',31)}<small>PDF</small></span><div class="ew-doc-content"><strong>${esc(d.filename)}</strong><div class="ew-doc-sub">Rév. ${esc(String(d.revision||'').toUpperCase())} · ${fmt(d.created_at)}</div><span class="ew-status ${d.status==='published'?'is-live':''}">${nameOfStatus(d.status)}</span>${offlineIndicator(d)}<div class="ew-doc-buttons"><button class="secondary" data-openpdf="${d.id}">Consulter</button>${publishButton(d)}${isManager()?`<button class="secondary" data-trash="${d.id}">Supprimer</button>`:''}</div></div></div>`).join('')||'<p class="ew-empty">Aucun PDF pour le moment. Le QR code fonctionne déjà.</p>';
 $$('[data-openpdf]').forEach(b=>b.onclick=()=>openDocument(b.dataset.openpdf));bindPublishButtons(container);refreshOfflineIndicators(container);$$('[data-trash]').forEach(b=>b.onclick=()=>{const doc=docs.find(d=>d.id===b.dataset.trash);if(doc)changeTrash('document',doc.id,doc.filename,true,renderCabinet)})}
function assignReferent(affair){
 const choices=data.profiles.filter(p=>p.active&&p.role==='referent');
 if(!choices.length){alertBox('Aucun compte référent actif. Créez le compte du référent avant de l’affecter.',true);return}
 const m=modal(`<h2>Référent de l’affaire</h2><p>${esc(affair.name)}</p><form><label for="referentChoice">Référent</label><select id="referentChoice" required><option value="">Choisir un référent</option>${choices.map(p=>`<option value="${esc(p.id)}" ${p.id===affair.referent_id?'selected':''}>${esc(p.full_name)}</option>`).join('')}</select><button>Enregistrer</button></form>`);
 $('form',m).onsubmit=async e=>{
  e.preventDefault();const button=$('form button',m);button.disabled=true;
  try{await update('affairs',{referent_id:$('#referentChoice',m).value},affair.id);await refresh();m.remove();renderCabinet()}catch(err){error(err)}finally{button.disabled=false}
 }
}
function openAddCabinet(a){
 if(!isCreator()||!a||!data.affairs.some(item=>item.id===a.id))return;
 const m=modal(`<h2>Ajouter une armoire</h2><p>Affaire : <strong>${esc(a.name)}</strong></p><p class="muted">Le client et le client final de cette affaire sont conservés. Un QR code sera créé pour cette armoire.</p><form id="addCabinetForm"><label for="extraName">Nom de l’armoire ou du coffret</label><input id="extraName" placeholder="Ex. : TGBT-02, Coffret pompes…" required maxlength="160"><button id="saveExtra" type="submit">Créer l’armoire</button><p class="error" id="addCabinetError" hidden></p></form>`);
 let saving=false;
 $('#addCabinetForm',m).onsubmit=async e=>{
  e.preventDefault();if(saving)return;
  const button=$('#saveExtra',m),message=$('#addCabinetError',m);message.hidden=true;
  try{
   const name=$('#extraName',m).value.trim();
   if(!name)throw Error('Indique le nom de l’armoire.');
   if(data.cabinets.some(item=>item.affair_id===a.id&&item.name.trim().toLocaleLowerCase('fr')===name.toLocaleLowerCase('fr')))throw Error('Une armoire porte déjà ce nom dans cette affaire.');
   saving=true;button.disabled=true;
   const created=await add('cabinets',{affair_id:a.id,name});
   data.cabinets.push(created);selectedCabinet=created.id;
   m.remove();renderCabinet();alertBox('Armoire ajoutée à l’affaire. Son QR code est prêt.');
  }catch(err){message.textContent=err.message;message.hidden=false}finally{saving=false;button.disabled=false}
 };
}
function renderDocuments(){const v=$('#view');v.innerHTML=`<div class="ew-screen-title"><div><small>DOCUMENTS</small><h1>Bibliothèque des schémas</h1><p>${data.documents.length} PDF enregistrés</p></div></div><div class="ew-doc-list">${orderedDocuments(data.documents).map(d=>`<div class="ew-document"><span class="ew-pdf-logo">${ewIcon('file',28)}<small>PDF</small></span><div class="ew-doc-content"><strong>${esc(d.filename)}</strong><div class="ew-doc-sub">${esc(cabinetName(d.cabinet_id))} · Rév. ${esc(String(d.revision||'').toUpperCase())}</div><span class="ew-status ${d.status==='published'?'is-live':''}">${esc(d.status)}</span>${offlineIndicator(d)}<div class="ew-doc-buttons"><button class="secondary" data-openpdf="${d.id}">Consulter</button>${publishButton(d)}</div></div></div>`).join('')||'<p class="ew-empty">Aucun document disponible.</p>'}</div>`;$$('[data-openpdf]').forEach(b=>b.onclick=()=>openDocument(b.dataset.openpdf));bindPublishButtons(v);refreshOfflineIndicators(v)}
function isDrawing(annotation){return String(annotation?.content||'').startsWith('EW_DRAW_V1:')}
async function openCorrections(id,page,viewerOptions={}){const d=documentById(id);if(!d)return;rememberAffair(cabinetById(d.cabinet_id)?.affair_id);try{
 if(d.catalogueOnly){
  await window.EW_PDF_EDITOR.open({document:d,user:{id:currentUser.id},docUrl:()=>docUrl(d),readOnly:true,annotationRows:[],catalogRows:[],initialPage:page,...viewerOptions});
  return;
 }
 await window.EW_OFFLINE.onlineEditor(d,undefined,{readOnly:true,initialPage:page,...viewerOptions})}catch(err){error(err)}}
const openAnnotationPlans=new Set();
function renderAnnotations(filter='open'){
 const view=$('#view');
 const ownOnly=isSiteView();
 const notes=data.annotations.filter(n=>(!ownOnly||n.author_id===currentUser.id)&&hasAnnotationContent(n));
 const byId=new Map(notes.map(n=>[n.id,n]));
 const all=[...notes,...data.reports.filter(r=>(!ownOnly||r.author_id===currentUser.id)&&!byId.has(r.annotation_id)).map(r=>({
  id:'report:'+r.id,document_id:r.document_id,author_id:r.author_id,page:0,content:r.title,visibility:'shared',created_at:r.created_at,legacyReport:r
 }))].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
 const entries=new Map(all.map(n=>[n.id,n]));
 const plans=new Map();
 for(const note of annotationRows(all,filter)){
  const document=documentById(note.document_id)||(
   note.legacyReport?{id:'report:'+note.legacyReport.cabinet_id,filename:'Sans plan associé',cabinet_id:note.legacyReport.cabinet_id}:null
  );
  if(!document)continue;
  if(!plans.has(document.id))plans.set(document.id,{document,count:0,pages:new Map(),otherPages:new Map(),summaries:new Map()});
  const group=plans.get(document.id),page=Number(note.page)||0;
  if(!group.pages.has(page))group.pages.set(page,[]);
  group.pages.get(page).push(note);
  group.count++;
  const request=annotationRequest(note);
  if(request||isDrawing(note)){
   const key=request?.id||'drawing:'+note.author_id+':'+note.visibility;
   if(!group.summaries.has(key))group.summaries.set(key,{document,request,pages:new Map()});
   const summary=group.summaries.get(key);
   if(!summary.pages.has(page))summary.pages.set(page,[]);
   summary.pages.get(page).push(note);
  }else{
   if(!group.otherPages.has(page))group.otherPages.set(page,[]);
   group.otherPages.get(page).push(note);
  }
 }
 const renderNote=note=>{
  const label=isDrawing(note)?'Correction graphique':String(note.content||'');
  return `<button type="button" class="ew-annotation-note" data-annotation="${esc(note.id)}">
   <span><strong>${esc(label)}</strong><small>${note.visibility==='personal'?'Personnelle':'Partagée'} · ${esc(annotationStatusLabel(note))}</small></span>${ewIcon('chevron',16)}
  </button>`;
 };
 const canEdit=d=>hasPermission('annotate')&&canAccessDocument(d);
 const ownPageNotes=notes=>notes.filter(note=>!note.legacyReport&&note.author_id===currentUser.id&&isActiveAnnotation(note));
 const sortedPages=pages=>[...pages].sort(([a],[b])=>a-b);
 function renderPageActions(document,page,notes,includeView=true){
  const pageAttr=`data-annotation-document="${esc(document.id)}" data-annotation-page="${page}"`;
  return `<div class="ew-annotation-page-actions">
   ${includeView&&page?`<button type="button" class="secondary" data-annotation-action="view" ${pageAttr}>Ouvrir cette page</button>`:''}
   ${page&&canEdit(document)?`<button type="button" class="secondary" data-annotation-action="edit" ${pageAttr}>Modifier</button>`:''}
   ${filter!=='closed'&&canEdit(document)&&ownPageNotes(notes).length?`<button type="button" class="danger" data-annotation-action="delete" ${pageAttr}>Supprimer</button>`:''}
  </div>`;
 }
 function renderPage(document,page,notes,showNotes=true,includeView=true){
  return `<section class="ew-annotation-page">
   <div class="ew-annotation-page-head"><h2>${page?'Page '+page:'Sans numéro de page'}</h2>
    ${renderPageActions(document,page,notes,includeView)}
   </div>
   ${showNotes?notes.map(renderNote).join(''):''}
  </section>`;
 }
 const summaryButtons=new Map();
 function renderSummary(key,{document,request,pages}){
  const notes=[...pages.values()].flat(),first=notes[0];
  const label=notes.some(isDrawing)?'Correction graphique':'Annotations partagées';
  const author=request?correctionAuthor(request):data.profiles.find(p=>p.id===first.author_id)?.full_name;
  const pageLabel=pages.size===1?'Page '+pages.keys().next().value:pages.size+' pages';
  const context=[pageLabel,first.visibility==='personal'?'Personnelle':author,annotationStatusLabel(first)].filter(Boolean).join(' · ');
  const id=document.id+'/'+key;
  summaryButtons.set(id,{document,request,pages});
  return `<button type="button" class="ew-annotation-note" data-annotation-summary="${esc(id)}">
   <span><strong>${label}</strong><small>${esc(context)}</small></span>${ewIcon('chevron',16)}
  </button>`;
 }
 const renderPlan=({document,count,pages,otherPages,summaries})=>{
  const context=[cabinetName(document.cabinet_id),document.revision?'Rév. '+String(document.revision).toUpperCase():''].filter(Boolean).join(' · ');
  const pageCount=[...pages.keys()].filter(Boolean).length;
  return `<details class="ew-folder-group ew-annotation-plan" data-annotation-plan="${esc(document.id)}" ${openAnnotationPlans.has(document.id)?'open':''}>
   <summary>${ewIcon('chevron',16)}${ewIcon('file',19)}
    <span class="ew-annotation-summary"><strong>${esc(document.filename)}</strong><small>${esc(context)}</small></span>
    <span class="ew-annotation-count">${pageCount?`${pageCount} page${pageCount===1?'':'s'} · `: ''}${count} annotation${count===1?'':'s'}</span>
   </summary>
   <div class="ew-annotation-pages">${[...summaries].map(([key,summary])=>renderSummary(key,summary)).join('')}${sortedPages(otherPages).map(([page,notes])=>renderPage(document,page,notes)).join('')}</div>
  </details>`;
 };
 const empty=filter==='closed'?'Aucune annotation traitée.':filter==='all'?'Aucune annotation pour le moment.':'Aucune annotation à traiter.';
 view.innerHTML=`<div class="ew-screen-title"><div><h1>Annotations</h1></div></div>
  ${annotationFilters(all,filter,false)}<div class="ew-annotation-plans">${[...plans.values()].map(renderPlan).join('')||`<p class="ew-empty">${empty}</p>`}</div>`;
 $$('[data-note-filter]',view).forEach(button=>button.onclick=()=>renderAnnotations(button.dataset.noteFilter));
 $$('[data-annotation-plan]',view).forEach(plan=>plan.addEventListener('toggle',()=>{
  if(plan.open)openAnnotationPlans.add(plan.dataset.annotationPlan);
  else openAnnotationPlans.delete(plan.dataset.annotationPlan);
 }));
 async function refreshAnnotationsList(){
  const [annotations,requests]=await Promise.all([q('annotations'),q('correction_requests')]);
  data.annotations=annotations;data.correction_requests=requests;
  if(tab==='annotations')renderAnnotations(filter);
 }
 function bindPageActions(scope,groups,onChange=()=>{}){
  $$('[data-annotation-action]',scope).forEach(button=>button.onclick=async()=>{
   const group=groups.get(button.dataset.annotationDocument),page=Number(button.dataset.annotationPage);
   if(!group||!group.pages.has(page))return;
   const {document}=group,action=button.dataset.annotationAction;
   if(action==='view'){await openCorrections(document.id,page);return}
   if(!canEdit(document))return;
   const own=ownPageNotes(group.pages.get(page));
   button.disabled=true;
   try{
    if(action==='edit'){
     const initialVisibility=own.length&&own.every(n=>n.visibility==='personal')?'personal':'shared';
     await window.EW_OFFLINE.onlineEditor(document,()=>{onChange();refreshAnnotationsList().catch(error)},{initialPage:page,initialVisibility});
    }else if(action==='delete'&&own.length&&confirm('Supprimer '+(own.length===1?'ta modification':'tes modifications')+' sur la page '+page+' de ce schéma ?')){
     const expected=own.map(({id,content,status})=>({id,content,status}));
     const removed=await window.EW_OFFLINE.clearPageAnnotations(document,page,expected);
     data.annotations=data.annotations.filter(note=>!removed.has(note.id));
     onChange();
     if(tab==='annotations')renderAnnotations(filter);
     alertBox('Modifications supprimées sur la page '+page+'.');
    }
   }catch(err){error(err)}finally{button.disabled=false}
  });
 }
 bindPageActions(view,new Map([...plans].map(([id,group])=>[id,{...group,pages:group.otherPages}])));
 $$('[data-annotation-summary]',view).forEach(button=>button.onclick=async()=>{
  const summary=summaryButtons.get(button.dataset.annotationSummary);
  if(!summary)return;
  const {document,request,pages}=summary,groups=new Map([[document.id,summary]]);
  const rows=[...pages.values()].flat();
  const afterSaved=()=>renderAnnotations(filter);
  const bindPageTools=dialog=>{
   const noteDetails=!request&&rows.some(historicalReport);
   if(!canEdit(document)&&!noteDetails)return;
   const slot=$('[data-correction-page-tools]',dialog);
   slot.innerHTML=`<details class="ew-annotation-pages"><summary>Actions par page</summary>${sortedPages(pages).map(([page,notes])=>renderPage(document,page,notes,noteDetails,false)).join('')}</details>`;
   bindPageActions(slot,groups,()=>dialog.remove());
   $$('[data-annotation]',slot).forEach(item=>item.onclick=()=>{
    dialog.remove();
    openAnnotationDetails(entries.get(item.dataset.annotation),afterSaved);
   });
  };
  if(!request){
   openAnnotationSummary(document,rows,{status:annotationStatusLabel(rows[0]),afterSaved,bindPageTools});
   return;
  }
  button.disabled=true;
  try{
   data.correction_requests=await q('correction_requests');
   openCorrectionRequest(request.id,false,afterSaved,bindPageTools);
  }catch(err){error(err)}finally{button.disabled=false}
 });
 $$('[data-annotation]',view).forEach(button=>button.onclick=()=>openAnnotationDetails(entries.get(button.dataset.annotation),()=>renderAnnotations(filter)));
}
async function clientCorrectionControl(action,params={}){
 const result=await sb.rpc('manage_client_correction',{p_action:action,...params});
 if(result.error)throw result.error;
 return result.data;
}
async function openClientCorrectionSettings(){
 if(!canManageAccounts())return;
 const initial=await clientCorrectionControl('settings');
 const box=modal(`<h2>Visionneuse client</h2><form>
  <label class="ew-device-choice"><input type="checkbox" name="enabled" ${initial.enabled?'checked':''}> Autoriser l’affichage des corrections publiées</label>
  <button type="submit">Enregistrer</button><p role="status"></p></form>`);
 const form=$('form',box);
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=$('button[type=submit]',form),status=$('[role=status]',form);
  button.disabled=true;
  try{await clientCorrectionControl('enable',{p_enabled:form.elements.enabled.checked});box.remove()}
  catch(err){status.textContent=err.message;button.disabled=false}
 };
}
async function openClientCorrectionPublication(d){
 if(!canManageAccounts()||d.status!=='published')return;
 const location={p_document:d.id};
 let state=await clientCorrectionControl('status',location);
 const box=modal(`<h2>Version client · ${esc(d.filename)}</h2><div data-client-publication></div>`);
 const panel=$('[data-client-publication]',box);
 function draw(){
  const selected=state.publication?(state.publication.request_id||'own'):'';
  const hasChoices=state.own_version||state.candidates.length;
  panel.innerHTML=`<p>${state.enabled?'Visionneuse corrigée autorisée.':'Visionneuse corrigée désactivée dans les réglages généraux.'}</p>
   <p>${state.publication?'Version sélectionnée le '+esc(fmt(state.publication.published_at)):'Original uniquement.'}</p>
   ${hasChoices?`<label for="client-correction-choice">Correction graphique</label>
    <select id="client-correction-choice"><option value="">Choisir une correction</option>
     ${state.own_version?`<option value="own" ${selected==='own'?'selected':''}>Mes corrections enregistrées</option>`:''}
     ${state.candidates.map(item=>`<option value="${esc(item.id)}" ${item.id===selected?'selected':''}>${esc(item.author||'Collègue')} · ${esc(fmt(item.submitted_at))}</option>`).join('')}
    </select>`:'<p>Aucune correction graphique à publier pour cette révision.</p>'}
   <div class="toolbar">${hasChoices?'<button type="button" class="secondary" data-client-preview>Aperçu</button><button type="button" data-client-publish>Publier pour le client</button>':''}
    ${state.publication?'<button type="button" class="secondary" data-client-withdraw>Retirer la correction</button>':''}</div>
   <p role="status"></p>`;
  const status=$('[role=status]',panel),choice=$('select',panel);
  const preview=$('[data-client-preview]',panel),publish=$('[data-client-publish]',panel),withdraw=$('[data-client-withdraw]',panel);
  if(choice){
   const update=()=>{preview.disabled=publish.disabled=!choice.value};
   choice.onchange=update;update();
   preview.onclick=async()=>{
    preview.disabled=true;
    try{
     if(choice.value==='own'){
      const {graphics}=await clientCorrectionControl('preview_own',{...location,p_request:state.own_version});
      if(!box.isConnected)return;
      await window.EW_PDF_EDITOR.open({document:d,user:currentUser,docUrl,readOnly:true,annotationRows:graphics});
     }else{
      await loadPlanRequests(d.id);
      openCorrectionRequest(choice.value);
     }
    }
    catch(err){status.textContent=err.message}finally{update()}
   };
   publish.onclick=async()=>{
    if(!choice.value||!confirm('Cette correction pourra être consultée par les personnes qui ont le QR code de l’armoire. Publier cette version ?'))return;
    if(choice.value==='own'){
     await apply('publish_own',{p_request:state.own_version});
    }else{
     const version=state.candidates.find(item=>item.id===choice.value);
     if(version)await apply('publish',{p_request:version.id,p_submitted_at:version.submitted_at});
    }
   };
  }
  if(withdraw)withdraw.onclick=()=>apply('withdraw',{});
  async function apply(action,params){
   const controls=$$('button,select',panel).filter(el=>!el.disabled);
   controls.forEach(el=>{el.disabled=true});
   try{
    state=await clientCorrectionControl(action,{...location,...params});
    draw();
    $('[role=status]',panel).textContent=action==='withdraw'?'Correction retirée.':'Version enregistrée pour le client.';
   }catch(err){status.textContent=err.message;controls.forEach(el=>{el.disabled=false})}
  }
 }
 draw();
}
function openAdminDisplayName(){
 if(!canManageAccounts())return;
 const owner=currentUser.id;
 const box=modal(`<h2>Modifier mon nom</h2><form>
  <label for="admin-display-name">Nom affiché</label>
  <input id="admin-display-name" name="full_name" value="${esc(profile.full_name)}" maxlength="100" required>
  <button type="submit">Enregistrer</button><p role="status"></p></form>`);
 const form=$('form',box),button=$('button[type=submit]',form),status=$('[role=status]',form);
 form.onsubmit=async event=>{
  event.preventDefault();
  const fullName=form.elements.full_name.value.trim();
  if(!fullName){status.textContent='Saisis ton nom affiché.';return}
  button.disabled=true;
  try{
   const saved=await update('profiles',{full_name:fullName},owner);
   if(currentUser?.id!==owner)return;
   profile={...profile,full_name:saved.full_name};
   data.profiles=data.profiles.map(person=>person.id===owner?{...person,full_name:saved.full_name}:person);
   window.EW_OFFLINE?.remember({...profile,offline_cabinet_ids:data.cabinets.map(c=>c.id)}).catch(console.error);
   box.remove();
   render();
   alertBox('Nom affiché mis à jour.');
  }catch(err){status.textContent=err.message}finally{button.disabled=false}
 };
}
function renderAccount(){const v=$('#view');v.innerHTML=`<div class="ew-screen-title"><div><small>ESPACE PERSONNEL</small><h1>Mon compte</h1><p>Vos accès et les outils de gestion.</p><p class="small muted">Version de l’application : ${esc((document.querySelector('meta[name="ew-build"]')?.content||'développement').slice(0,7))}</p></div></div><section class="ew-account-card"><span class="ew-avatar">${ewIcon('user',29)}</span><span><strong>${esc(profile.full_name)}</strong><small>${esc(profile.role)}</small></span></section><section class="card"><label class="ew-device-choice" for="accountPersonalDevice"><input id="accountPersonalDevice" type="checkbox" ${personalDevice?'checked':''}> Cet appareil est personnel</label><p class="ew-device-help">Garder la connexion sur cet appareil. En mode partagé, déconnexion après 15 minutes d’inactivité.</p></section><section class="card" id="pushSettings"></section><div class="ew-list ew-account-list"><button data-go="offline">${ewIcon('file',21)} Hors connexion ${ewIcon('chevron',19)}</button>${canManageAccounts()?`<button id="manageDisplayName">${ewIcon('pen',21)} Modifier mon nom ${ewIcon('chevron',19)}</button><button data-go="accounts">${ewIcon('users',21)} Utilisateurs ${ewIcon('chevron',19)}</button><button id="manageChat">${ewIcon('message',21)} Réglages des messages ${ewIcon('chevron',19)}</button><button id="manageClientViewer">${ewIcon('file',21)} Visionneuse client ${ewIcon('chevron',19)}</button>`:''}${isManager()?`<button id="manageSymbols">${ewIcon('file',21)} Bibliothèque de symboles ${ewIcon('chevron',19)}</button><button data-go="trash">${ewIcon('folder',21)} Corbeille ${ewIcon('chevron',19)}</button>`:''}<button data-go="notifications">${ewIcon('bell',21)} Notifications ${ewIcon('chevron',19)}</button>${canOpenBackup()?`<button data-go="backup">${ewIcon('database',21)} Sauvegardes ${ewIcon('chevron',19)}</button>`:''}<button id="logoutApp">${ewIcon('logout',21)} Se déconnecter ${ewIcon('chevron',19)}</button></div>`;window.EW_PUSH?.render($('#pushSettings')).catch(error);
 if(roleContext){$('#logoutApp')?.remove();$('#accountPersonalDevice')?.closest('section')?.remove();$('#pushSettings')?.remove()}
 $('#manageDisplayName')?.addEventListener('click',openAdminDisplayName);
 if($('#manageChat'))$('#manageChat').onclick=()=>openChatSettings().catch(error);
 $('#manageClientViewer')?.addEventListener('click',()=>openClientCorrectionSettings().catch(error));
 if($('#manageSymbols'))$('#manageSymbols').onclick=()=>manageSymbolLibrary().catch(error);
 if($('#accountPersonalDevice'))$('#accountPersonalDevice').onchange=async e=>{try{await storeDeviceMode(e.target.checked);renderAccount()}catch(err){e.target.checked=personalDevice;error(err)}};
 $$('[data-go]').forEach(b=>b.onclick=()=>{tab=b.dataset.go;render()});if($('#logoutApp'))$('#logoutApp').onclick=async()=>{await signOutDevice();currentUser=null;profile=null;showLogin()}}

async function manageSymbolLibrary(){if(!isManager())throw Error('Droits de gestion requis.');if(!navigator.onLine)throw Error('Connecte-toi pour modifier la bibliothèque partagée.');return window.EW_SYMBOLS.open({sb,user:currentUser})}

function renderAccounts(){
 const view=$('#view');
 if(!canManageAccounts()){view.textContent='Gestion des comptes réservée à l’administrateur.';return}
 const people=data.profiles.filter(p=>Object.hasOwn(accountRoles,p.role)&&!p.trashed_at)
   .sort((a,b)=>a.full_name.localeCompare(b.full_name,'fr'));
 view.innerHTML=`<div class="ew-screen-title"><div><h1>Utilisateurs</h1></div><button id="createAccount">Créer un compte</button></div>
 <div class="ew-list">${people.map(person=>`<button class="ew-recent" data-account-id="${esc(person.id)}">
 <span class="ew-recent-main"><strong>${esc(person.full_name)}</strong>
 <span>${esc(accountRoles[person.role])}${person.username?' · '+esc(person.username):''}${person.active?'':' · Désactivé'}${Array.isArray(person.allowed_affair_ids)?' · '+person.allowed_affair_ids.length+' affaire(s) autorisée(s)':''}</span></span>${ewIcon('chevron',19)}</button>`).join('')||'<p class="ew-empty">Aucun compte Référent, Atelier ou Chantier.</p>'}</div>`;
 $('#createAccount',view).onclick=()=>openAccountForm();
 $$('[data-account-id]',view).forEach(b=>b.onclick=()=>openAccountForm(people.find(p=>p.id===b.dataset.accountId)));
}
async function manageAccount(body){
 const result=await sb.functions.invoke('manage-accounts',{body});
 if(result.error){
  const info=await result.error.context?.json?.().catch(()=>null);
  throw Error(info?.error||'Service de comptes indisponible. Réessayez.');
 }
 return result.data;
}
function openPasswordReset(person,parent){
 if(!canManageAccounts())return;
 const m=modal(`<h2>Réinitialiser le mot de passe</h2>
  <p><strong>${esc(person.full_name)}</strong>${person.username?' · '+esc(person.username):''}</p>
  <p>Choisis un mot de passe provisoire à lui communiquer. Ses sessions en ligne seront fermées et la prochaine connexion lui demandera de choisir son mot de passe.</p>
  <form><label for="ew-reset-password">Mot de passe provisoire</label>
  <input id="ew-reset-password" type="password" name="password" required minlength="10" maxlength="72" autocomplete="new-password">
  <button type="submit">Définir le mot de passe provisoire</button>
  <p class="error" role="alert" hidden></p></form>`);
 const form=$('form',m),button=$('button[type=submit]',form),message=$('[role=alert]',form),input=$('#ew-reset-password',form);
 form.onsubmit=async e=>{
  e.preventDefault();button.disabled=true;message.hidden=true;
  try{
   if(!validAccountPassword(input.value))throw Error('Choisis au moins 10 caractères, sans dépasser 72 octets.');
   await manageAccount({action:'reset_password',id:person.id,password:input.value});
   m.remove();parent.remove();
   alertBox('Mot de passe réinitialisé. Le compte devra le remplacer à sa prochaine connexion.');
  }catch(err){message.textContent=err.message;message.hidden=false}
  finally{button.disabled=false}
 };
}
function openAccountForm(person){
 if(!canManageAccounts())return;
 const role=person?.role||'cableur';
 const m=modal(`<h2>${person?'Modifier le compte':'Créer un compte'}</h2>
 <form id="ew-account-form">
 <label for="accountName">Nom de la personne</label><input id="accountName" name="full_name" required maxlength="100" value="${esc(person?.full_name||'')}" autocomplete="off">
 ${person?'':`<label for="accountUsername">Identifiant de connexion</label>
 <input id="accountUsername" name="username" required minlength="3" maxlength="40" pattern="[a-zA-Z0-9._-]+" placeholder="prenom.nom" autocapitalize="none" spellcheck="false" autocomplete="off">
 <label for="accountPassword">Mot de passe provisoire</label><input id="accountPassword" name="password" type="password" required minlength="10" maxlength="72" autocomplete="new-password"><small class="muted">L’utilisateur choisira son mot de passe dès sa première connexion.</small>`}
 <label for="accountRole">Profil</label><select id="accountRole" name="role">${Object.entries(accountRoles).map(([value,label])=>`<option value="${value}" ${role===value?'selected':''}>${label}</option>`).join('')}</select>
 <label for="accountAccessMode">Affaires accessibles</label><select id="accountAccessMode"><option value="all">Toutes les affaires</option><option value="selected">Uniquement les affaires sélectionnées</option></select>
 <fieldset id="accountAffairs"><legend>Chantiers autorisés</legend><p class="small muted">Sans sélection, aucun chantier n’est accessible. Vous pourrez modifier cette liste ensuite.</p>${data.affairs.map(a=>`<label class="row"><input type="checkbox" name="allowed_affairs" value="${esc(a.id)}" ${person?.allowed_affair_ids?.includes(a.id)?'checked':''}> ${esc(a.name)} · ${esc(data.clients.find(c=>c.id===a.client_id)?.name||'')} · ${esc(a.year)}</label>`).join('')||'<p>Aucune affaire disponible.</p>'}</fieldset>
 <fieldset><legend>Droits individuels</legend>${Object.entries(permissionLabels).map(([value,label])=>`<label class="row"><input type="checkbox" name="permissions" value="${value}"> ${label}</label>`).join('')}</fieldset>
 ${person?`<label class="row"><input type="checkbox" name="active" ${person.active?'checked':''}> Compte actif</label>`:''}
 <button type="submit">${person?'Enregistrer les droits':'Créer le compte'}</button> ${person?'<button type="button" class="secondary" id="resetAccountPassword">Réinitialiser le mot de passe</button> <button type="button" class="secondary" id="trashAccount">Supprimer le compte</button>':''}<p class="error" data-account-error hidden role="alert"></p></form>`);
 const form=$('#ew-account-form',m),roles=$('#accountRole',form),checks=$$('[name="permissions"]',form);
 const setRights=rights=>checks.forEach(input=>{input.checked=rights.includes(input.value)});
 setRights(person?Object.keys(permissionLabels).filter(key=>hasPermission(key,{...person,active:true})):accountDefaults[role]);
 const access=$('#accountAccessMode',form),affairChoices=$('#accountAffairs',form);
 access.value=Array.isArray(person?.allowed_affair_ids)||(!person&&role==='terrain')?'selected':'all';
 const showAffairs=()=>{affairChoices.hidden=access.value!=='selected'};access.onchange=showAffairs;showAffairs();
 roles.onchange=()=>{setRights(accountDefaults[roles.value]);if(!person){access.value=roles.value==='terrain'?'selected':'all';showAffairs()}};
 if(person)$('#resetAccountPassword',m).onclick=()=>openPasswordReset(person,m);
 if(person)$('#trashAccount',m).onclick=()=>changeTrash('account',person.id,person.full_name,true,()=>m.remove());
 form.onsubmit=async e=>{
  e.preventDefault();const payload=new FormData(form),button=$('button[type=submit]',form),message=$('[data-account-error]',form);
  button.disabled=true;message.hidden=true;
  try{
   const body={action:person?'update':'create',full_name:payload.get('full_name'),role:roles.value,permissions:payload.getAll('permissions'),allowed_affair_ids:access.value==='selected'?payload.getAll('allowed_affairs'):null};
   if(person)Object.assign(body,{id:person.id,active:payload.has('active')});
   else {
    if(!validAccountPassword(payload.get('password')))throw Error('Choisis au moins 10 caractères, sans dépasser 72 octets.');
    Object.assign(body,{username:payload.get('username'),password:payload.get('password')});
   }
   await manageAccount(body);
   m.remove();
   try{data.profiles=await q('profiles');renderAccounts()}catch(err){error(err)}
   alertBox(person?'Compte mis à jour.':'Compte créé. L’utilisateur choisira son mot de passe à la première connexion.');
  }catch(err){message.textContent=err.message;message.hidden=false}finally{button.disabled=false}
 }
}

function openUpload(c){if(!hasPermission('upload'))return;const m=modal(`<h2>Importer un PDF — ${esc(c.name)}</h2><p class="warning">Le document sera un brouillon, invisible des clients jusqu'à publication.</p><form id="uploadForm"><label>Fichier PDF (max 50 Mo)</label><input type="file" accept="application/pdf,.pdf" id="file" required><label>Révision</label><input id="rev" value="A" required><button id="sendFile">Importer</button></form>`);$('#uploadForm',m).onsubmit=async e=>{e.preventDefault();const file=$('#file',m).files[0];if(!file||file.type!=='application/pdf'||file.size>52428800)return alert('Choisissez un fichier PDF de 50 Mo maximum.');try{$('#sendFile',m).disabled=true;const path=`${c.id}/${uuid()}.pdf`;const up=await sb.storage.from('plans-drafts').upload(path,file,{contentType:'application/pdf'});if(up.error)throw up.error;await add('documents',{cabinet_id:c.id,revision:$('#rev',m).value.trim(),filename:file.name,storage_path:path,uploader_id:currentUser.id,status:'draft'});m.remove();await refresh();selectedCabinet=c.id;renderCabinet();alertBox('PDF brouillon importé. Publication requise.')}catch(e){error(e);$('#sendFile',m).disabled=false}}}
async function docUrl(d){if(roleContext){
 const blob=roleClientFiles.get(d.storage_path);
 if(!blob)return previewPdfUrl(d);
 if(!roleFileUrls.has(d.storage_path))roleFileUrls.set(d.storage_path,URL.createObjectURL(blob));
 return roleFileUrls.get(d.storage_path);
 }if(d.status==='published'||d.status==='archived')return publicPdfUrl(d.storage_path);const r=await sb.storage.from('plans-drafts').createSignedUrl(d.storage_path,3600);if(r.error)throw r.error;return r.data.signedUrl}
async function openDocument(id){
 const d=documentById(id);if(!d)return;
 const viewerOptions={startAtOriginal:true,downloadOriginal:true};
 if(d.catalogueOnly)return openCorrections(id,1,viewerOptions);
 rememberAffair(cabinetById(d.cabinet_id)?.affair_id);
 try{const reviewOnly=d.status==='draft'&&profile.role==='referent'&&isLimited()&&!hasPermission('upload'),m=modal(`<h2>${esc(d.filename)} — Rév. ${esc(d.revision)}</h2><p class="muted">${esc(cabinetName(d.cabinet_id))} · ${esc(d.status)}</p><div class="toolbar"><button id="openPdfViewer" type="button" class="secondary">Ouvrir / télécharger PDF</button>${canManageAccounts()&&d.status==='published'?'<button id="clientPlanCorrection" type="button" class="secondary">Version client</button>':''}${reviewOnly?'':`<button id="editDrawing">${hasPermission('annotate')?'✎ Modifier le schéma':'Voir le schéma'}</button>${hasPermission('annotate')?'<button id="newAnnotation">Commentaire de folio</button>':''}<button id="exportNotes" class="secondary">Exporter le PDF corrigé</button>${offlineIndicator(d,true)}`}${publishButton(d)}${isManager()?'<button id="trashOpenDocument" class="secondary">Supprimer le schéma</button>':''}</div><div id="notesArea"></div>`);
 $('#openPdfViewer',m).onclick=async e=>{
  const button=e.currentTarget;button.disabled=true;
  try{
   if(reviewOnly){
    await window.EW_PDF_EDITOR.open({document:d,user:currentUser,docUrl,readOnly:true,annotationRows:[],...viewerOptions});
   }else{
    await window.EW_OFFLINE.onlineEditor(d,undefined,{readOnly:true,...viewerOptions});
   }
  }catch(err){error(err)}finally{button.disabled=false}
 };
 const editButton=$('#editDrawing',m);
 if(editButton)editButton.onclick=async e=>{
  const button=e.currentTarget;button.disabled=true;
  try{await window.EW_OFFLINE.onlineEditor(d,()=>{if(navigator.onLine&&m.isConnected)drawNotes(d,m)})}catch(err){error(err)}finally{button.disabled=false}
 };bindPublishButtons(m);
 $('#clientPlanCorrection',m)?.addEventListener('click',()=>openClientCorrectionPublication(d).catch(error));
 if($('#newAnnotation',m))$('#newAnnotation',m).onclick=()=>openAnnotation(d,m);if(!reviewOnly){$('#exportNotes',m).onclick=e=>exportAnnotated(e.currentTarget,d);drawNotes(d,m)}
 refreshOfflineIndicators(m);
 if($('#trashOpenDocument',m))$('#trashOpenDocument',m).onclick=()=>changeTrash('document',d.id,d.filename,true,()=>m.remove());
 }catch(e){error(e)}}
async function drawNotes(d,m,filter='open'){
 try{
  const [r]=await Promise.all([sb.from('annotations').select('*').eq('document_id',d.id).order('created_at',{ascending:false}),loadPlanRequests(d.id)]);if(r.error)throw r.error;
  const notes=r.data||[],area=$('#notesArea',m);if(!area||!m.isConnected)return;
  data.annotations=[...data.annotations.filter(n=>n.document_id!==d.id),...notes];
  const draw=()=>{
   const visible=annotationRows(notes,filter);
   area.innerHTML=`<h3>Annotations de cette révision</h3>${annotationFilters(notes,filter)}`+visible.map(n=>`<div class="note"><div class="row between"><b>Page ${n.page} · ${n.visibility==='shared'?'Partagée':n.visibility==='personal'?'Personnelle':esc(n.visibility)}</b><span class="pill">${esc(annotationStatusLabel(n))}</span></div>${isDrawing(n)?`<button class="secondary" data-annotation-review="${esc(n.id)}">${annotationRequest(n)?'Voir le suivi et les corrections':'Voir les corrections'}</button>`:`<p>${esc(n.content)}</p>`}<p class="small muted">${fmt(n.created_at)}</p>${isManager()&&!annotationTreated(n)&&n.status==='open'?`<button class="secondary" data-close-note="${n.id}">Marquer traitée</button>`:''}</div>`).join('');
   if(!visible.length)area.insertAdjacentHTML('beforeend',`<p class="muted">${filter==='closed'?'Aucune annotation traitée.':filter==='all'?'Aucune annotation pour le moment.':'Aucune annotation à traiter.'}</p>`);
   $$('[data-note-filter]',area).forEach(b=>b.onclick=()=>{filter=b.dataset.noteFilter;draw()});
   $$('[data-annotation-review]',area).forEach(b=>b.onclick=()=>openAnnotationDetails(notes.find(n=>n.id===b.dataset.annotationReview),()=>drawNotes(d,m,filter)));
   $$('[data-close-note]',area).forEach(b=>b.onclick=async()=>{
    b.disabled=true;
    try{
     const changed=await update('annotations',{status:'closed'},b.dataset.closeNote);
     const index=notes.findIndex(n=>n.id===changed.id);if(index!==-1)notes[index]=changed;
     data.annotations=data.annotations.map(n=>n.id===changed.id?changed:n);
     draw();
    }catch(e){error(e)}finally{b.disabled=false}
   });

  };
  draw();
 }catch(e){error(e)}
}
const offlineChecks=new WeakMap(),offlineDownloads=new Map();
function offlineIndicator(d,withDownload=false){
 if(!personalDevice||!canAccessDocument(d))return '';
 const id=esc(d.id);
 return `<span class="ew-status is-live ew-offline-status" data-offline-document="${id}" hidden>✓ Disponible hors connexion</span>
 ${withDownload?`<button type="button" class="secondary" data-offline-document="${id}" data-offline-download hidden>Télécharger hors connexion</button>`:''}`;
}
async function refreshOfflineIndicators(scope=document){
 const elements=$$('[data-offline-document]',scope);
 if(!elements.length)return;
 const owner=currentUser?.id,check={};
 const docs=[...new Set(elements.map(el=>el.dataset.offlineDocument))].map(documentById).filter(Boolean);
 elements.forEach(el=>offlineChecks.set(el,check));
 let saved=new Set();
 try{if(personalDevice)saved=await window.EW_OFFLINE.downloaded(docs)}
 catch(err){console.error('Vérification des téléchargements indisponible',err)}
 for(const element of elements){
  if(!element.isConnected||offlineChecks.get(element)!==check)continue;
  const id=element.dataset.offlineDocument,d=documentById(id);
  const visible=personalDevice&&currentUser?.id===owner&&d&&canAccessDocument(d);
  if(!element.hasAttribute('data-offline-download')){
   element.hidden=!visible||!saved.has(id);
   continue;
  }
  const task=offlineDownloads.get(owner+'/'+id);
  element.hidden=!visible||(saved.has(id)&&!task);
  element.disabled=!!task;
  element.textContent=task?.message||'Télécharger hors connexion';
  element.onclick=()=>downloadOffline(d);
 }
}
async function downloadOffline(d){
 if(!d)return;
 const owner=currentUser?.id,key=owner+'/'+d.id;
 if(offlineDownloads.has(key))return;
 const task={message:'Préparation du mode hors connexion…'};
 offlineDownloads.set(key,task);
 const progress=message=>{
  task.message=message;
  $$('[data-offline-download]').filter(button=>button.dataset.offlineDocument===d.id&&currentUser?.id===owner).forEach(button=>{
   button.disabled=true;button.textContent=message;
  });
 };
 progress(task.message);
 try{await window.EW_OFFLINE.prepare(d,progress)}
 catch(err){error(err)}
 finally{
  offlineDownloads.delete(key);
  refreshOfflineIndicators();
 }
}
function openAnnotation(d,parent,page=1,maxPage){
 if(!d||!hasPermission('annotate')||!canAccessDocument(d))return;
 const m=modal(`<h2>Nouvelle annotation — ${esc(d.filename)}</h2><form id="annoForm"><label for="annoPage">Page PDF</label><input type="number" min="1" ${maxPage?`max="${maxPage}"`:''} value="${page}" id="annoPage" required><label for="annoText">Commentaire</label><textarea id="annoText" required maxlength="2000" placeholder="Repère, erreur constatée, correction…"></textarea><label for="annoVisibility">Visibilité</label><select id="annoVisibility"><option value="personal">Personnelle</option><option value="shared">Partagée (alerte au référent)</option></select><button>Enregistrer l’annotation</button><p class="error" hidden></p></form>`);
 if(document.body.classList.contains('ew-editing'))m.classList.add('ew-editor-dialog');
 $('#annoForm',m).onsubmit=async e=>{
  e.preventDefault();const button=$('form button',m),message=$('form .error',m),content=$('#annoText',m).value.trim();
  if(!content){message.hidden=false;message.textContent='Ajoute un commentaire.';return}
  button.disabled=true;message.hidden=true;
  try{
   if(!navigator.onLine)throw Error('Connexion requise pour enregistrer ce commentaire. Tu peux ajouter du texte sur le schéma avec l’outil Texte hors connexion.');
   const note=await add('annotations',{document_id:d.id,author_id:currentUser.id,page:+$('#annoPage',m).value,content,visibility:$('#annoVisibility',m).value});
   if(note)data.annotations=[note,...data.annotations.filter(n=>n.id!==note.id)];
   m.remove();if(parent?.isConnected)drawNotes(d,parent);alertBox('Annotation enregistrée');
  }catch(err){message.hidden=false;message.textContent=err.message}finally{button.disabled=false}
 };
}
function publishButton(d){
 return canPublish()&&d.status==='draft'&&!d.catalogueOnly
  ?`<button type="button" data-publish="${esc(d.id)}">Publier</button>`:'';
}
function bindPublishButtons(container){
 $$('[data-publish]',container).forEach(button=>button.onclick=()=>publishDocument(button,container));
}
const publishingDocuments=new Set();
async function publishDocument(button,container){
 const d=data.documents.find(row=>row.id===button.dataset.publish);
 if(!canPublish()||d?.status!=='draft'||publishingDocuments.has(d.id))return;
 const owner=currentUser.id;
 if(!confirm(`Publier officiellement « ${d.filename} » ?`))return;
 publishingDocuments.add(d.id);
 button.disabled=true;
 button.textContent='Publication…';
 try{
  const src=await sb.storage.from('plans-drafts').download(d.storage_path);
  if(src.error)throw src.error;
  const target=`${d.cabinet_id}/${d.id}.pdf`;
  const up=await sb.storage.from('plans-public').upload(target,src.data,{contentType:'application/pdf',upsert:false});
  if(up.error&&Number(up.error.statusCode)!==409&&up.error.code!=='ResourceAlreadyExists')throw up.error;
  const result=await sb.rpc('publish_document',{p_id:d.id,p_public_path:target});
  if(result.error)throw result.error;
  if(currentUser?.id!==owner)return;
  checkPlanStorage();
  if(!$('#view')?.contains(button))container.remove();
  try{await loadAll()}catch(err){
   console.error(err);
   alertBox('Révision publiée. Rafraîchis pour afficher son nouveau statut.');
   return;
  }
  selectedCabinet=d.cabinet_id;
  renderCabinet();
  alertBox('Révision publiée. Accessible depuis le QR code.');
 }catch(err){error(err)}finally{
  publishingDocuments.delete(d.id);
  button.disabled=false;
  button.textContent='Publier';
 }
}
const recycleDay=24*60*60*1000;
const trashLabels={account:'Compte',affair:'Affaire',cabinet:'Armoire',document:'Schéma'};
async function changeTrash(kind,id,name,trash,onDone){
 const warning={account:' Le compte perdra son accès.',affair:' Ses armoires et leurs schémas seront aussi masqués.',cabinet:' Ses schémas seront aussi masqués.',document:''};
 if(trash&&!confirm(`Mettre « ${name} » dans la corbeille pendant 30 jours ?${warning[kind]}`))return;
 try{
  const result=await sb.rpc('set_trashed',{p_kind:kind,p_id:id,p_trash:trash});
  if(result.error)throw result.error;
  await refresh();onDone?.();
  alertBox(trash?'Déplacé dans la corbeille.':'Élément restauré.');
 }catch(err){error(err)}
}
function recycleDeadline(item){
 const dates=[item.date,...(item.parentDates||[])].filter(Boolean).map(date=>Date.parse(date)).filter(Number.isFinite);
 return dates.length?Math.min(...dates)+30*recycleDay:null;
}
function renderRecycleBin(){
 const view=$('#view');
 if(!isManager()){view.textContent='Accès réservé à l’administration et au chef d’atelier.';return}
 const now=Date.now();
 const entries=recycleBin.filter(item=>item.kind!=='account'||canManageAccounts())
   .map(item=>({...item,deadline:recycleDeadline(item)}))
   .sort((a,b)=>(a.deadline??Infinity)-(b.deadline??Infinity));
 view.innerHTML=`<section class="card"><h2>Corbeille</h2><p class="muted">Suppression définitive après 30 jours.</p>${entries.map((item,i)=>{
  const remaining=item.deadline===null?null:item.deadline-now;
  const days=remaining>0?Math.ceil(remaining/recycleDay):0;
  const count=remaining===null?'Date de mise à la corbeille inconnue':remaining<=0?'Suppression en cours':
    remaining<recycleDay?`Moins de ${Math.floor(remaining/(recycleDay/24))+1} h restantes`:`${days} jours restants`;
  return `<div class="item"><b>${esc(item.name)}</b>
  <p>${trashLabels[item.kind]}${item.context?' · '+esc(item.context):''} · ${fmt(item.date)}</p>
  <p><strong>${count}</strong>${remaining>0?` · Jusqu’au ${fmt(item.deadline)}`:''}</p>
  <button class="secondary" data-restore="${i}" ${remaining!==null&&remaining<=0?'disabled':''}>Restaurer</button></div>`
 }).join('')||'<p class="muted">La corbeille est vide.</p>'}</section>`;
 $$('[data-restore]',view).forEach(b=>b.onclick=async()=>{
  const item=entries[Number(b.dataset.restore)];b.disabled=true;
  try{await changeTrash(item.kind,item.id,item.name,false)}finally{if(b.isConnected)b.disabled=false}
 })
}
const correctionStatuses={unseen:'Pas encore vu',progress:'En cours',done:'Réalisé'};
function correctionAuthor(request){return request?.author_name||data.profiles.find(p=>p.id===request?.author_id)?.full_name||''}
async function openCorrectionRequest(id,showScheme=false,afterSaved,bindPageTools){
 let request=data.correction_requests.find(r=>r.id===id);
 if(request&&!Array.isArray(request.pages)){
  try{await loadPlanRequests(request.document_id)}catch(err){error(err);return}
  request=data.correction_requests.find(r=>r.id===id);
 }
 const d=data.documents.find(doc=>doc.id===request?.document_id);
 if(!request||!d){alertBox('Cette demande de correction est indisponible.',true);return}
 openAnnotationSummary(d,request.pages,{request,showScheme,afterSaved,bindPageTools});
}
function canReviewPlan(d){
 const affair=affairById(cabinetById(d?.cabinet_id)?.affair_id);
 return !!d&&(canManageAccounts()||(hasPermission('review')&&!!currentUser&&affair?.referent_id===currentUser.id));
}
function openAnnotationSummary(d,rows,{request,showScheme=false,afterSaved,bindPageTools,status}={}){
 const pages=[...new Set(rows.map(row=>Number(row.page)).filter(page=>page>0))].sort((a,b)=>a-b);
 const author=correctionAuthor(request||rows[0]);
 const pendingNote=rows.find(row=>row.id&&row.visibility==='shared'&&row.status==='open'&&!row.legacyReport);
 const canReview=canReviewPlan(d)&&!!(request||pendingNote);
 const m=modal(`<h2>${esc(d.filename)} · Rév. ${esc(d.revision)}</h2>
 <p>${esc(cabinetName(d.cabinet_id))}${request?' · '+fmt(request.submitted_at):''}</p>
 <p>${author?'Envoyé par '+esc(author):''}</p><p class="pill">${esc(request?correctionStatuses[request.status]:status)}</p>
 ${!canReview&&request?.review_comment?`<p class="ew-review-comment"><strong>Retour sur la correction</strong><br>${esc(request.review_comment)}</p>`:''}
 ${request?`<div class="toolbar"><button id="exportRequest" type="button" class="secondary">Exporter le PDF corrigé</button></div>`:''}
 <h3>Pages annotées</h3><div class="toolbar">${pages.map(page=>`<button type="button" class="secondary" data-review-page="${esc(page)}">Page ${esc(page)}</button>`).join('')}</div>
 ${bindPageTools?'<div data-correction-page-tools></div>':''}
 ${rows.filter(row=>!isDrawing(row)).map(row=>`<p><strong>Page ${esc(row.page)}</strong> · ${esc(row.content)}</p>`).join('')}
 ${canReview?`<p>Choisis le statut puis touche « Enregistrer le retour ».</p><form id="correctionStatus"><label for="correctionStatusValue">Statut</label><select id="correctionStatusValue">${Object.entries(correctionStatuses).map(([value,label])=>`<option value="${value}" ${value===(request?.status||'unseen')?'selected':''}>${label}</option>`).join('')}</select>
 <label for="correctionReviewComment">Commentaire pour le câbleur (facultatif)</label>
 <textarea id="correctionReviewComment" rows="3" maxlength="500" placeholder="Ex. Intégré dans la rév. C">${esc(request?.review_comment||'')}</textarea>
 <button>Enregistrer le retour</button><div id="correctionError" class="error" hidden></div></form>`:''}`);
 if(request)$('#exportRequest',m).onclick=e=>exportAnnotated(e.currentTarget,d,rows);
 const viewPage=page=>request
  ?window.EW_PDF_EDITOR?.open({sb,document:d,user:currentUser,docUrl,initialPage:page,readOnly:true,annotationRows:rows,correctionAuthor:author})
  :openCorrections(d.id,page);
 $$('[data-review-page]',m).forEach(b=>b.onclick=()=>viewPage(b.dataset.reviewPage));
 bindPageTools?.(m);
 if(showScheme&&pages.length)viewPage(pages[0]);
 if(!canReview)return;
 $('#correctionStatus',m).onsubmit=async e=>{
  e.preventDefault();
  const form=e.currentTarget,button=form.querySelector('button'),message=$('#correctionError',form);
  button.disabled=true;message.hidden=true;
  try{
   const resultStatus=$('#correctionStatusValue',form).value;
   const comment=$('#correctionReviewComment',form).value.trim();
   const result=request
    ?await sb.rpc('set_correction_status',{p_id:request.id,p_status:resultStatus,p_submitted_at:request.submitted_at,p_comment:comment})
    :await sb.rpc('set_shared_annotation_status',{p_annotation:pendingNote.id,p_content:pendingNote.content,p_status:resultStatus,p_comment:comment});
   if(result.error)throw result.error;
   await refresh();m.remove();await afterSaved?.();alertBox('Statut enregistré : '+correctionStatuses[resultStatus]+(resultStatus==='done'?' · Classé dans Traitées.':'.'));
  }catch(err){message.textContent=err.message;message.hidden=false}finally{button.disabled=false}
 }
}
let notificationFilter='active';
function notificationRequest(n){
 const id=(n.kind==='correction_schema'||n.kind==='correction_feedback')&&/^\?correction=([0-9a-f-]{36})$/i.exec(n.url)?.[1];
 return id?data.correction_requests.find(r=>r.id===id):null;
}
function notificationTreated(n){return n.kind==='correction_schema'&&notificationRequest(n)?.status==='done'}
function notificationRows(rows,filter){return rows.filter(n=>filter==='all'||(filter==='done'?notificationTreated(n):!notificationTreated(n)))}
async function refreshNotificationList(initial=false){
 const userId=currentUser?.id;
 if(!userId||document.hidden)return;
 try{
  const showing=tab==='annotations';
  const [notes,requests,annotations]=await Promise.all([q('notifications'),q('correction_requests',null,showing?undefined:new Set()),showing?q('annotations'):null]);
  if(currentUser?.id!==userId||showing!==(tab==='annotations'))return;
  data.notifications=notes;data.correction_requests=requests;
  if(annotations)data.annotations=annotations;
  const bell=$('#ew-notifs'),dot=$('.ew-notif-dot',bell||document);
  if(dot&&!notes.some(n=>!n.is_read&&!notificationTreated(n)))dot.remove();
  if(bell&&!dot&&notes.some(n=>!n.is_read&&!notificationTreated(n))){const badge=document.createElement('span');badge.className='ew-notif-dot';bell.append(badge)}
  if(tab==='notifications'&&$('#view'))renderNotifications();
  if(tab==='annotations'&&$('#view'))renderAnnotations($('#view [data-note-filter][aria-pressed="true"]')?.dataset.noteFilter||'open');
 }catch(err){
  console.error(err);
  if(initial===true&&tab==='annotations'&&$('#view')){
   $('#view').innerHTML='<button id="retryNotes">Réessayer de charger les annotations</button>';
   $('#retryNotes').onclick=()=>refreshNotificationList(true);
  }
 }
}
function renderNotifications(filter=notificationFilter){
 notificationFilter=filter;
 const v=$('#view');
 const all=data.notifications.filter(n=>n.recipient_id===currentUser.id).sort((a,b)=>b.created_at.localeCompare(a.created_at)),notes=notificationRows(all,filter);
 v.innerHTML=`<section class="card"><h2>Notifications</h2><div class="toolbar" role="group" aria-label="Filtrer les notifications">${[['active','À suivre'],['done','Traitées'],['all','Toutes']].map(([value,label])=>`<button type="button" class="${value===filter?'':'secondary'}" data-notification-filter="${value}" aria-pressed="${value===filter}">${label} (${notificationRows(all,value).length})</button>`).join('')}</div>${notes.length?notes.map(n=>{
  const isFeedback=n.kind==='correction_feedback';
  const chatPeer=n.kind==='direct_message'&&messagePeer(n.url);
  const documentId=n.kind==='revision_published'&&/^\?document=([0-9a-f-]{36})$/i.exec(n.url)?.[1];
  const id=(n.kind==='correction_schema'||isFeedback)&&/^\?correction=([0-9a-f-]{36})$/i.exec(n.url)?.[1];
  const request=notificationRequest(n),author=id&&correctionAuthor(request);
  const previousAuthor=!isFeedback&&author&&!String(n.body).includes(' · Envoyé par ')?' · Envoyé par '+author:'';
  return `<div class="item"><b>${id?(isFeedback?'Retour du référent':'Schéma modifié'):(documentId?'Nouvelle révision':chatPeer?'Nouveau message':esc(n.kind))}${n.is_read?'':' · Nouvelle'}</b><p>${esc(n.body+(previousAuthor||''))}</p><small>${fmt(n.created_at)}</small>${request?`<p class="pill">${esc(correctionStatuses[request.status])}</p>`:''}${id?`<div class="toolbar"><button class="secondary" data-notice="${esc(n.id)}" data-notice-request="${esc(id)}" data-show-scheme="${isFeedback?'no':'yes'}">${isFeedback?'Voir le retour':'Ouvrir le schéma modifié'}</button>${!isFeedback?`<button class="secondary" data-notice="${esc(n.id)}" data-notice-request="${esc(id)}" data-show-scheme="no">Voir le suivi</button>`:''}</div>`:documentId?`<div class="toolbar"><button class="secondary" data-revision="${esc(documentId)}" data-notice-id="${esc(n.id)}">Ouvrir la révision</button></div>`:chatPeer?`<div class="toolbar"><button type="button" class="secondary" data-chat-notice="${esc(chatPeer)}">Ouvrir la conversation</button></div>`:''}<div class="toolbar"><button type="button" class="secondary" data-delete-notice="${esc(n.id)}">Supprimer</button></div></div>`
 }).join(''):`<div class="empty">${filter==='done'?'Aucune notification traitée.':filter==='all'?'Aucune notification pour le moment.':'Aucune notification à suivre.'}</div>`}</section>`;
 $$('[data-notification-filter]',v).forEach(b=>b.onclick=()=>renderNotifications(b.dataset.notificationFilter));
 $$('[data-delete-notice]',v).forEach(button=>button.onclick=async()=>{
  const userId=currentUser.id,id=button.dataset.deleteNotice;
  button.disabled=true;
  try{
   const result=await sb.from('notifications').delete().eq('id',id).eq('recipient_id',userId);
   if(result.error)throw result.error;
   if(currentUser?.id!==userId)return;
   data.notifications=data.notifications.filter(n=>n.id!==id);
   renderNotifications();
   await refreshNotificationList();
  }catch(err){error(err)}finally{button.disabled=false}
 });
 $$('[data-chat-notice]',v).forEach(b=>b.onclick=()=>openDirectChat(b.dataset.chatNotice));
 $$('[data-revision]',v).forEach(b=>b.onclick=async()=>{
  data.documents=await q('documents');await openDocument(b.dataset.revision);
  try{await update('notifications',{is_read:true},b.dataset.noticeId);await refreshNotificationList()}catch(err){error(err)}
 });
 $$('[data-notice]',v).forEach(b=>b.onclick=async()=>{
  b.disabled=true;
  try{
   data.correction_requests=await q('correction_requests',null,new Set());
   openCorrectionRequest(b.dataset.noticeRequest,b.dataset.showScheme==='yes');
   if(notes.some(n=>n.id===b.dataset.notice&&!n.is_read))await update('notifications',{is_read:true},b.dataset.notice);
   await refreshNotificationList();
  }catch(err){error(err)}finally{b.disabled=false}
 })
}
function renderBackup(){const v=$('#view');v.innerHTML=`<section class="card"><h2>Sauvegarde de vos données</h2><p>Export JSON de vos projets, armoires, documents (métadonnées), annotations et signalements. Les fichiers PDF doivent être sauvegardés séparément.</p><button id="backupExport">Exporter les données JSON</button><p class="warning">L'import doit être contrôlé : une restauration automatique de données partagées peut écraser les informations d'autres utilisateurs. La V1 fournit un import de vérification sans écriture en base.</p><label>Vérifier une sauvegarde JSON</label><input type="file" id="backupImport" accept="application/json,.json"><pre id="backupInfo" class="muted"></pre></section>`;$('#backupExport').onclick=async e=>{const button=e.currentTarget;button.disabled=true;try{const drawings=await completeDrawings();downloads('elecworkshop-sauvegarde-'+new Date().toISOString().slice(0,10)+'.json',new Blob([JSON.stringify({version:1,exported_at:new Date().toISOString(),data:{...data,...drawings}},null,2)],{type:'application/json'}))}catch(err){error(err)}finally{button.disabled=false}};$('#backupImport').onchange=async e=>{try{const f=e.target.files[0],x=JSON.parse(await f.text());if(x.version!==1||!x.data?.cabinets)throw Error('Fichier incompatible');$('#backupInfo').textContent=`Sauvegarde valide : ${x.data.affairs?.length||0} affaires, ${x.data.cabinets?.length||0} armoires. Restauration non appliquée.`}catch(e){error(e)}}}
function qrMatrix(c){
 if(!window.QRCode)throw Error('Génération QR indisponible.');
 const generator=new window.QRCode(document.createElement('div'),{width:128,height:128,correctLevel:window.QRCode.CorrectLevel.M});
 generator.makeCode(publicUrl(c));
 const code=generator._oQRCode;
 if(!code?.modules?.length)throw Error('Génération QR indisponible.');
 return code.modules;
}
const labelWidth=856,labelHeight=540;
function labelDefaults(c){
 return {title:String(c.name||'Armoire').slice(0,60),detail:String(affairById(c.affair_id)?.name||'').slice(0,70),
  footer:'Scanner pour ouvrir le schéma'};
}
function labelSettings(c){
 const fallback=labelDefaults(c),stored=c.label_settings;
 if(!stored)return fallback;
 return {title:stored.title,detail:stored.detail,footer:stored.footer==='Scanner pour ouvrir les schémas'?fallback.footer:stored.footer};
}
function labelLayout(matrix,settings,ctx){
 const ink='#000000';
 const rects=[],texts=[];
 const rect=(color,x,y,w,h)=>rects.push({color,x,y,w,h});
 const textX=446,textWidth=374,font=size=>'700 '+size+'px Arial, sans-serif';
 function wrapText(text,size){
  ctx.font=font(size);
  const lines=[];
  let line='';
  for(const word of text.trim().split(/\s+/)){
   const combined=line?line+' '+word:word;
   if(ctx.measureText(combined).width<=textWidth){line=combined;continue}
   if(line)lines.push(line);
   line='';
   for(const letter of word){
    if(line&&ctx.measureText(line+letter).width>textWidth){lines.push(line);line=''}
    line+=letter;
   }
  }
  if(line)lines.push(line);
  return lines;
 }
 function typographic(text,top,bottom,nominal,maxLines){
  if(!text?.trim())return;
  let size=nominal,lines,leading;
  do{
   lines=wrapText(text,size);leading=Math.ceil(1.13*size);
   if(lines.length<=maxLines&&leading*lines.length<=bottom-top)break;
   size--;
  }while(size>0);
  const y=top+Math.floor((bottom-top-leading*lines.length)/2);
  lines.forEach((line,i)=>texts.push({text:line,x:textX,y:y+i*leading,size,bold:true,color:ink,font:font(size)}));
 }
 rect('#ffffff',0,0,labelWidth,labelHeight);
 rect(ink,12,12,832,516);
 rect('#ffffff',14,14,828,512);
 rect(ink,421,44,2,452);
 rect(ink,textX,108,48,3);
 rect(ink,textX,418,textWidth,2);
 const size=matrix.length,step=Math.floor(348/(size+8));
 const x=218-Math.floor(size*step/2),y=270-Math.floor(size*step/2);
 matrix.forEach((row,j)=>row.forEach((black,i)=>{if(black)rect('#000000',x+i*step,y+j*step,step,step)}));
 typographic('Caille électricité',48,105,34,1);
 typographic(settings.title||'Armoire',122,295,54,3);
 typographic(settings.detail,307,406,38,2);
 typographic(settings.footer,432,518,33,2);
 return {rects,texts};
}
function paintLabel(canvas,layout){
 const ctx=canvas.getContext('2d');
 for(const {color,x,y,w,h} of layout.rects){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 ctx.textBaseline='top';
 for(const item of layout.texts){
  ctx.fillStyle=item.color;ctx.font=item.font;ctx.fillText(item.text,item.x,item.y);
 }
}
async function labelPng(canvas){
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('Export PNG indisponible.');
 // Canvas exports can default to 96 dpi. Set the density used by the 85.6 × 54 mm layout.
 const bytes=new Uint8Array(await blob.arrayBuffer());
 const source=new DataView(bytes.buffer);
 const density=new Uint8Array(21),chunk=new DataView(density.buffer);
 chunk.setUint32(0,9);
 density.set([112,72,89,115],4); // pHYs
 chunk.setUint32(8,10000);chunk.setUint32(12,10000);density[16]=1; // pixels per metre
 let crc=0xffffffff;
 for(const byte of density.subarray(4,17)){
  crc^=byte;
  for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
 }
 chunk.setUint32(17,(crc^0xffffffff)>>>0);
 const parts=[bytes.subarray(0,8)];
 for(let offset=8;offset+12<=bytes.length;){
  const length=source.getUint32(offset),type=source.getUint32(offset+4),end=offset+length+12;
  if(type!==0x70485973)parts.push(bytes.subarray(offset,end));
  if(type===0x49484452)parts.push(density);
  offset=end;
 }
 return new Blob(parts,{type:'image/png'});
}
function labelSvg(layout){
 const rects=layout.rects.map(r=>`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${r.color}"/>`).join('');
 const text=layout.texts.map(t=>`<text x="${t.x}" y="${t.y}" fill="${t.color}" font-size="${t.size}" font-weight="${t.bold?700:400}" dominant-baseline="text-before-edge">${esc(t.text)}</text>`).join('');
 return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="85.6mm" height="54mm" viewBox="0 0 856 540" font-family="Arial,sans-serif">${rects}${text}</svg>`],{type:'image/svg+xml'});
}
function labelWmf(layout){
 const records=[];
 function record(code,params){
  const bytes=new Uint8Array(6+params.length*2),view=new DataView(bytes.buffer);
  view.setUint32(0,bytes.length/2,true);view.setUint16(4,code,true);
  params.forEach((value,i)=>view.setUint16(6+i*2,value&65535,true));
  records.push(bytes);
 }
 const objects=new Map();
 const selectBrush=color=>{
  if(!objects.has(color)){
   const r=parseInt(color.slice(1,3),16),g=parseInt(color.slice(3,5),16),b=parseInt(color.slice(5,7),16);
   objects.set(color,objects.size+1);
   record(0x02FC,[0,r|(g<<8),b,0]);
  }
  record(0x012D,[objects.get(color)]);
 };
 const rect=(x,y,w,h)=>record(0x041B,[y+h,x+w,y,x]);
 record(0x0103,[8]);record(0x020B,[0,0]);record(0x020C,[labelHeight,labelWidth]);
 record(0x02FA,[5,0,0,0,0]);record(0x012D,[0]); // No pen, so edges stay on the pixel grid.
 let lastColor;
 for(const r of layout.rects){
  if(r.color!==lastColor){selectBrush(r.color);lastColor=r.color}
  rect(r.x,r.y,r.w,r.h);
 }
 // Convert the same glyphs as the preview into vector rectangles. This keeps accents and
 // removes the WMF importer's dependency on the printer's available fonts.
 const glyph=document.createElement('canvas');
 glyph.width=376;
 glyph.height=76;
 const ctx=glyph.getContext('2d',{willReadFrequently:true});
 ctx.textBaseline='top';ctx.fillStyle='#000';
 for(const item of layout.texts){
  ctx.clearRect(0,0,glyph.width,glyph.height);
  ctx.font=item.font;ctx.fillText(item.text,0,0);
  const width=Math.min(glyph.width,Math.ceil(ctx.measureText(item.text).width)+1);
  const height=Math.min(glyph.height,Math.ceil(item.size*1.35));
  if(!width)continue;
  const pixels=ctx.getImageData(0,0,width,height).data;
  selectBrush(item.color);
  let openRuns=new Map();
  for(let y=0;y<=height;y++){
   let start=-1;
   const nextRuns=new Map();
   for(let x=0;x<=width;x++){
    const ink=y<height&&x<width&&pixels[(y*width+x)*4+3]>=112;
    if(ink&&start<0)start=x;
    if(!ink&&start>=0){
     const key=start+':'+x;
     nextRuns.set(key,openRuns.get(key)||{x:start,y,width:x-start});
     openRuns.delete(key);start=-1;
    }
   }
   for(const run of openRuns.values())rect(item.x+run.x,item.y+run.y,run.width,y-run.y);
   openRuns=nextRuns;
  }
 }
 record(0x0000,[]);
 const size=records.reduce((sum,r)=>sum+r.length,0),buffer=new Uint8Array(40+size),header=new DataView(buffer.buffer);
 header.setUint32(0,0x9ac6cdd7,true);header.setInt16(10,labelWidth,true);header.setInt16(12,labelHeight,true);
 header.setUint16(14,254,true);
 let checksum=0;for(let i=0;i<20;i+=2)checksum^=header.getUint16(i,true);
 header.setUint16(20,checksum,true);header.setUint16(22,1,true);header.setUint16(24,9,true);
 header.setUint16(26,0x300,true);header.setUint32(28,(18+size)/2,true);
 header.setUint16(32,objects.size+1,true);header.setUint32(34,Math.max(...records.map(r=>r.length/2)),true);
 let offset=40;for(const r of records){buffer.set(r,offset);offset+=r.length}
 return new Blob([buffer],{type:'application/octet-stream'});
}
function openLabelEditor(c){
 const editable=isCreator();
 let matrix;
 try{matrix=qrMatrix(c)}catch(err){error(err);return}
 let baseline=c.label_settings??null,saved=labelSettings(c),layout,saving=false;
 const m=modal(`<h2>Étiquette de l’armoire</h2>
  <canvas class="ew-label-preview" width="856" height="540" role="img" aria-label="Aperçu de l’étiquette QR"></canvas>
  <p class="ew-label-size">Format carte bancaire · 85,6 × 54 mm</p>
  <form class="ew-label-form" data-close-ignore>
   <fieldset ${editable?'':'hidden'}>
    <label for="labelTitle">Titre <input id="labelTitle" name="title" maxlength="60" required></label>
    <label for="labelDetail">Sous-titre <input id="labelDetail" name="detail" maxlength="70"></label>
    <label for="labelFooter">Texte du bas <input id="labelFooter" name="footer" maxlength="48"></label>
    <button type="submit">Enregistrer l’étiquette</button>
   </fieldset>
   <p role="status" class="ew-label-message" aria-live="polite"></p>
   <div class="toolbar ew-label-export" aria-label="Exporter l’étiquette">
    <button type="button" class="secondary" data-label-format="wmf">WMF</button>
    <button type="button" class="secondary" data-label-format="svg">SVG</button>
    <button type="button" class="secondary" data-label-format="png">PNG</button>
   </div>
  </form>`);
 const canvas=$('canvas',m),form=$('form',m),status=$('[role=status]',m),save=$('[type=submit]',m),exports=$$('[data-label-format]',m);
 for(const key of Object.keys(saved))form.elements[key].value=saved[key];
 const read=()=>({title:form.elements.title.value.trim(),detail:form.elements.detail.value.trim(),
  footer:form.elements.footer.value.trim()});
 const dirty=()=>JSON.stringify(read())!==JSON.stringify(saved);
 function redraw(){
  layout=labelLayout(matrix,read(),canvas.getContext('2d'));
  paintLabel(canvas,layout);
  save.disabled=saving||!dirty();
  exports.forEach(button=>button.disabled=saving||dirty());
  if(!dirty())delete form.dataset.ewUpdateDirty;
 }
 let closeAfterSave=false;
 m.closeOptions={dirty,busy:()=>saving,save:()=>{
  if(!form.reportValidity())return;
  closeAfterSave=true;form.requestSubmit();
 }};
 function refreshPreview(){
  status.textContent=dirty()?'Enregistre les changements avant d’exporter.':'';
  redraw();
 }
 form.addEventListener('input',refreshPreview);
 form.addEventListener('change',refreshPreview);
 form.onsubmit=async e=>{
  e.preventDefault();
  if(!editable||saving||!dirty())return;
  const settings={...read(),style:'clair'};
  if(!settings.title){status.textContent='Saisis un titre.';closeAfterSave=false;return}
  saving=true;$('fieldset',form).disabled=true;
  redraw();status.textContent='Enregistrement…';
  try{
   let query=sb.from('cabinets').update({label_settings:settings}).eq('id',c.id);
   query=baseline===null?query.is('label_settings',null):query.eq('label_settings',JSON.stringify(baseline));
   const result=await query.select('label_settings').maybeSingle();
   if(result.error)throw result.error;
   if(!result.data)throw Error('L’étiquette a changé ailleurs. Rouvre l’armoire avant de réessayer.');
   c.label_settings=baseline=result.data.label_settings;
   saved=labelSettings(c);
   for(const key of Object.keys(saved))form.elements[key].value=saved[key];
   status.textContent='Étiquette enregistrée.';
   if(closeAfterSave)m.remove();
  }catch(err){status.textContent=err.message||'Impossible d’enregistrer l’étiquette.'}
  finally{saving=false;closeAfterSave=false;$('fieldset',form).disabled=false;redraw()}
 };
 for(const button of exports)button.onclick=async()=>{
  if(saving||dirty())return;
  const format=button.dataset.labelFormat,name=c.name+'.'+format;
  try{
   const file=format==='png'?await labelPng(canvas):format==='svg'?labelSvg(layout):labelWmf(layout);
   downloads(name,file);
  }
  catch(err){status.textContent=err.message||'Export indisponible.'}
 };
 redraw();
}
async function exportAnnotated(button,d,snapshot){
 const label=button.textContent;
 button.disabled=true;button.textContent='Préparation du PDF…';
 try{
  const editor=window.EW_PDF_EDITOR;
  if(!editor?.exportCorrections)throw Error('L’export PDF est indisponible.');
  const notes=snapshot?{data:snapshot}:await sb.from('annotations').select('page,content').eq('document_id',d.id)
    .eq('visibility','shared').order('created_at',{ascending:true});
  if(notes.error)throw notes.error;
  const response=await fetch(await docUrl(d));
  if(!response.ok)throw Error('Impossible de récupérer le PDF original.');
  const width=Math.min(1250,Math.max(280,document.documentElement.clientWidth-18));
  const bytes=await editor.exportCorrections(await response.arrayBuffer(),notes.data||[],width);
  const base=d.filename.replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|]/g,'_').slice(0,120);
  const revision=(d.revision||'').replace(/[^a-z0-9._-]/gi,'_');
  const title='Corrigé - '+base+(revision?' - Rév '+revision:'')+'.pdf';
  const file=new File([bytes],title,{type:'application/pdf'});
  showExportFile(file);
 }catch(err){modal(`<h2>Export du PDF corrigé</h2><p>${esc(err.message||'Impossible de préparer le PDF.')}</p>`)}
 finally{button.disabled=false;button.textContent=label}
}

function showExportFile(file){
 const url=URL.createObjectURL(file);
 const m=modal(`<h2>PDF corrigé prêt</h2><p>${esc(file.name)}</p>
 <div class="toolbar"><a id="downloadCorrected" class="btn secondary" href="${esc(url)}" download="${esc(file.name)}">Télécharger le PDF</a>
 <button type="button" id="shareCorrected" hidden>Partager le PDF</button></div><p id="shareFeedback" class="error" hidden></p>`);
 const share=$('#shareCorrected',m);
 if(navigator.canShare?.({files:[file]})){
  share.hidden=false;
  share.onclick=async()=>{
   try{await navigator.share({files:[file],title:file.name})}
   catch(err){if(err.name!=='AbortError'){$('#shareFeedback',m).hidden=false;$('#shareFeedback',m).textContent='Partage indisponible. Tu peux télécharger le PDF.'}}
  };
 }
 m.addEventListener('click',event=>{
  if(event.target===m||event.target.closest('[data-close]'))setTimeout(()=>URL.revokeObjectURL(url),3000);
 });
}
let offlineStartView=null,recoveringOnline=false;
async function offlineStart(expectedUser){
 if(roleContext)return false;
 const identity=await window.EW_OFFLINE.resume();
 if(!identity||(expectedUser&&identity.id!==expectedUser))return false;
 currentUser={id:identity.id};profile=identity.profile;sessionBar.innerHTML='';
 offlineStartView=document.createElement('section');app.replaceChildren(offlineStartView);
 await window.EW_OFFLINE.render(offlineStartView);return true;
}
async function recoverOnline(manual=false){
 const view=offlineStartView;
 const stillOffline=()=>offlineStartView===view&&view?.isConnected;
 const canRestore=()=>stillOffline()&&navigator.onLine&&!document.querySelector('.ew-editor-backdrop,.modal-bg');
 if(!canRestore()||recoveringOnline||(!manual&&document.hidden))return;
 recoveringOnline=true;
 try{
  if(manual)tab='account';
  await signedIn(canRestore);
 }catch(err){
  if(stillOffline()&&(manual||!connectionError(err)))error(err);
 }finally{recoveringOnline=false}
}
function updateOfflineScreen(){
 refreshOfflineIndicators();
 const view=$('#view')||(offlineStartView?.isConnected?offlineStartView:null);
 if(view?.querySelector('[data-offline-list]'))window.EW_OFFLINE.render(view).catch(error);
}
async function startWorkspace(){
 const token=new URL(location.href).searchParams.get('qr');
 const openSignedOut=()=>token&&!professionalEntry?publicPage(token):showLogin();
 // Mobile connectivity and the auth endpoint can each be briefly unavailable on startup.
 const pause=()=>new Promise(resolve=>setTimeout(resolve,500));
 if(!navigator.onLine)await pause();
 let expectedUser,networkError;
 for(let attempt=0;attempt<2&&navigator.onLine;attempt++){
  try{
   const result=await authRequest(sb.auth.getSession());
   if(result.error)throw result.error;
   expectedUser=result.data.session?.user?.id;
   if(expectedUser)await signedIn();
   else await openSignedOut();
   return;
  }catch(err){
   if(!connectionError(err))throw err;
   networkError=err;
   if(attempt===0&&navigator.onLine)await pause();
  }
 }
 if(await offlineStart(expectedUser))return;
 if(networkError&&navigator.onLine)throw networkError;
 await openSignedOut();
}
async function init(){if(!sb){main('<section class="card"><h1>Configuration requise</h1><p>Renseignez <code>config.js</code> avec votre URL Supabase et la clé publishable (anon).</p><p>Voir le guide <b>DEPLOIEMENT_IPHONE.md</b>.</p></section>');return}
 if(clientPage){await publicPage(urlParams.get('qr'),sb);return}
 window.EW_OFFLINE.init({
  client:sb,canAccessDocument,canManageSymbols:()=>isManager(),manageSymbols:manageSymbolLibrary,getUser:()=>currentUser,personal:()=>personalDevice,docUrl,canAnnotate:()=>hasPermission('annotate'),
  report:error,isActiveAnnotation,
  openOnline:async id=>{await loadAll();await openDocument(id)},
  back:async()=>{
   if(offlineStartView?.isConnected){await recoverOnline(true);return}
   tab='account';if(roleContext)render();else await signedIn();
  },
  signOut:async()=>{offlineStartView=null;await signOutDevice();currentUser=null;profile=null;showLogin()}
 });
 setInterval(pollChatNotices,5000);
 document.addEventListener('visibilitychange',pollChatNotices);
 if(roleContext){initRoleView();return}
 navigator.serviceWorker?.addEventListener('message',event=>{
  const peer=event.data?.type==='ew-open-chat'&&event.data.peer;
  if(!isUuid(peer))return;
  if(currentUser&&$('#view'))openDirectChat(peer);else requestedChatPeer=peer;
 });
 window.addEventListener('ew-offline-change',updateOfflineScreen);
 if(!roleContext)window.EW_PUSH?.init({client:sb,getUser:()=>currentUser,isPersonal:()=>personalDevice});
 const startedOffline=!navigator.onLine;
 await startWorkspace();
 if(startedOffline)recoverOnline();
 const resumeWorkspace=()=>{checkInactivity();recoverOnline()};
 setInterval(resumeWorkspace,15000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeWorkspace()});
 window.addEventListener('pageshow',resumeWorkspace);
 setInterval(refreshNotificationList,30000);document.addEventListener('visibilitychange',refreshNotificationList);
 window.addEventListener('online',()=>{
  updateOfflineScreen();
  if(offlineStartView?.isConnected){recoverOnline();return}
  if(currentUser)alertBox('Connexion Internet retrouvée. Les corrections en attente seront vérifiées avant synchronisation.')
 })
}
init().catch(error);
})();