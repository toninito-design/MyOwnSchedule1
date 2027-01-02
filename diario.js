// Each device keeps the last agreed version. Merge individual fields, not whole days.
(() => {
 const panel=el('diarySync'), label=el('diaryStatus'), enable=el('diaryEnable'), retry=el('diaryRetry');
 const account=el('diaryAccount'), review=el('diaryReview');
 const pref='bitacora.pausa.v1.', kai='kaizen.v1.', key='bitacora.diary.sync.v1';
 const client=window.diaryClient;
 el('settings').append(panel);
 new MutationObserver(()=>{el('diaryBadge').textContent=label.textContent}).observe(label,{childList:true});
 const readMeta=()=>JSON.parse(localStorage.getItem(key)||'{}');
 const saveMeta=m=>localStorage.setItem(key,JSON.stringify(m));
 const same=(a,b)=>a===b;
 const fields=['Ánimo','Agradecimiento 1','Agradecimiento 2','Agradecimiento 3','Kaizen'];
 const faces=['😢','🙁','😐','🙂','😄'];
 let user, timer, busy=false, again=false, paused=false;
 function local(){
   const data={};
   for(const k of Object.keys(localStorage)){
     if(!k.startsWith(pref)&&!k.startsWith(kai))continue;
     const day=k.slice(k.startsWith(pref)?pref.length:kai.length);
     if(!/^\d{4}-\d{2}-\d{2}$/.test(day))continue;
     const entry=JSON.parse(localStorage.getItem(k));
     if(k.startsWith(kai))data[day+'4']=JSON.stringify({step:entry.step,text:entry.text});
     else {
       if(entry.animo!=null)data[day+'0']=entry.animo;
       entry.gracias.forEach((v,i)=>{if(v)data[day+(i+1)]=v});
     }
   }
   return data;
 }
 function put(k,v){
   const day=k.slice(0,10),i=+k[10];
   if(i===4){
     if(v===undefined)localStorage.removeItem(kai+day);
     else localStorage.setItem(kai+day,v);
     return;
   }
   const record=JSON.parse(localStorage.getItem(pref+day))||{animo:null,gracias:['','','']};
   if(i===0)record.animo=v??null;
   else record.gracias[i-1]=v||'';
   if(record.animo==null&&!record.gracias.some(Boolean))localStorage.removeItem(pref+day);
   else localStorage.setItem(pref+day,JSON.stringify(record));
 }
 function refresh(){
   window.refreshDiary?.();
   window.mvDay?.(el('pausaFecha').value);
   window.drawHabits?.();
 }
 function controls(){
   const m=readMeta(),other=m.owner&&m.owner!==user?.id;
   account.textContent=user?.email||'Sin sesión';
   enable.disabled=!user||!!other||busy;
   enable.textContent=m.enabled&&!other?'Pausar en este dispositivo':'Activar sincronización del diario';
   retry.hidden=!user||other||!m.enabled;
   if(!user)label.textContent='Modo local. Conecta tu cuenta para sincronizar el diario.';
   else if(other)label.textContent='Este diario pertenece a otra cuenta. Usa su perfil de navegador.';
   else if(!m.enabled)label.textContent='Diario local en este navegador.';
 }
 function conflict(k,left,right,revision){
   paused=true;
   const i=+k[10];
   const describe=v=>v===undefined?'Sin entrada':i===0?faces[v]:i===4?Object.values(JSON.parse(v)).join(' · '):v;
   label.textContent='Revisa dos versiones antes de continuar.';
   review.replaceChildren(node('strong','',k.slice(0,10).split('-').reverse().join('/')+' · '+fields[i]));
   for(const [name,value] of [['Este dispositivo',left],['Nube',right]]){
     const choice=node('button','btn light','Conservar esta versión');
     choice.type='button';
     choice.onclick=()=>{
       if(!confirm('¿Conservar la versión «'+name+'» solo para este campo?'))return;
       run({k,value,left,right,revision});
     };
     review.append(node('p','',name+' · '+describe(value)),choice);
   }
 }
 async function run(choice){
   if(busy){again=true;return}
   const id=user?.id;
   if(!window.authorized||!client||!id)return;
   const m=readMeta();
   if(!m.enabled||m.owner!==id)return;
   busy=true;controls();retry.disabled=true;
   label.textContent='Comprobando el diario…';
   try{
     const table=()=>client.from('bitacora_diary');
     const {data:row,error}=await table().select('revision,entries').eq('user_id',id).maybeSingle();
     if(error)throw error;
     if(!window.authorized||id!==user?.id||!readMeta().enabled)return;
     const base=m.base||{}, left=local(), right=row?.entries||{}, merged={};
     if(m.rev&&(!row||row.revision<m.rev))throw Error('Revisión anterior a la esperada');
     for(const k of new Set([...Object.keys(base),...Object.keys(left),...Object.keys(right)])){
       if(!/^\d{4}-\d{2}-\d{2}[0-4]$/.test(k))throw Error('Formato desconocido');
       const a=left[k],b=right[k];
       let v;
       if(same(a,b)||same(b,base[k]))v=a;
       else if(same(a,base[k]))v=b;
       else if(choice?.k===k&&choice.revision===row.revision&&a===choice.left&&b===choice.right){
         // Remember the explicit field decision while reviewing any other conflicts.
         put(k,choice.value);m.base={...base,[k]:b};saveMeta(m);refresh();
         again=true;return;
       }else return conflict(k,a,b,row.revision);
       if(v!==undefined)merged[k]=v;
     }
     review.replaceChildren();paused=false;
     let revision=row?.revision||0;
     const keys=new Set([...Object.keys(left),...Object.keys(right)]);
     if([...keys].some(k=>merged[k]!==right[k])){
       const changes={entries:merged,revision:revision+1};
       const query=row?table().update(changes).eq('user_id',id).eq('revision',revision):
         table().insert({...changes,user_id:id});
       const result=await query.select('revision').maybeSingle();
       if(result.error&&result.error.code!=='23505')throw result.error;
       if(!result.data){again=true;return}
       revision=result.data.revision;
     }
     if(!window.authorized||id!==user?.id||!readMeta().enabled)return;
     if(JSON.stringify(local())!==JSON.stringify(left)){again=true;return}
     if((readMeta().rev||0)!==(m.rev||0)){again=true;return}
     const changed=[...keys].filter(k=>merged[k]!==left[k]);
     for(const k of changed)put(k,merged[k]);
     saveMeta({enabled:true,owner:id,base:merged,rev:revision});
     if(changed.length)refresh();
     window.recordSync?.('diario');
     label.textContent='Diario sincronizado · Revisión '+revision+' · '+new Date().toLocaleTimeString('es');
   }catch(e){
     label.textContent='Diario sin sincronizar. Conserva tus datos locales y vuelve a intentarlo. '+e.message;
   }finally{
     busy=false;controls();retry.disabled=false;
     if(again){again=false;queue()}
   }
 }
 function queue(){
   clearTimeout(timer);
   timer=setTimeout(()=>run(),600);
 }
 enable.onclick=()=>{
   const m=readMeta();
   if(!user||m.owner&&m.owner!==user.id)return;
   if(!m.enabled&&!confirm('¿Sincronizar ánimo, agradecimientos y valoraciones Kaizen de este navegador con '+user.email+'? Se incluirá el historial. Actívalo solo si estas entradas son tuyas.'))return;
   saveMeta({...m,owner:user.id,enabled:!m.enabled});
   paused=false;review.replaceChildren();controls();run();
 };
 retry.onclick=()=>run();
 window.addEventListener('diaryEdit',()=>{
   const m=readMeta();
   if(m.enabled&&user?.id===m.owner){label.textContent='Cambios del diario pendientes';queue()}
 });
 function session(u){
   user=u;paused=false;review.replaceChildren();controls();queue();
 }
 controls();
 if(!client)return;
 window.diarySession=session;
 const check=()=>{if(!paused&&!document.hidden)run()};
 window.addEventListener('online',check);
 document.addEventListener('visibilitychange',check);
 window.addEventListener('focus',check);
 setInterval(check,15000);
})();
