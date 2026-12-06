/* ElecWorkshop Plans — bibliothèque partagée et dessin vectoriel de symboles. */
(()=>{'use strict';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n},copy=x=>JSON.parse(JSON.stringify(x)),clamp=x=>Math.max(0,Math.min(1,x));
function button(text,run,cls='secondary'){const b=el('button',text,cls);b.type='button';b.onclick=run;return b}
function bounds(path){const[t,a,b,c,d]=path;if(t==='r')return[a,b,a+c,b+d];if(t==='c')return[a-c,b-c,a+c,b+c];if(t==='e')return[a-c,b-d,a+c,b+d];if(t==='t'){const size=Number(path[4])||.3,width=Math.max(size*.6,String(c).length*size*.6);return[a-width/2,b-size,a+width/2,b+.02]}const pts=t==='b'?[[a,b],[c,d],[path[5],path[6]],[path[7],path[8]]]:[[a,b],[c,d]];return[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))]}
function movePath(p,dx,dy){const q=copy(p);for(const index of (['r','c','e','t'].includes(p[0])?[1]:p[0]==='b'?[1,3,5,7]:[1,3])){q[index]+=dx;q[index+1]+=dy}return q}
async function open({sb,user}){
 const permission=await sb.from('profiles').select('role,active').eq('id',user.id).single();if(permission.error)throw permission.error;
 if(!permission.data?.active||!['admin','chef'].includes(permission.data.role))throw Error('La gestion des symboles est réservée à l’administrateur et au chef d’atelier.');
 const api=window.EW_PDF_EDITOR;if(!api)throw Error('Outils de symboles indisponibles.');
 let rows=[],catalog=[],draft=null,original=null,dirty=false,saving=false,deleted=false,mode='select',paths=[],selected=-1,gesture=null,preview=null,undo=[],redo=[];
 const backdrop=el('section',undefined,'ew-symbol-manager'),panel=el('div',undefined,'ew-symbol-manager-panel'),head=el('header'),title=el('strong','Bibliothèque de symboles'),close=button('Fermer',finish),status=el('p','','ew-symbol-message');
 head.append(title,close);panel.append(head);backdrop.append(panel);document.body.append(backdrop);
 const listView=el('section',undefined,'ew-symbol-browser'),filters=el('div',undefined,'ew-symbol-filters'),search=el('input'),category=el('select'),newBtn=button('+ Créer un symbole',()=>edit(null)),trash=button('Symboles supprimés',()=>{deleted=!deleted;trash.textContent=deleted?'Bibliothèque active':'Symboles supprimés';renderList()});
 search.type='search';search.placeholder='Rechercher un symbole';search.setAttribute('aria-label','Rechercher un symbole');category.setAttribute('aria-label','Filtrer les catégories');filters.append(search,category,newBtn,trash);const list=el('div',undefined,'ew-managed-list');listView.append(filters,list);panel.append(listView);
 const design=el('section',undefined,'ew-symbol-designer');design.hidden=true;panel.append(design,status);
 function message(text,bad=false){status.textContent=text;status.classList.toggle('error',bad)}
 function lock(value){saving=value;backdrop.classList.toggle('is-saving',value);if(value){backdrop._controls=[...backdrop.querySelectorAll('button,input,select')].map(element=>({element,disabled:element.disabled}));for(const c of backdrop._controls)c.element.disabled=true}else{for(const c of backdrop._controls||[])c.element.disabled=c.disabled;backdrop._controls=[]}}
 async function load(){const r=await sb.from('electrical_symbols').select('*').order('category').order('name');if(r.error)throw r.error;rows=r.data||[];catalog=api.catalog(rows);renderList()}
 function renderList(){
  const previous=category.value;category.replaceChildren(new Option('Toutes les catégories',''));for(const name of [...new Set(catalog.map(s=>s.category))].sort((a,b)=>a.localeCompare(b,'fr')))category.append(new Option(name,name));category.value=previous;
  list.replaceChildren();const query=search.value.toLocaleLowerCase('fr');
  for(const s of catalog.filter(s=>(s.active===false)===deleted&&(!category.value||s.category===category.value)&&[s.name,s.category].join(' ').toLocaleLowerCase('fr').includes(query))){
   const card=el('article',undefined,'ew-managed-symbol'),canvas=el('canvas'),text=el('div'),actions=el('div',undefined,'ew-managed-actions');canvas.width=canvas.height=184;api.drawSymbol(canvas.getContext('2d'),{x:.5,y:.5,w:.72,h:.72,paths:s.paths},184,184);text.append(el('strong',s.name),el('small',s.category));
   if(deleted)actions.append(button('Restaurer',()=>setActive(s,true)));
   else actions.append(button('Modifier',()=>edit(s)),button('Dupliquer',()=>edit({...copy(s),id:null,slug:null,name:s.name+' (copie)'},true)),button('Supprimer',()=>setActive(s,false)));
   card.append(canvas,text,actions);list.append(card);
  }
  if(!list.children.length)list.append(el('p',deleted?'Aucun symbole supprimé.':'Aucun symbole dans cette sélection.'));
 }
 search.oninput=renderList;category.onchange=renderList;
 let choosing=false;
 async function leaveDraft(continuation){
  if(saving||choosing)return;
  if(dirty){
   choosing=true;
   const choice=window.EW_UNSAVED?await window.EW_UNSAVED.ask():confirm('Quitter le dessin sans enregistrer ?')?'discard':'cancel';
   choosing=false;
   if(choice==='cancel')return;
   if(choice==='save'){await saveDraft();if(dirty)return}
  }
  continuation();
 }
 function browse(){return leaveDraft(()=>{draft=null;dirty=false;design.hidden=true;listView.hidden=false;message('')})}
 async function write(s,payload){
  if(s?.id&&!String(s.id).startsWith('builtin:')){
   const r=await sb.from('electrical_symbols').update(payload).eq('id',s.id).eq('name',s.name).eq('category',s.category).eq('active',s.active!==false).eq('paths',JSON.stringify(s.paths)).select().single();
   if(r.error)throw Error('Enregistrement impossible ou symbole modifié entre-temps. '+r.error.message);return r.data;
  }
  const r=await sb.from('electrical_symbols').insert({...payload,slug:s?.slug||'custom-'+crypto.randomUUID(),created_by:user.id}).select().single();if(r.error)throw r.error;return r.data;
 }
 function acceptSaved(saved){rows=[...rows.filter(r=>r.slug!==saved.slug),saved];catalog=api.catalog(rows);renderList()}
 async function setActive(s,active){
  if(saving)return;if(!active&&!confirm('Retirer « '+s.name+' » de la bibliothèque ? Les symboles déjà posés sur les schémas sont conservés.'))return;
  lock(true);try{acceptSaved(await write(s,{name:s.name,category:s.category,paths:s.paths,active}));message(active?'Symbole restauré.':'Symbole retiré. Il reste disponible dans « Symboles supprimés ».')}catch(e){message(e.message,true)}finally{lock(false)}
 }
 let nameInput,categoryInput,canvas,context,grid,snap,textInput,textSize,toolButtons=[],undoBtn,redoBtn,removeBtn,duplicateBtn,editTextBtn;
 function snapshot(){return{paths:copy(paths),selected}}
 function commit(previous){undo.push(previous);if(undo.length>60)undo.shift();redo=[];dirty=true;paint()}
 function history(from,to){if(!from.length)return;to.push(snapshot());const state=from.pop();paths=state.paths;selected=state.selected;dirty=true;paint()}
 function edit(s,duplicate=false){
  original=duplicate?null:s;draft=s||{name:'',category:category.value||'Mes symboles'};paths=copy(s?.paths||[]);selected=-1;undo=[];redo=[];dirty=duplicate;mode='select';gesture=preview=null;design.replaceChildren();listView.hidden=true;design.hidden=false;
  const metadata=el('div',undefined,'ew-symbol-metadata');nameInput=el('input');nameInput.value=draft.name;nameInput.maxLength=100;nameInput.required=true;categoryInput=el('input');categoryInput.value=draft.category;categoryInput.maxLength=70;categoryInput.required=true;categoryInput.placeholder='Existante ou nouvelle';
  const choices=el('datalist');choices.id='ew-symbol-categories';for(const name of [...new Set(catalog.map(s=>s.category))])choices.append(new Option(name));categoryInput.setAttribute('list',choices.id);
  for(const [caption,input]of [['Nom du symbole',nameInput],['Catégorie',categoryInput]]){const label=el('label',caption);label.append(input);metadata.append(label);input.oninput=()=>dirty=true}metadata.append(choices);design.append(metadata);
  const toolbar=el('div',undefined,'ew-drawing-tools');toolButtons=[];
  for(const [value,caption]of [['select','Déplacer'],['l','Trait'],['d','Pointillés'],['r','Rectangle'],['c','Cercle'],['e','Ellipse'],['pen','Dessin libre'],['t','Texte'],['erase','Gomme']]){const b=button(caption,()=>{mode=value;selected=-1;paint()});b.dataset.tool=value;toolButtons.push(b);toolbar.append(b)}
  const settings=el('div',undefined,'ew-drawing-settings');grid=el('input');grid.type='checkbox';grid.checked=true;snap=el('input');snap.type='checkbox';snap.checked=true;textInput=el('input');textInput.type='text';textInput.maxLength=40;textInput.placeholder='Texte à placer';textInput.setAttribute('aria-label','Texte du symbole');
  for(const [caption,input]of [['Grille',grid],['Aimantation',snap]]){const label=el('label',caption);label.prepend(input);settings.append(label)}grid.onchange=paint;settings.append(textInput);const sizeLabel=el('label','Texte (%)');textSize=el('input');textSize.type='number';textSize.min='4';textSize.max='40';textSize.value='12';sizeLabel.append(textSize);settings.append(sizeLabel);
  canvas=el('canvas',undefined,'ew-symbol-drawing');canvas.setAttribute('aria-label','Zone de dessin du symbole');canvas.setAttribute('role','img');const ratio=Math.min(3,devicePixelRatio||1);canvas.width=canvas.height=Math.round(400*ratio);context=canvas.getContext('2d');
  const actions=el('div',undefined,'ew-drawing-actions');undoBtn=button('Annuler',()=>history(undo,redo));redoBtn=button('Rétablir',()=>history(redo,undo));removeBtn=button('Supprimer le tracé',()=>{if(selected<0)return;const before=snapshot();paths.splice(selected,1);selected=-1;commit(before)});duplicateBtn=button('Dupliquer le tracé',()=>{if(selected<0)return;const before=snapshot();const box=bounds(paths[selected]),dx=Math.min(.05,1-box[2]),dy=Math.min(.05,1-box[3]);paths.push(movePath(paths[selected],dx,dy));selected=paths.length-1;commit(before)});
  editTextBtn=button('Modifier le texte',()=>{if(paths[selected]?.[0]!=='t'||!textInput.value.trim())return;const before=snapshot();paths[selected][3]=textInput.value.trim();paths[selected][4]=Math.max(.04,Math.min(.4,(Number(textSize.value)||12)/100));commit(before)});
  const saveBtn=button('Enregistrer le symbole',saveDraft,''),cancel=button('Retour à la bibliothèque',browse);actions.append(undoBtn,redoBtn,removeBtn,duplicateBtn,editTextBtn,saveBtn,cancel);design.append(toolbar,settings,canvas,el('p','Choisis un outil, puis dessine avec le doigt ou le stylet. « Déplacer » sélectionne un tracé pour le déplacer, le dupliquer ou le supprimer.','small muted'),actions);wireCanvas();paint();message('Les modifications de la bibliothèque ne changent pas les symboles déjà posés sur les PDF.');
 }
 function paint(){
  if(!canvas)return;const ratio=canvas.width/400;context.setTransform(ratio,0,0,ratio,0,0);context.clearRect(0,0,400,400);context.fillStyle='#fff';context.fillRect(0,0,400,400);
  if(grid.checked){context.strokeStyle='#e3e7ea';context.lineWidth=1;context.beginPath();for(let i=0;i<=400;i+=20){context.moveTo(i,0);context.lineTo(i,400);context.moveTo(0,i);context.lineTo(400,i)}context.stroke()}
  api.drawSymbol(context,{x:.5,y:.5,w:1,h:1,paths:preview?[...paths,preview]:paths,previewStroke:2},400,400);
  if(selected>=0&&paths[selected]){const b=bounds(paths[selected]);context.strokeStyle='#596e80';context.lineWidth=1.5;context.setLineDash([5,4]);context.strokeRect(b[0]*400-5,b[1]*400-5,(b[2]-b[0])*400+10,(b[3]-b[1])*400+10);context.setLineDash([])}
  for(const b of toolButtons)b.classList.toggle('is-active',b.dataset.tool===mode);undoBtn.disabled=!undo.length;redoBtn.disabled=!redo.length;removeBtn.disabled=duplicateBtn.disabled=selected<0;editTextBtn.disabled=paths[selected]?.[0]!=='t';
 }
 function point(event){const b=canvas.getBoundingClientRect();const snapValue=n=>snap.checked?Math.round(n*20)/20:n;return{x:clamp(snapValue((event.clientX-b.left)/b.width)),y:clamp(snapValue((event.clientY-b.top)/b.height))}}
 function hit(p){return paths.findLastIndex(path=>{const b=bounds(path),pad=.035;return p.x>=b[0]-pad&&p.x<=b[2]+pad&&p.y>=b[1]-pad&&p.y<=b[3]+pad})}
 function shape(start,end){const dx=end.x-start.x,dy=end.y-start.y;if(mode==='r')return['r',Math.min(start.x,end.x),Math.min(start.y,end.y),Math.abs(dx),Math.abs(dy)];if(mode==='c')return['c',start.x,start.y,Math.min(Math.hypot(dx,dy),start.x,1-start.x,start.y,1-start.y)];if(mode==='e')return['e',(start.x+end.x)/2,(start.y+end.y)/2,Math.abs(dx)/2,Math.abs(dy)/2];return[mode,start.x,start.y,end.x,end.y]}
 function wireCanvas(){
  canvas.onpointerdown=e=>{if(saving||gesture)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);const p=point(e),before=snapshot();
   if(mode==='select'){selected=hit(p);if(paths[selected]?.[0]==='t'){textInput.value=paths[selected][3];textSize.value=String(Math.round((paths[selected][4]||.3)*100))}gesture={id:e.pointerId,start:p,before,selected,path:selected>=0?copy(paths[selected]):null};paint();return}
   if(mode==='erase'){selected=hit(p);if(selected>=0){paths.splice(selected,1);selected=-1;commit(before)}return}
   if(mode==='t'){const text=textInput.value.trim();if(!text){message('Saisis le texte avant de toucher le dessin.',true);return}paths.push(['t',p.x,p.y,text,Math.max(.04,Math.min(.4,(Number(textSize.value)||12)/100))]);selected=paths.length-1;commit(before);return}
   gesture={id:e.pointerId,start:p,last:p,before};preview=mode==='pen'?null:shape(p,p);paint();
  };
  canvas.onpointermove=e=>{if(!gesture||gesture.id!==e.pointerId)return;const p=point(e);
   if(mode==='select'&&gesture.path){const b=bounds(gesture.path),dx=Math.max(-b[0],Math.min(1-b[2],p.x-gesture.start.x)),dy=Math.max(-b[1],Math.min(1-b[3],p.y-gesture.start.y));paths[gesture.selected]=movePath(gesture.path,dx,dy)}
   else if(mode==='pen'){if(Math.hypot(p.x-gesture.last.x,p.y-gesture.last.y)>.002&&paths.length<2000){paths.push(['l',gesture.last.x,gesture.last.y,p.x,p.y]);gesture.last=p}}
   else if(mode!=='select')preview=shape(gesture.start,p);paint();
  };
  const finishGesture=e=>{if(!gesture||gesture.id!==e.pointerId)return;const previous=gesture.before;if(e.type==='pointercancel'){paths=previous.paths;selected=previous.selected}else{if(preview&&Math.hypot(point(e).x-gesture.start.x,point(e).y-gesture.start.y)>.005){paths.push(preview);selected=paths.length-1}if(JSON.stringify(previous.paths)!==JSON.stringify(paths))commit(previous)}gesture=preview=null;paint()};canvas.onpointerup=finishGesture;canvas.onpointercancel=finishGesture;
 }
 async function saveDraft(){
  if(saving||gesture)return;const name=nameInput.value.trim(),cat=categoryInput.value.trim();if(!name||!cat){message('Renseigne le nom et la catégorie.',true);return}if(!paths.length||paths.length>2000){message('Dessine au moins un tracé (2 000 maximum).',true);return}
  lock(true);try{acceptSaved(await write(original,{name,category:cat,paths:copy(paths),active:true}));dirty=false;draft=null;design.hidden=true;listView.hidden=false;message('Symbole enregistré et disponible dans la bibliothèque partagée.')}catch(e){message(e.message,true)}finally{lock(false)}
 }
 let resolveClosed;const closed=new Promise(resolve=>resolveClosed=resolve);
 function finish(){return leaveDraft(()=>{backdrop.remove();resolveClosed(rows)})}
 try{await load()}catch(e){backdrop.remove();throw e}return closed;
}
window.EW_SYMBOLS={open};
})();
