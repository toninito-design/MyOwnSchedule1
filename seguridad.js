(() => {
 const auth=window.diaryClient?.auth, gate=el('screenGuard'), panel=el('security'), setup=el('factorDialog');
 el('settings').append(panel);
 const prefix=KEY+'-security-', get=k=>localStorage.getItem(prefix+k), set=(k,v)=>localStorage.setItem(prefix+k,v);
 const mail=el('accessMail'),password=el('accessPassword'),otp=el('accessCode'),message=el('accessMessage');
 let last=Date.now(),session=null, factor=null, enrolling=null, reason='login', resume=null, trustedDiary=false, generation=0;
 const device=()=>session&&get('device-'+session.user.id);
 const locked=()=>document.documentElement.hasAttribute('guarded');
 const deadline=()=>Number(el('idleTime').value)*60000;
 const call=async promise=>{const {data,error}=await promise;if(error)throw error;return data};
 const describe=e=>/fetch|network/i.test(e.message)?'Sin conexión con Supabase. Comprueba la red y vuelve a intentarlo.':/invalid login/i.test(e.message)?'Comprueba el correo y la contraseña del cuaderno.':e.message;
 function dates(){
   const stamp=k=>get(k)?new Date(+get(k)).toLocaleString('es-ES'):'Sin confirmar';
   el('syncDates').textContent='Última sincronización confirmada en este navegador · Agenda '+stamp('agenda')+' · Diario '+stamp('diario');
 }
 window.recordSync=k=>{set(k,Date.now());dates()};
 dates();
 el('idleTime').value=['5','15','30','60'].includes(get('minutes'))?get('minutes'):'15';
 el('idleTime').onchange=()=>set('minutes',el('idleTime').value);
 const review=node('button','btn light','Revisar diferencias del diario');
 review.id='reviewAccess';el('diaryReview').before(review);
 review.onclick=()=>lock('diary');
 function diaryPrivacy(){
   const protect=extra()&&!trustedDiary;
   document.documentElement.toggleAttribute('data-diary-protected',protect);
   review.hidden=!protect||!el('diaryReview').childElementCount;
 }
 new MutationObserver(diaryPrivacy).observe(el('diaryReview'),{childList:true});
 const extra=()=>get('diary')==='yes';
 el('extraDiary').checked=extra();diaryPrivacy();
 el('extraDiary').onchange=e=>{
   if(e.target.checked){set('diary','yes');trustedDiary=false;diaryPrivacy()}
   else{e.target.checked=true;lock('confirm',()=>{set('diary','no');diaryPrivacy();el('extraDiary').checked=false})}
 };
 function stage(id){
   factor=id;otp.value='';password.value='';
   for(const f of [mail,password,otp]){
     f.disabled=f===otp?!id:!!id;f.parentElement.hidden=f.disabled;
   }
   el('accessSubmit').textContent=id?'Verificar código':'Iniciar sesión';
   el('restartLogin').hidden=!id;
   el('unlockDevice').hidden=!!id||!device()||!window.PublicKeyCredential||reason==='login'||!window.authorized;
 }
 function lock(mode='lock',after=null){
   generation++;reason=mode;resume=after;trustedDiary=false;diaryPrivacy();
   if(setup.open)setup.close();
   document.documentElement.setAttribute('guarded','');
   if(mode==='login'){window.authorized=false;session=null}
   el('accessForm').hidden=mode==='privacy';el('reveal').hidden=mode!=='privacy';
   el('lockTitle').textContent=({privacy:'Pantalla oculta',login:'Cuaderno de Bitácora',confirm:'Confirma tu identidad',diary:'Diario protegido'})[mode]||'Cuaderno bloqueado';
   mail.value=mode==='privacy'?'':session?.user.email||'';
   mail.readOnly=!!session;message.textContent='';
   stage(null);
   if(mode==='privacy')el('unlockDevice').hidden=true;
   if(!gate.open)gate.showModal();
 }
 gate.oncancel=e=>e.preventDefault();
 function reveal(){
   last=Date.now();
   if(reason==='diary'||document.body.dataset.page==='journal')trustedDiary=true;diaryPrivacy();
   gate.close();document.documentElement.removeAttribute('guarded');
   password.value=otp.value='';const action=resume;resume=null;action?.();
 }
 el('reveal').onclick=()=>{if(reason==='privacy')reveal()};
 el('restartLogin').onclick=()=>stage(null);
 function updateFactor(){
   const enabled=session.user.factors?.some(f=>f.status==='verified');
   el('factorState').textContent=enabled?'Segundo factor activo en el cuaderno.':'El cuaderno aún usa solo contraseña.';
   el('enroll').hidden=!!enabled;
   el('deviceLock').textContent=device()?'Quitar desbloqueo del dispositivo':'Activar desbloqueo del dispositivo';
 }
 function accept(s){
   if(!s?.user)throw Error('Sesión no válida.');
   session=s;window.authorized=true;
   el('secIdentity').textContent='Cuenta del cuaderno · '+s.user.email;
   updateFactor();reveal();
   window.agendaSession(s.user);window.diarySession(s.user);
 }
 el('accessForm').onsubmit=async e=>{
   e.preventDefault();
   const attempt=++generation;message.textContent='Comprobando…';el('accessSubmit').disabled=true;
   try{
     if(!auth)throw Error('No se pudo cargar Supabase. Vuelve a abrir la página con conexión.');
     if(factor){
       const data=await call(auth.mfa.challengeAndVerify({factorId:factor,code:otp.value.trim()}));
       if(attempt===generation)accept(data);
     }else{
       const data=await call(auth.signInWithPassword({email:mail.value.trim(),password:password.value}));
       if(attempt!==generation)return;
       const factors=data.user.factors??(await call(auth.mfa.listFactors())).all;
       if(attempt!==generation)return;
       const verified=factors.find(f=>f.status==='verified'&&f.factor_type==='totp');
       if(verified){
         stage(verified.id);message.textContent='Usa el código del Cuaderno de Bitácora en Microsoft Authenticator.';otp.focus();
       }else accept(data.session);
     }
   }catch(err){message.textContent=describe(err)}
   finally{el('accessSubmit').disabled=false;otp.value='';password.value=''}
 };
 el('cloudAccount').onclick=async()=>{
   if(!window.canDisconnect()||!confirm('¿Cerrar sesión en este navegador? Las copias locales se conservarán.'))return;
   try{await call(auth.signOut({scope:'local'}));signedOut()}catch(e){el('securityMessage').textContent=describe(e)}
 };
 function signedOut(){
   lock('login');window.agendaSession?.(null);window.diarySession?.(null);
 }
 el('otherSessions').onclick=async()=>{
   if(!confirm('¿Cerrar las sesiones de los demás dispositivos? Tendrás que volver a iniciar sesión en ellos.'))return;
   try{await call(auth.signOut({scope:'others'}));el('securityMessage').textContent='Las demás sesiones se han revocado.'}
   catch(e){el('securityMessage').textContent=describe(e)}
 };
 el('enroll').onclick=async()=>{
   const start=generation;
   el('enroll').disabled=true;
   try{
     const data=await call(auth.mfa.enroll({factorType:'totp',issuer:'Cuaderno de Bitácora',friendlyName:'Bitácora '+Date.now()}));
     if(start!==generation){await auth.mfa.unenroll({factorId:data.id});return}
     enrolling=data.id;
     el('factorQr').src=data.totp.qr_code;
     el('factorKey').textContent=data.totp.secret;
     el('factorError').textContent='';setup.showModal();
   }catch(e){el('securityMessage').textContent=describe(e)}
   finally{el('enroll').disabled=false}
 };
 el('cancelFactor').onclick=()=>setup.close();
 setup.onclose=()=>{
   el('factorQr').removeAttribute('src');el('factorKey').textContent='';setup.querySelector('details').open=false;
   el('verifyCode').value='';
   if(enrolling){const id=enrolling;enrolling=null;auth.mfa.unenroll({factorId:id})}
 };
 el('factorForm').onsubmit=async e=>{
   e.preventDefault();
   const id=enrolling;enrolling=null;const b=e.submitter;b.disabled=true;
   try{
     const s=await call(auth.mfa.challengeAndVerify({factorId:id,code:el('verifyCode').value}));
     session=s;setup.close();updateFactor();
     el('securityMessage').textContent='Segundo factor activado. En los demás dispositivos vuelve a iniciar sesión con el código.';
   }catch(err){if(setup.open){enrolling=id;el('factorError').textContent=describe(err)}}
   finally{b.disabled=false;el('verifyCode').value=''}
 };
 const random=()=>crypto.getRandomValues(new Uint8Array(32));
 // Platform verification for a local screen lock only. Supabase still authenticates the session.
 const platform=window.PublicKeyCredential;
 if(platform?.isUserVerifyingPlatformAuthenticatorAvailable)platform.isUserVerifyingPlatformAuthenticatorAvailable().then(ok=>el('deviceLock').hidden=!ok).catch(()=>{});
 el('deviceLock').onclick=async()=>{
   const key='device-'+session.user.id;
   if(device()){localStorage.removeItem(prefix+key);updateFactor();return}
   try{
     const cred=await navigator.credentials.create({publicKey:{
       challenge:random(),rp:{name:'Bitácora · Pantalla local'},
       user:{id:random(),name:session.user.email,displayName:'Bitácora'},
       pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
       authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'}
     }});
     set(key,JSON.stringify([...new Uint8Array(cred.rawId)]));updateFactor();
   }catch{el('securityMessage').textContent='No se activó el desbloqueo del dispositivo.'}
 };
 el('unlockDevice').onclick=async()=>{
   const start=generation;
   try{
     if((!window.authorized&&reason!=='restore')||!session||session.expires_at*1000<Date.now())throw Error();
     const credential=await navigator.credentials.get({publicKey:{challenge:random(),userVerification:'required',
       allowCredentials:[{type:'public-key',id:new Uint8Array(JSON.parse(device())),transports:['internal']}]}});
     if(start===generation&&credential&&(window.authorized||reason==='restore')){if(reason==='restore')accept(session);else reveal()}
   }catch{message.textContent='Utiliza la contraseña del cuaderno para continuar.'}
 };
 el('lockNow').onclick=()=>lock();
 el('curtain').onclick=()=>lock('privacy');
 const quick=node('button','', 'Bloquear');quick.id='quickLock';quick.title='Bloquear cuaderno';
 quick.innerHTML='<svg class="eqIcon"><use href="#i-shield"/></svg><span>Bloquear</span>';
 quick.onclick=()=>lock();el('eqProfile').before(quick);
 window.guardView=v=>{
   if(!extra())return false;
   if(v==='journal'&&!trustedDiary){lock('diary',()=>showView(v));return true}
   if(v!=='journal'){trustedDiary=false;diaryPrivacy();el('balance').open=false;el('cierre').open=false}
   return false;
 };
 for(const id of ['balance','cierre']){
   el(id).querySelector('summary').addEventListener('click',e=>{
     if(!extra()||trustedDiary||el(id).open)return;
     e.preventDefault();lock('diary',()=>el(id).open=true);
   });
 }
 function checkTime(){
   if((!locked()||reason==='privacy')&&Date.now()-last>=deadline())lock();
 }
 for(const evt of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(evt,()=>{
   checkTime();if(!locked())last=Date.now();
 },true);
 setInterval(checkTime,3000);
 document.addEventListener('visibilitychange',checkTime);
 window.addEventListener('pageshow',checkTime);
 lock('login');
 if(!auth){message.textContent='Vuelve a cargar con conexión para iniciar sesión.';return}
 // On restart only offer device verification for an existing, unexpired session.
 const initial=generation;
 auth.getSession().then(async({data})=>{
   const s=data?.session;
   if(!s||!get('device-'+s.user.id)||!platform||s.expires_at*1000<=Date.now())return;
   const levels=await call(auth.mfa.getAuthenticatorAssuranceLevel());
   if(levels.currentLevel!==levels.nextLevel||initial!==generation||!locked()||factor||mail.value)return;
   session=s;lock('restore');
   el('unlockDevice').hidden=false;
 }).catch(()=>{});
 auth.onAuthStateChange((event,s)=>{
   if(event==='SIGNED_OUT')signedOut();
   if(event==='TOKEN_REFRESHED'&&session&&session.user.id===s?.user.id)session=s;
 });
})();
