(() => {
 const pages={
  home:['Inicio','house','096861',0],
  overview:['Vista general','layout-dashboard','574291',3],
  matrix:['Matriz Eisenhower','panels-top-left','075867',1],
  annual:['Planificador anual','calendar-days','994624',4],
  todo:['To-Do','list-checks','00675f',8],
  delegated:['Tareas delegadas','users','85500c',6],
  meetings:['Reuniones','files','244c78',7],
  mandala:['Mi Mandala Vital','flower-2','842257',2],
  habits:['Mis hábitos','flame','ae3919',4],
  peace:['Pausa diaria','coffee','355f45',9],
  journal:['Diario emocional','heart','633e82',10],
  summary:['Estadísticas','chart-column','066343',5],
  settings:['Cuenta y copias','settings','274568',11]
 };
 const icon=id=>'<svg aria-hidden="true" class="eqIcon"><use href="#i-'+id+'"/></svg>';
 const button=(label,fn,cls='')=>{
   const b=node('button',cls,label); b.type='button'; b.onclick=fn;return b;
 };
 const nav=document.querySelector('.nav'),main=document.querySelector('main');
 const header=document.querySelector('header');
 const settings=el('settings');
 settings.append(header,el('cloudStatus').parentElement);
 const brand=node('div','eqBrand');
 brand.innerHTML='<img src="icon.svg" alt=""><b>Cuaderno de<br>Bitácora</b>';
 const collapse=button('',()=>document.body.classList.toggle('slim'),'eqToggle');
 collapse.innerHTML=icon('panel-left');collapse.title='Plegar o desplegar menú';
 brand.append(collapse);
 const mobile=button('',()=>document.body.classList.toggle('drawer'),'eqMobile');
 mobile.innerHTML=icon('menu')+' Cuaderno de Bitácora';
 const shade=button('',()=>document.body.classList.remove('drawer'),'eqShade');shade.title='Cerrar menú';
 document.body.prepend(mobile,shade,nav);
 nav.prepend(brand);
 for(const [id,[label,symbol]] of Object.entries(pages)){
   const b=nav.querySelector('[data-view="'+id+'"]')||button('');
   b.dataset.view=id;b.onclick=()=>showView(id);b.title=label;b.setAttribute('aria-label',label);
   b.innerHTML=icon(symbol)+'<span>'+label+'</span>';nav.append(b);
 }
 const profile=button('',()=>showView('settings'));
 profile.innerHTML=icon('circle-user-round')+'<span>Toni Zarzoso</span>';profile.title='Toni Zarzoso';profile.id='eqProfile';nav.append(profile);
 const hero=node('div','eqHero');main.prepend(hero);
 const heading=node('h1'),sub=node('div','eqSub');hero.append(heading,sub);
 const alertSync=button('',()=>showView('settings'),'eqSync');
 hero.before(alertSync);
 function updateSync(){
   const status=el('cloudStatus').textContent;
   alertSync.hidden=/^(Modo local|Sincronizado|Cambios pendientes)/.test(status);
   alertSync.textContent=status+' · Ver cuenta →';
 }
 new MutationObserver(updateSync).observe(el('cloudStatus'),{childList:true,subtree:true});
 updateSync();
 const hour=()=>new Date().getHours();
 const greeting=()=>hour()<6||hour()>=21?'Buenas noches':hour()<14?'Buenos días':'Buenas tardes';
 const paint=(target,n)=>{
   target.style.setProperty('--art','url("art/'+['b2a6','405f','7b12'][Math.floor(n/4)]+'.webp")');
   target.style.setProperty('--pos',(n%4)*100/3+'%');
 };
 const dayText=()=>new Date().toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'});
 const actions={
   matrix:['Nueva tarea',()=>newQuadrantTask(1)],
   meetings:['Nueva reunión',()=>newMeeting()],
   mandala:['Nuevo mandala',()=>el('mvBlank').click()],
   habits:['Mis hábitos','flame','ae3919',4],
  peace:['Abrir diario emocional',()=>showView('journal')],
   journal:['Volver a la pausa',()=>showView('peace')],
   delegated:['Delegar tarea',()=>newQuadrantTask(3)]
 };
 document.addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('drawer')});
 window.pageTheme=id=>{
   const [label,,tone,art]=pages[id];
   document.body.classList.remove('drawer');
   document.body.dataset.page=id;
   document.body.style.setProperty('--accent','#'+tone);
   const night=id==='home'&&greeting()==='Buenas noches';
   hero.classList.toggle('night',night||id==='settings');
   paint(hero,night?11:art);
   hero.classList.toggle('afternoon',id==='home'&&greeting()==='Buenas tardes');
   heading.textContent=id==='home'?greeting()+', Toni':label;
   sub.replaceChildren();
   if(actions[id])sub.append(button('＋ '.repeat(['matrix','mandala','meetings'].includes(id)?1:0)+actions[id][0],actions[id][1]));
   if(id==='home'||id==='habits')sub.textContent=dayText();
   if(id==='home' && el('pausaFecha').value!==dateLocal(new Date()))el('pausaHoy').click();
   if(id==='journal')el('cierre').open=true;
   if(id==='peace')el('cierre').open=false;
   if(id==='todo')window.renderTodo?.();
   window.scrollTo(0,0);
 };
 main.append(main.querySelector('.footer'));
 const home=el('home');
 home.innerHTML='<div class="eqMetrics"></div><div class="eqColumns"><section class="card"><h2>Mis prioridades</h2><div id="eqTasks"></div><div id="eqAdd"></div></section><div id="eqMind"></div></div>';
 el('eqAdd').append(button('＋ Nueva tarea',()=>newQuadrantTask(1),'eqAdd'));
 function mindCard(id,symbol,label,art){
   const b=button('',()=>showView(id),'eqMindCard');
   paint(b,art);
   b.innerHTML='<strong>'+icon(symbol)+label+'</strong>';
   const text=node('span');b.append(text);el('eqMind').append(b);return text;
 }
 const pause=mindCard('peace','coffee','Pausa diaria',9);
 const kaizen=mindCard('mandala','footprints','Mi pequeño paso',2);
 const diary=mindCard('journal','heart','Diario emocional',10);
 diary.textContent='¿Cómo ha sido tu día?';
 window.dashboard=()=>{
   const today=dateLocal(new Date());
   const tasks=state.tasks, pending=tasks.filter(t=>!t.done).sort((a,b)=>a.q-b.q||taskSort(a,b));
   const priorities=pending.filter(t=>+t.q===1||t.date===today||t.deadline===today);
   const meetings=(state.meetings||[]).filter(m=>m.date===today);
   const pct=tasks.length?Math.round(100*(tasks.length-pending.length)/tasks.length):0;
   const metrics=home.querySelector('.eqMetrics');metrics.replaceChildren();
   for(const [id,symbol,value,label] of [['matrix','target',priorities.length,'Prioridades'],['meetings','calendar-check',meetings.length,'Reuniones hoy'],['summary','circle-check',pct+' %','Tareas completadas']]){
     const b=button('',()=>showView(id),'card');
     b.innerHTML=icon(symbol)+'<span><b>'+value+'</b>'+label+'</span>';
     if(id==='summary'){const ring=node('i');ring.style.setProperty('--percent',pct+'%');b.append(ring)}
     metrics.append(b);
   }
   const rows=el('eqTasks');rows.replaceChildren();
   if(!priorities.length)rows.append(node('p','hint','Sin prioridades urgentes ni tareas para hoy.'));
   priorities.slice(0,4).forEach(t=>{
     const row=node('div','eqRow'), check=node('input');check.type='checkbox';check.setAttribute('aria-label','Completar '+t.title);
     check.onchange=()=>toggleTask(t.id,true);
     const edit=button(t.title,()=>editTask(t.id));edit.append(node('small','',t.date?t.date.split('-').reverse().join('/'):'Cuadrante '+t.q));
     row.append(check,edit);rows.append(row);
   });
   rows.append(button('Ver matriz completa →',()=>showView('matrix'),'eqLink'));
   pause.textContent=el('pausaTexto').textContent.split('?')[0].split('¿')[0];
   kaizen.textContent=el('paso').querySelector('section')?.textContent||'Elige un propósito en tu Mandala Vital.';
 };
 document.querySelectorAll('.quadrant h3').forEach((h,i)=>{
   h.firstChild.textContent=['Hacer ahora','Planificar','Delegar','Eliminar o posponer'][i];
   h.insertAdjacentHTML('afterbegin',icon(['zap','calendar','send','trash-2'][i]));
 });
 let lastGreeting=greeting()+dayText();
 setInterval(()=>{
   const now=greeting()+dayText();
   if(document.body.dataset.page==='home'&&now!==lastGreeting){
     lastGreeting=now;showView('home');
   }
 },60000);
 showView('home');
})();
