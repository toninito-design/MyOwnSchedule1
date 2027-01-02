(() => {
 const root=el('habits'), today=()=>dateLocal(new Date()), date=d=>new Date(d+'T12:00:00');
 const shift=(d,n)=>{const a=date(d);a.setDate(a.getDate()+n);return dateLocal(a)};
 const weekday=d=>(date(d).getDay()+6)%7, monday=d=>shift(d,-weekday(d));
 const days=(d,n)=>Array.from({length:n},(_,i)=>shift(d,i));
 const list=()=>state.habits||[], active=()=>list().filter(h=>!h.archived);
 const icon=id=>'<svg class="eqIcon" aria-hidden="true"><use href="#i-'+id+'"/></svg>';
 const tags=['flower-2','book-open','footprints','droplet','heart','dumbbell','smile','moon','apple','sun','music','leaf','bike','coffee','target','users','activity','pencil'];
 const colors=['#aa39b5','#215eb3','#34862c','#009eaa','#df3179','#df5b13','#7053bd'];
 const types={check:'Cumplimiento',count:'Contador',time:'Temporizador en minutos',number:'Objetivo numérico',week:'Días por semana',avoid:'Evitar un hábito',thanks:'Tres agradecimientos',mood:'Estado emocional'};
 const library=[
 ['Meditar','time',10,'min'],['Leer','time',20,'min'],['Caminar','number',8000,'pasos'],['Beber agua','count',8,'vasos'],['Agradecer','thanks'],['Ejercicio','time',30],['Registrar mi ánimo','mood'],['Dormir ocho horas'],['Tomar fruta'],['Salir al sol'],['Escuchar música'],['Cuidar las plantas'],['Ir en bici','week',3],['Descansar sin pantalla'],['Elegir tres prioridades'],['Llamar a un familiar'],['Hacer estiramientos'],['Escribir'],['Respirar con calma'],['Estudiar idiomas'],['Pasear en familia'],['Evitar refrescos','avoid'],['Escuchar con atención'],['Entrenar','week',3],['Practicar el silencio'],['Desconectar del móvil'],['Cocinar en casa'],['Revisar el día'],['Tocar un instrumento'],['Pasear por la naturaleza']
 ].map(([name,type='check',goal=1,unit=''],i)=>({name,type,goal,unit,icon:i%tags.length,color:colors[i%colors.length]}));
 const tabs=['Hoy','Calendario','Estadísticas','Bienestar','Mis hábitos'],week=['L','M','X','J','V','S','D'];
 let tab=0, day=today(), selected, period=30, last=day;
 const add=(parent,tag,text,cls)=>{const e=node(tag,cls,text);parent.append(e);return e};
 function btn(p,text,fn,cls=''){const b=add(p,'button',text,cls);b.type='button';b.onclick=fn;return b}
 function pick(p,label,options,val,fn){
   const s=add(p,'select');s.setAttribute('aria-label',label);
   options.forEach(([k,t])=>s.add(new Option(t,k)));s.value=val;s.onchange=()=>fn?.(s.value);return s;
 }
 const dialog=add(document.body,'dialog',undefined,'hb'), form=add(dialog,'form');
 function open(title){
   form.replaceChildren();form.onsubmit=e=>e.preventDefault();
   const top=add(form,'div',undefined,'hbRow');add(top,'h2',title);btn(top,'Cerrar',()=>dialog.close());
   dialog.showModal();
 }
 function input(label,value='',type='text'){
   const l=add(form,'label',label),f=add(l,'input');f.type=type;f.value=value;return f;
 }
 function save(){persist();draw()}
 function commit(label,fn){
   const b=add(form,'button',label,'hot');b.type='submit';const original=state;
   form.onsubmit=e=>{e.preventDefault();if(original!==state){dialog.close();alert('La agenda cambió. Abre de nuevo el formulario.');return}
     if(fn()===false)return;dialog.close();save()};
 }
 const linked=h=>['thanks','mood'].includes(h.type);
 const diary=d=>JSON.parse(localStorage.getItem('bitacora.pausa.v1.'+d)||'null');
 function value(h,d){
   if(h.type==='thanks')return diary(d)?.gracias.filter(t=>t.trim()).length||0;
   if(h.type==='mood')return Number(diary(d)?.animo!=null);
   return h.log[d]||0;
 }
 const scheduled=(h,d)=>d>=h.start&&h.days.includes(weekday(d))&&(!h.archived||d<h.archived);
 const due=(h,d)=>scheduled(h,d)&&!h.rest[d]&&!h.breaks.some(([a,b])=>a<=d&&d<=b);
 const done=(h,d)=>value(h,d)>=(h.type==='week'?1:h.goal);
 const ratio=(n,total)=>total?Math.round(100*n/total)+' %':'—';
 function records(h,start,end){
   const rows=[];
   let d=start<h.start?h.start:start;
   const weekly=h.type==='week';
   while(d<=end){
     if(weekly){
       const first=monday(d), dates=days(first,7).filter(x=>due(h,x));
       const n=dates.filter(x=>x<=end&&done(h,x)).length;
       if(dates.length)rows.push({d:first,ok:n>=Math.min(h.goal,dates.length),open:shift(first,6)>=today()});
       d=shift(first,7);
     }else{
       if(due(h,d))rows.push({d,ok:done(h,d),open:d===today()});
       d=shift(d,1);
     }
   }
   return rows;
 }
 function streak(h){
   let n=0,best=0;
   for(const r of records(h,h.start,today())){
     if(r.ok)n++;else if(!r.open)n=0;
     best=Math.max(best,n);
   }
   return {n,best,unit:h.type==='week'?'sem.':'días'};
 }
 function edit(seed={},existing=false){
   const h={name:'',icon:0,color:colors[0],type:'check',goal:1,start:today(),days:[0,1,2,3,4,5,6],log:{},rest:{},breaks:[],id:uid(),...seed};
   open(existing?'Editar hábito':'Nuevo hábito');
   const name=input('Nombre',h.name);name.required=true;name.maxLength=80;
   const desc=input('Descripción',h.desc),cat=input('Categoría',h.cat||'Personal');
   const icons=add(form,'div',undefined,'hbIcons');
   tags.forEach((t,i)=>{const b=btn(icons,'',()=>{h.icon=i;icons.querySelectorAll('button').forEach((x,j)=>x.classList.toggle('on',i===j))});b.innerHTML=icon(t);b.title=library[i].name;b.classList.toggle('on',i===h.icon)});
   const color=input('Color',h.color,'color');
   const type=pick(add(form,'label','Tipo'), 'Tipo',Object.entries(types),h.type,configure);
   const goal=input('Objetivo',h.goal,'number'),unit=input('Unidad',h.unit);
   goal.min=1;goal.required=true;
   function configure(){
     goal.disabled=!['number','count','time','week'].includes(type.value);
     goal.parentElement.hidden=goal.disabled;goal.max=type.value==='week'?7:10000000;
     unit.parentElement.hidden=!['number','count'].includes(type.value);
   }
   configure();
   const start=input('Fecha de inicio',h.start,'date');start.min='1900-01-01';start.required=true;
   add(form,'p','Días de la semana');
   const row=add(form,'div',undefined,'hbRow');
   const checks=week.map((t,i)=>{const l=add(row,'label',t),f=add(l,'input');f.type='checkbox';f.checked=h.days.includes(i);return f});
   const reminder=input('Recordatorio con el cuaderno abierto',h.reminder,'time');
   const areas=[['','Sin vincular']];
   for(const m of state.mandalas||[])m.areas.forEach((a,i)=>areas.push([m.id+'|'+i,m.name+' · '+(a.title||'Área '+(i+1))]));
   const area=pick(add(form,'label','Dimensión del mandala'),'Dimensión',areas,h.area||'');
   add(form,'p','Los cambios de objetivo y horario se aplican al historial. Los hábitos del diario se calculan con los datos disponibles en este navegador.');
   commit('Guardar hábito',()=>{
     const ds=checks.flatMap((f,i)=>f.checked?[i]:[]);
     if(!name.value.trim()||!ds.length||type.value==='week'&&+goal.value>ds.length){alert('Revisa el nombre y los días elegidos para la meta.');return false}
     Object.assign(h,{name:name.value.trim(),cat:cat.value,desc:desc.value,color:color.value,type:type.value,goal:type.value==='thanks'?3:goal.disabled?1:+goal.value,unit:type.value==='time'?'min':type.value==='week'?'días':unit.parentElement.hidden?'':unit.value,start:start.value,days:ds,reminder:reminder.value,area:area.value});
     if(existing)Object.assign(seed,h);else (state.habits??=[]).push(h);
     selected=h.id;tab=0;day=today();
   });
 }
 window.newHabit=edit;
 function libraryView(){
   open('Biblioteca de hábitos');
   btn(form,'＋ Crear desde cero',()=>{dialog.close();edit()},'hot');
   for(const h of library){
     const b=btn(form,'',()=>{dialog.close();edit(h)},'hbTemplate');b.innerHTML=icon(tags[h.icon]);b.append(h.name);
   }
 }
 function update(h,d,n){
   if(n>0)h.log[d]=n;else delete h.log[d];
   save();
 }
 function register(h,d){
   if(linked(h)){
     showView('journal');el('pausaFecha').value=d;el('pausaFecha').onchange();return;
   }
   if(['check','avoid','week'].includes(h.type))return update(h,d,done(h,d)?0:1);
   open(h.name);
   const f=input('Cantidad total · '+(h.unit||'unidades'),value(h,d),'number');
   f.min=0;f.step='any';f.required=true;
   commit('Guardar registro',()=>{delete h.timer;h.log[d]=+f.value});
 }
 function timer(h){
   if(h.timer){
     const {d,at}=h.timer;delete h.timer;
     update(h,d,Math.round((value(h,d)+(Date.now()-at)/60000)*100)/100);
   }else{h.timer={at:Date.now(),d:today()};save()}
 }
 function pause(h){
   open('Descanso · '+h.name);
   const a=input('Desde',day,'date'),b=input('Hasta',day,'date');a.required=b.required=true;
   for(const range of h.breaks)btn(form,range.join(' → ')+' · Quitar',()=>{h.breaks=h.breaks.filter(x=>x!==range);dialog.close();save()});
   commit('Añadir descanso',()=>{if(a.value>b.value)return false;h.breaks.push([a.value,b.value])});
 }
 function calendar(){
   const h=list().find(x=>x.id===selected)||list()[0];if(!h)return;
   const box=add(root,'div',undefined,'card'),row=add(box,'div',undefined,'hbRow');
   pick(row,'Hábito',list().map(x=>[x.id,x.name]),h.id,id=>{selected=id;draw()});
   const month=add(row,'input');month.type='month';month.min='1900-01';month.max='9998-12';month.value=day.slice(0,7);month.onchange=()=>{if(month.value&&month.validity.valid){day=month.value+'-01';draw()}};
   btn(row,'Vacaciones y pausas',()=>pause(h));
   add(box,'p','Toca un día para corregirlo o descansar. Los descansos conservan la racha.');
   const grid=add(box,'div',undefined,'hbCalendar');
   week.forEach(t=>add(grid,'b',t));
   const first=day.slice(0,7)+'-01';
   for(const d of days(first,31).filter(x=>x.slice(0,7)===first.slice(0,7))){
     const off=!due(h,d),future=d>today();
     const b=btn(grid,Number(d.slice(-2))+(off?' ·':future?'':done(h,d)?' ✓':value(h,d)?' ◐':''),()=>{
       open(h.name+' · '+d);
       if(!off&&!future)btn(form,'Registrar o corregir',()=>{dialog.close();register(h,d)},'hot');
       btn(form,h.rest[d]?'Reactivar día':'Día de descanso',()=>{h.rest[d]=!h.rest[d];dialog.close();save()});
     },off?'off':future?'':done(h,d)?'ok':value(h,d)?'part':d===today()?'':'miss');
     if(d===first)b.style.gridColumnStart=weekday(d)+1;
     b.disabled=!scheduled(h,d)||h.breaks.some(([a,z])=>a<=d&&d<=z);
   }
   add(box,'p','✓ Completado · ◐ Parcial · Coral sin completar · Gris descanso');
   const year=day.slice(0,4);
   const monthly=Array.from({length:12},(_,i)=>{
     const from=year+'-'+String(i+1).padStart(2,'0')+'-01';
     const until=shift(i===11?String(+year+1)+'-01-01':year+'-'+String(i+2).padStart(2,'0')+'-01',-1);
     return records(h,from,until<today()?until:today()).filter(r=>r.d>=from);
   });
   const annual=add(box,'div',undefined,'hbYear');
   monthly.forEach((r,i)=>{
     const n=summary(r);
     btn(annual,MONTHS[i].slice(0,3)+' · '+(n==null?'—':n+' %'),()=>{day=year+'-'+String(i+1).padStart(2,'0')+'-01';draw()});
   });
   add(box,'small','Cumplimiento mensual · '+year+' · Las semanas cuentan en el mes del lunes.');
   const st=streak(h);
   add(box,'h3','Mejor racha · '+st.best+' '+st.unit);
   const attained=[1,7,15,30,90,180,365].filter(n=>n<=st.best);
   add(box,'p',attained.length?'🏅 Hitos alcanzados · '+attained.join(' · ')+' '+st.unit:'Tu primer registro abre el camino.');
   if(h.type==='time')add(box,'p','Tiempo acumulado · '+Math.round(Object.values(h.log).reduce((a,b)=>a+b,0))+' min');
 }
 function summary(rows){
   const valid=rows.filter(r=>r.ok||!r.open);
   return valid.length?Math.round(valid.filter(r=>r.ok).length*100/valid.length):null;
 }
 function analytics(){
   const end=today(),start=shift(end,1-period),all=active();
   pick(root,'Periodo',[7,30,90,365].map(n=>[n,'Últimos '+n+' días']),period,n=>{period=+n;draw()});
   if(tab===3){
     const box=add(root,'section',undefined,'card');
     add(box,'h2','Hábitos y ánimo');
     add(box,'p','Porcentaje de días con ánimo bueno o muy bueno. Se necesitan al menos tres registros en cada grupo. Una coincidencia no demuestra una causa.');
     for(const h of all.filter(x=>!linked(x))){
       const groups=[[],[]];
       for(const d of days(start,period)){
         const mood=diary(d)?.animo;
         if(mood!=null&&due(h,d)&&(d!==end||done(h,d)))groups[+done(h,d)].push(mood>=3);
       }
       add(box,'h3',h.name);
       add(box,'p',groups.every(g=>g.length>=3)?groups.map((g,i)=>(i?'Completado':'Sin completar')+' · '+ratio(g.filter(Boolean).length,g.length)+' ('+g.length+' días)').reverse().join(' / '):'Aún faltan registros comparables.');
     }
     btn(box,'Abrir diario emocional',()=>showView('journal'));return;
   }
   const rows=all.map(h=>records(h,start,end)),rates=rows.map(summary);
   const fmt=n=>n===null?'—':n+' %';
   const metrics=add(root,'div',undefined,'hbMetrics');
   const best=Math.max(0,...all.filter(h=>h.type!=='week').map(h=>streak(h).best));
   for(const [name,n] of [['Constancia',fmt(summary(rows.flat()))],['Mejor racha diaria histórica',best+' días'],['Hábitos activos',all.length]]){
     const card=add(metrics,'div',name,'card');add(card,'h2',n);
   }
   const pair=add(root,'div',undefined,'hbPair'),trend=add(pair,'section',undefined,'card'),compare=add(pair,'section',undefined,'card');
   add(trend,'h2','Evolución semanal');
   const values=[];
   for(let d=monday(start);d<=end;d=shift(d,7)){
     const next=shift(d,7);values.push([d,summary(rows.flat().filter(r=>r.d>=d&&r.d<next))]);
   }
   const points=values.map(([d,v],i)=>[15+i*330/Math.max(1,values.length-1),150-v*1.3,v,d]);
   const svg=add(trend,'div');
   svg.innerHTML='<svg viewBox="0 0 360 170" width="100%" role="img" aria-label="Constancia semanal">'+[20,85,150].map(y=>'<path stroke="#eaded6" d="M10 '+y+'h340"/>').join('')+points.map(([x,y,v,d],i)=>{
     if(v===null)return '';
     const prev=points[i-1];
     return (prev&&prev[2]!==null?'<line stroke="#ca4929" stroke-width="3" x1="'+prev[0]+'" y1="'+prev[1]+'" x2="'+x+'" y2="'+y+'"/>':'')+'<circle cx="'+x+'" cy="'+y+'" r="4" fill="#ca4929"><title>'+d+' · '+v+'%</title></circle>';
   }).join('')+'</svg>';
   add(trend,'small',start+' → '+end+' · Escala del 0 al 100 %');
   add(compare,'h2','Cumplimiento por hábito');
   function bar(label,n,color){
     const row=add(compare,'div',undefined,'hbBar');
     add(row,'span',label);const fill=add(add(row,'i'),'b');fill.style.width=(n||0)+'%';fill.style.background=color;add(row,'strong',fmt(n));
   }
   all.forEach((h,i)=>bar(h.name,rates[i],h.color));
   add(compare,'h3','Por categoría');
   for(const c of new Set(all.map(h=>h.cat)))bar(c||'Personal',summary(rows.flatMap((r,i)=>all[i].cat===c?r:[])),'#bc4a23');
   const box=add(root,'section',undefined,'card');
   add(box,'h2','Últimos 365 días');
   const heat=add(box,'div',undefined,'hbHeat'),byDay=week.map(()=>[]);
   const first=shift(end,-364);
   for(const d of days(first,365)){
     const items=all.filter(h=>due(h,d)),n=items.filter(h=>done(h,d)).length;
     const cell=add(heat,'i');cell.title=d+' · '+n+'/'+items.length;
     if(d===first)cell.style.gridRowStart=weekday(d)+1;
     if(items.length)cell.style.background='color-mix(in srgb,#bd411b '+(15+85*n/items.length)+'%,#fff5de)';
     if(d>=start)items.forEach(h=>byDay[weekday(d)].push({ok:done(h,d),open:d===end}));
   }
   add(box,'p','Más oscuro indica más hábitos realizados ese día. Gris indica descanso.');
   add(box,'p',byDay.map((r,i)=>week[i]+' '+fmt(summary(r))).join(' · '));
   add(box,'small','Las metas semanales cuentan una vez por semana en la constancia. Los periodos abiertos sin completar se excluyen. La racha semanal aparece en el calendario.');
 }
 function manage(){
   list().forEach((h,i)=>{
     const row=add(root,'div',undefined,'hbRow card');
     add(row,'strong',h.name+(h.archived?' · Archivado':''));
     add(row,'span',types[h.type]+' · '+h.cat);
     if(i)btn(row,'↑ Subir',()=>{list().splice(i,1);list().splice(i-1,0,h);save()});
     btn(row,'Editar',()=>edit(h,true));btn(row,'Pausar',()=>pause(h));
     btn(row,h.archived?'Reactivar':'Archivar',()=>{
       if(h.archived){if(h.archived<today())h.breaks.push([h.archived,shift(today(),-1)]);delete h.archived}
       else h.archived=today();save();
     });
     btn(row,'Eliminar',()=>{if(confirm('¿Eliminar este hábito y sus registros?')){state.habits=list().filter(x=>x!==h);save()}});
   });
 }
 function daily(items){
   const grid=add(root,'div',undefined,'hbGrid');
   for(const h of items){
     const card=add(grid,'article',undefined,'card');
     const d=today(),st=streak(h),n=value(h,d),isWeek=h.type==='week';
     const progress=isWeek?days(monday(d),7).filter(x=>x<=d&&due(h,x)&&done(h,x)).length:n;
     const percent=Math.min(100,Math.floor(progress*100/h.goal));
     card.style.setProperty('--color',h.color);
     const row=add(card,'div',undefined,'hbRow');
     const options=btn(row,'•••',()=>{selected=h.id;day=d;tab=1;draw()});options.title='Calendario y descansos';
     add(row,'small','🔥 '+st.n+' '+st.unit);
     const ring=btn(card,'',()=>register(h,d),'hbRing');
     ring.style.setProperty('--pct',percent+'%');
     ring.setAttribute('aria-label','Registrar '+h.name);
     ring.innerHTML=icon(tags[h.icon]);
     if(done(h,d))add(ring,'b','✓');
     if(h.goal>1)add(ring,'strong',percent+' %');
     add(card,'h2',h.name);
     const detail=['check','avoid','mood'].includes(h.type)?(n?'Completado':h.type==='avoid'?'Hoy lo he evitado':'Pendiente'):progress.toLocaleString('es-ES')+' de '+h.goal.toLocaleString('es-ES')+' '+h.unit;
     add(card,'div',detail);
     if(h.desc)add(card,'small',h.desc);
     if(h.reminder)add(card,'small','◷ '+h.reminder);
     if(h.type==='count')btn(card,'＋ 1',()=>update(h,d,n+1),'hot');
     if(h.type==='time'){
       const t=btn(card,h.timer?'Ⅱ Pausar':'▷ Iniciar',()=>timer(h),'hot');
       if(h.timer)t.dataset.clock=h.timer.at;
     }
     if(h.area){
       const [id,i]=h.area.split('|'),a=state.mandalas?.find(m=>m.id===id)?.areas[i];
       if(a)add(card,'small',a.title||'Mandala');
     }
   }
 }
 btn(el('summary'),'Ver estadísticas de hábitos →',()=>{tab=2;showView('habits')},'eqAdd');
 const home=btn(el('eqTasks').parentElement,'',()=>{tab=0;showView('habits')},'eqLink');
 const kaizen=add(el('pausa'),'div');
 const meditation=el('habitMeditate');
 meditation.onclick=()=>{
   const h=active().find(x=>x.name.toLowerCase()==='meditar');
   const d=el('pausaFecha').value;
   if(!h){showView('habits');edit({...library[0],goal:1});return}
   if(d>today()||!due(h,d))return alert('Elige una fecha programada hasta hoy.');
   if(h.type==='time'){update(h,d,value(h,d)+1);meditation.textContent='Minuto registrado · Sumar otro'}
   else register(h,d);
 };
 function draw(){
   const items=active().filter(h=>due(h,today())),total=items.length;
   const complete=items.filter(h=>done(h,today())).length;
   home.textContent='Mis hábitos · '+complete+' de '+total+' completados →';
   kaizen.replaceChildren();
   const next=items.find(h=>!done(h,today()));
   if(next)btn(kaizen,'Kaizen · Dar un pequeño paso con «'+next.name+'»',()=>showView('habits'));
   if(document.body.dataset.page!=='habits')return;
   root.replaceChildren();
   const nav=add(root,'div',undefined,'hbTabs');
   tabs.forEach((t,i)=>{
     const b=btn(nav,'',()=>{tab=i;day=today();draw()},tab===i?'on':'');
     b.innerHTML=icon(['calendar','calendar-days','chart-column','flower-2','flame'][i]);b.append(t);
   });
   const row=add(root,'div',undefined,'hbRow card');
   if(tab===0){
     add(row,'strong',total?complete+' de '+total+' completados':'Sin hábitos para hoy');
     const bar=add(row,'progress');bar.max=total||1;bar.value=complete;
   }
   btn(row,'Biblioteca',libraryView);btn(row,'＋ Nuevo hábito',()=>edit(),'hot');
   if(!list().length){
     const welcome=add(root,'div',undefined,'card');
     add(welcome,'h2','Empieza con un pequeño paso');
     add(welcome,'p','Elige un hábito para personalizarlo. Tus hábitos se guardan con la agenda.');
     const grid=add(welcome,'div',undefined,'hbGrid');
     library.slice(0,6).forEach(h=>{
       const b=btn(grid,'',()=>edit(h),'hbSample');b.style.setProperty('--color',h.color);
       b.innerHTML=icon(tags[h.icon]);b.append(h.name);
     });
     return;
   }
   if(!total&&!tab)add(root,'p','Día de descanso. Consulta el calendario o gestiona tus hábitos.');
   [()=>daily(items),calendar,analytics,analytics,manage][tab]();
   clocks();
 }
 function clocks(){
   root.querySelectorAll('[data-clock]').forEach(b=>{
     const seconds=Math.max(0,Math.floor((Date.now()-Number(b.dataset.clock))/1000));
     b.textContent='Ⅱ '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
   });
 }
 const notice=add(document.body,'button',undefined,'hbNotice');notice.hidden=true;
 notice.onclick=()=>{notice.hidden=true;showView('habits')};
 function tick(){
   if(last!==today()){last=day=today();draw()}
   const now=new Date().toTimeString().slice(0,5);
   const reminders=active().filter(h=>h.reminder===now&&due(h,last)&&!done(h,last));
   if(reminders.length&&notice.dataset.at!==last+now){
     notice.dataset.at=last+now;notice.textContent='Recordatorio · '+reminders.map(h=>h.name).join(', ');notice.hidden=false;
   }
 }
 setInterval(clocks,1000);setInterval(tick,15000);
 window.drawHabits=draw;window.addEventListener('diaryEdit',draw);
 document.addEventListener('visibilitychange',tick);
 draw();tick();
})();
