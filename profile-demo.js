(() => {
  'use strict';
  const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const roles = ['admin', 'cableur', 'terrain', 'referent'];
  const names = ['Admin de démonstration', 'Atelier de démonstration', 'Chantier de démonstration', 'Référent de démonstration'];
  const affairId = id(10);
  const profiles = roles.map((role, i) => ({
    id: id(i + 1), full_name: names[i], role, active: true,
    allowed_affair_ids: role === 'terrain' ? [affairId] : null,
  }));
  const clients = [{id:id(20),name:'Client démo'}, {id:id(21),name:'Client atelier démo'}];
  const affairs = [
    {id:affairId,name:'Ligne de production',client_id:id(20),referent_id:id(4),year:2026},
    {id:id(11),name:'Coffrets atelier',client_id:id(21),referent_id:id(4),year:2026},
  ];
  const cabinets = [
    {id:id(30),affair_id:affairId,name:'TGBT 01',public_token:id(60)},
    {id:id(31),affair_id:id(11),name:'Coffret pompes',public_token:id(61)},
  ];
  const documents = [
    {id:id(40),cabinet_id:id(30),filename:'Schéma puissance.pdf',status:'published',revision:'B',storage_path:'fixture.pdf'},
    {id:id(41),cabinet_id:id(31),filename:'Schéma commande.pdf',status:'draft',revision:'A',storage_path:'fixture.pdf'},
  ];
  const now = new Date().toISOString();
  const request = {id:id(50),document_id:id(40),author_id:id(3),referent_id:id(4),status:'unseen',pages:[{page:1}],submitted_at:now,created_at:now};
  const tables = {
    profiles, clients, affairs, cabinets, documents, end_clients: [],
    correction_requests:[request], annotations:[], reports:[], affair_messages:[],
    notifications:[{id:id(51),recipient_id:id(4),title:'Correction de schéma',body:'TGBT 01',kind:'correction_schema',url:'?correction='+id(50),is_read:false,created_at:now}],
  };
  let actor = profiles[0];
  const journal = () => ({message:'Action indisponible dans cet aperçu.'});
  const affairFor = (table,row) => {
    if (table==='affairs') return row.id;
    if (table==='cabinets' || table==='affair_messages') return row.affair_id;
    const doc = table==='documents' ? row : documents.find(d=>d.id===row.document_id);
    return cabinets.find(c=>c.id===doc?.cabinet_id)?.affair_id;
  };
  function visible(table,row) {
    if (table==='notifications') return row.recipient_id===actor.id;
    if (table==='correction_requests' && actor.role!=='admin' && ![row.author_id,row.referent_id].includes(actor.id)) return false;
    if (table==='documents' && row.status==='draft' && !['admin','cableur'].includes(actor.role)) return false;
    if (actor.role!=='terrain') return true;
    if (table==='clients') return row.id===id(20);
    if (table==='profiles') return [actor.id,id(4)].includes(row.id);
    return affairFor(table,row)===affairId;
  }
  function from(table) {
    let filters = [], one = false, change;
    const result = () => {
      const rowset = tables[table] || [];
      let rows = rowset.filter(row=>visible(table,row) && filters.every(f=>f(row)));
      if (change) {
        const {verb,value} = change;
        const allowed = table==='annotations' || table==='affair_messages' ||
          (table==='notifications' && verb!=='insert') ||
          (actor.role==='cableur' && ['clients','affairs','end_clients','cabinets','documents'].includes(table));
        if(!allowed || !tables[table]) return {error:journal()};
        if(verb==='insert') {
          const candidates = (Array.isArray(value)?value:[value]).map(item=>({id:crypto.randomUUID(),created_at:now,...item}));
          if(!candidates.every(row=>visible(table,row))) return {error:journal()};
          rowset.push(...candidates); rows = candidates;
        } else if(verb==='update') rows.forEach(row=>Object.assign(row,value));
        else rows.forEach(row=>rowset.splice(rowset.indexOf(row),1));
      }
      return {data:structuredClone(one?(rows[0]??null):rows),error:null};
    };
    const q = {
      select:()=>q, order:()=>q, range:()=>q, limit:()=>q, abortSignal:()=>q,
      eq:(key,v)=>{filters.push(r=>r[key]===v);return q},
      is:(key,v)=>{filters.push(r=>(r[key]??null)===v);return q},
      in:(key,v)=>{filters.push(r=>v.includes(r[key]));return q},
      or:()=>q,
      single:()=>{one=true;return q}, maybeSingle:()=>{one=true;return q},
      insert:value=>{change={verb:'insert',value};return q},
      update:value=>{change={verb:'update',value};return q},
      delete:()=>{change={verb:'delete'};return q},
      then:(resolve,reject)=>Promise.resolve().then(result).then(resolve,reject),
    };
    return q;
  }
  const pdfBytes=Uint8Array.from(atob('JVBERi0xLjMKJZOMi54gUmVwb3J0TGFiIEdlbmVyYXRlZCBQREYgZG9jdW1lbnQgKG9wZW5zb3VyY2UpCjEgMCBvYmoKPDwKL0YxIDIgMCBSCj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9CYXNlRm9udCAvSGVsdmV0aWNhIC9FbmNvZGluZyAvV2luQW5zaUVuY29kaW5nIC9OYW1lIC9GMSAvU3VidHlwZSAvVHlwZTEgL1R5cGUgL0ZvbnQKPj4KZW5kb2JqCjMgMCBvYmoKPDwKL0JvcmRlciBbIDAgMCAwIF0gL0NvbnRlbnRzICgpIC9EZXN0IFsgNSAwIFIgL0ZpdCBdIC9SZWN0IFsgNjUgNDEwIDE3MCA0NDAgXSAvU3VidHlwZSAvTGluayAvVHlwZSAvQW5ub3QKPj4KZW5kb2JqCjQgMCBvYmoKPDwKL0Fubm90cyBbIDMgMCBSIF0gL0NvbnRlbnRzIDEwIDAgUiAvTWVkaWFCb3ggWyAwIDAgNTAwIDUwMCBdIC9QYXJlbnQgOSAwIFIgL1Jlc291cmNlcyA8PAovRm9udCAxIDAgUiAvUHJvY1NldCBbIC9QREYgL1RleHQgL0ltYWdlQiAvSW1hZ2VDIC9JbWFnZUkgXQo+PiAvUm90YXRlIDAgCiAgL1RyYW5zIDw8Cgo+PiAvVHlwZSAvUGFnZQo+PgplbmRvYmoKNSAwIG9iago8PAovQ29udGVudHMgMTEgMCBSIC9NZWRpYUJveCBbIDAgMCA1MDAgNTAwIF0gL1BhcmVudCA5IDAgUiAvUmVzb3VyY2VzIDw8Ci9Gb250IDEgMCBSIC9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+IC9Sb3RhdGUgMCAvVHJhbnMgPDwKCj4+IAogIC9UeXBlIC9QYWdlCj4+CmVuZG9iago2IDAgb2JqCjw8Ci9Db250ZW50cyAxMiAwIFIgL01lZGlhQm94IFsgMCAwIDUwMCA1MDAgXSAvUGFyZW50IDkgMCBSIC9SZXNvdXJjZXMgPDwKL0ZvbnQgMSAwIFIgL1Byb2NTZXQgWyAvUERGIC9UZXh0IC9JbWFnZUIgL0ltYWdlQyAvSW1hZ2VJIF0KPj4gL1JvdGF0ZSAwIC9UcmFucyA8PAoKPj4gCiAgL1R5cGUgL1BhZ2UKPj4KZW5kb2JqCjcgMCBvYmoKPDwKL1BhZ2VNb2RlIC9Vc2VOb25lIC9QYWdlcyA5IDAgUiAvVHlwZSAvQ2F0YWxvZwo+PgplbmRvYmoKOCAwIG9iago8PAovQXV0aG9yIChhbm9ueW1vdXMpIC9DcmVhdGlvbkRhdGUgKEQ6MjAyNjEyMDUxMTQ3NDcrMDEnMDAnKSAvQ3JlYXRvciAoYW5vbnltb3VzKSAvS2V5d29yZHMgKCkgL01vZERhdGUgKEQ6MjAyNjEyMDUxMTQ3NDcrMDEnMDAnKSAvUHJvZHVjZXIgKFJlcG9ydExhYiBQREYgTGlicmFyeSAtIFwob3BlbnNvdXJjZVwpKSAKICAvU3ViamVjdCAodW5zcGVjaWZpZWQpIC9UaXRsZSAodW50aXRsZWQpIC9UcmFwcGVkIC9GYWxzZQo+PgplbmRvYmoKOSAwIG9iago8PAovQ291bnQgMyAvS2lkcyBbIDQgMCBSIDUgMCBSIDYgMCBSIF0gL1R5cGUgL1BhZ2VzCj4+CmVuZG9iagoxMCAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCAxNDkKPj4Kc3RyZWFtCkdhcldxXyRZY2omO0IpVjpbcCkyWVwoJilnJz4wJzNWM0FyS2dgUDdtZ2ZrciYwVi1nRVZNTWdMbkR1R05jNl81Tk02ST5kITFCIU5OM2ZObF4oJ1E6NGVKbFJRTl8oKnBeKiU/YENRKlEwOitkXSpKZVRWdFwsa1FyOURcTyk1czlEblNvc2VhRnAqI0ppTVE3MH4+ZW5kc3RyZWFtCmVuZG9iagoxMSAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCAxMDkKPj4Kc3RyZWFtCkdhcFFoMEU9RiwwVVxIM1RccE5ZVF5RS2s/dGM+SVAsO1cjVTFeMjNpaFBFTV8/Q1c0S0lTaTYwTWpHWjpeRzBDY3VAMVNhaXJAOSNnI3NNZDZeb0dCRTIhPDxiNVpsVWRUYkEhK00zMGh1fj5lbmRzdHJlYW0KZW5kb2JqCjEyIDAgb2JqCjw8Ci9GaWx0ZXIgWyAvQVNDSUk4NURlY29kZSAvRmxhdGVEZWNvZGUgXSAvTGVuZ3RoIDEwOQo+PgpzdHJlYW0KR2FwUWgwRT1GLDBVXEgzVFxwTllUXlFLaz90Yz5JUCw7VyNVMV4yM2loUEVNXz9DVzRLSVNpNjBNakdaOl5HMENjdUAxU2FpckA5I2cjc01kNl5vR0JFMiE8PGI1WnRVZFRiQSErTV0+aTt+PmVuZHN0cmVhbQplbmRvYmoKeHJlZgowIDEzCjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDA2MSAwMDAwMCBuIAowMDAwMDAwMDkyIDAwMDAwIG4gCjAwMDAwMDAxOTkgMDAwMDAgbiAKMDAwMDAwMDMyNSAwMDAwMCBuIAowMDAwMDAwNTM3IDAwMDAwIG4gCjAwMDAwMDA3MzEgMDAwMDAgbiAKMDAwMDAwMDkyNSAwMDAwMCBuIAowMDAwMDAwOTkzIDAwMDAwIG4gCjAwMDAwMDEyNTQgMDAwMDAgbiAKMDAwMDAwMTMyNSAwMDAwMCBuIAowMDAwMDAxNTY1IDAwMDAwIG4gCjAwMDAwMDE3NjUgMDAwMDAgbiAKdHJhaWxlcgo8PAovSUQgCls8YTE2NzgxOTQ1NzExYjFjNGQ3ZGEzNTA4YTJmMjRlODU+PGExNjc4MTk0NTcxMWIxYzRkN2RhMzUwOGEyZjI0ZTg1Pl0KJSBSZXBvcnRMYWIgZ2VuZXJhdGVkIFBERiBkb2N1bWVudCAtLSBkaWdlc3QgKG9wZW5zb3VyY2UpCgovSW5mbyA4IDAgUgovUm9vdCA3IDAgUgovU2l6ZSAxMwo+PgpzdGFydHhyZWYKMTk2NQolJUVPRgo='), char=>char.charCodeAt(0));
  const file=URL.createObjectURL(new Blob([pdfBytes],{type:'application/pdf'}));
  window.EW_CONFIG = {supabaseUrl:'demo-locale',supabaseAnonKey:'demo-locale'};
  window.EW_PROFILE_DEMO = {
    select(role) {
      const next = profiles.find(p=>p.role===role);
      if (!next) return false;
      actor = next;
      return true;
    },
  };
  window.supabase = {createClient:()=>({
    from,
    auth:{
      getSession:async()=>({data:{session:{user:{id:actor.id}}}}),
      getUser:async()=>({data:{user:{id:actor.id}}}),
      signOut:async()=>({error:null}),
    },
    functions:{invoke:async()=>({error:journal()})},
    storage:{from:()=>({
      getPublicUrl:()=>({data:{publicUrl:file}}),
      createSignedUrl:async()=>({data:{signedUrl:file}}),
      upload:async()=>({error:journal()}),
    })},
    rpc:(fn,args={})=>{
      let result = {error:journal()};
      if(fn==='offline_snapshot') {
        const current=documents.find(d=>d.id===args.p_document && visible('documents',d));
        if(current) result={data:{document:current,current,rows:tables.annotations.filter(row=>row.document_id===current.id)}};
      }
      if(fn==='sync_offline_annotation') {
        const doc=documents.find(d=>d.id===args.p_document && visible('documents',d));
        if(doc&&actor.active) {
          tables.annotations=tables.annotations.filter(row=>row.document_id!==doc.id||row.author_id!==actor.id||row.page!==args.p_page||row.visibility!==args.p_visibility);
          if(args.p_content)tables.annotations.push({id:args.p_operation,document_id:doc.id,author_id:actor.id,page:args.p_page,visibility:args.p_visibility,content:args.p_content,status:'open',updated_at:new Date().toISOString()});
          result={data:{status:'synced',rows:tables.annotations.filter(row=>row.document_id===doc.id)}};
        }
      }
      if(fn==='set_correction_status' && actor.role==='referent' && args.p_id===request.id) {
        request.status=args.p_status;
        request.review_comment=args.p_comment;
        result={data:null,error:null};
      }
      const pending=Promise.resolve(result);pending.abortSignal=()=>pending;return pending;
    },
  })};
})();
