// Recordatorios gratis (GitHub Actions, corre cada 30 min):
// - Pagos fijos, tarjetas y planes a meses: 3, 2 y 1 días antes y el mismo día, a la hora elegida.
// - Compromisos: 2 días antes (9:00), 1 día antes (9:00) y 2 horas antes.
import fs from 'fs';
const TEST=process.env.TEST_DATA;
let S;
if(TEST){S=JSON.parse(fs.readFileSync(TEST,'utf8'))}
else{
  const admin=(await import('firebase-admin')).default;
  admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SA))});
  const snap=await admin.firestore().doc('shalom/data').get();
  if(!snap.exists){console.log('Sin datos todavía.');process.exit(0)}
  S=snap.data();
}
const P=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(process.env.TEST_NOW?new Date(process.env.TEST_NOW):new Date()).map(p=>[p.type,p.value]));
const DAY=864e5,H=36e5,W=18e5;
const L=Date.UTC(+P.year,+P.month-1,+P.day,+P.hour,+P.minute),hoy=Date.UTC(+P.year,+P.month-1,+P.day);
const en=T=>L>=T&&L<T+W;
const hm=s=>{const [a,b]=(s||'09:00').split(':');return (+a*60+ +b)*60000};
const mxn=n=>Math.round(n).toLocaleString('es-MX',{style:'currency',currency:'MXN',maximumFractionDigits:0});
const msgs=[];
const isoD=c=>new Date(c).toISOString().slice(0,10);
const amt=(f,d)=>f.cg&&d>=f.cg.d?f.cg.m:f.m;
const when=k=>k===0?'vence HOY':k===1?'vence mañana':'vence en '+k+' días';
for(const f of (S.fx||[])){
  const tj=f.t==='var'||f.tj;
  for(const c of [Date.UTC(+P.year,+P.month-1,f.d),Date.UTC(+P.year,+P.month,f.d)]){
    const d=isoD(c);if(d<(f.sd||'')||f.p===d||(f.ps||[]).includes(d))continue;
    for(const k of [3,2,1,0]){if(en(c-k*DAY+hm(f.h))){msgs.push((tj?'💳 ':'🔔 ')+f.n+': '+mxn(amt(f,d))+(tj?' (aprox.) ':' ')+when(k));break}}
  }
}
for(const p of (S.pl||[])){
  if(p.done)continue;
  (p.pg||[]).forEach((g,i)=>{if(g.p)return;const c=Date.parse(g.d+'T00:00:00Z');
    for(const k of [3,2,1,0]){if(en(c-k*DAY+hm(p.h||'09:00'))){msgs.push('📆 '+p.n+' ('+(i+1)+'/'+p.pg.length+'): '+mxn(g.m)+' '+when(k));break}}});
}
for(const e of (S.ev||[])){
  const s=Date.parse(e.d+'T00:00:00Z');if(isNaN(s))continue;
  for(let i=0;i<=3;i++){
    const D=hoy+i*DAY,df=Math.round((D-s)/DAY),dt=new Date(D);
    const ok=e.r==='weekly'?df>=0&&df%7===0:e.r==='monthly'?df>=0&&dt.getUTCDate()===new Date(s).getUTCDate():df===0;
    if(!ok)continue;
    let w=null;
    if(en(D-2*DAY+9*H))w='En 2 días';else if(en(D-DAY+9*H))w='Mañana';else if(en(D+hm(e.h)-2*H))w='En 2 horas';
    if(w)msgs.push('📅 '+w+': '+e.t+' · '+dt.toLocaleDateString('es-MX',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})+' '+(e.h||'')+(e.w?' · con '+e.w:''));
  }
}
if(!msgs.length){console.log('Nada que avisar a las '+P.hour+':'+P.minute);process.exit(0)}
const texto=msgs.join('\n');
if(TEST){console.log('AVISO:\n'+texto);process.exit(0)}
if(process.env.NTFY_TOPIC){
  const r=await fetch('https://ntfy.sh/'+process.env.NTFY_TOPIC,{method:'POST',headers:{Title:'Proyecto Shalom',Tags:'bell',Priority:'high'},body:texto});
  console.log('ntfy:',r.status);
}
if(process.env.GMAIL_USER&&process.env.GMAIL_PASS){
  const nm=(await import('nodemailer')).default;
  const t=nm.createTransport({service:'gmail',auth:{user:process.env.GMAIL_USER,pass:process.env.GMAIL_PASS}});
  await t.sendMail({from:'Proyecto Shalom <'+process.env.GMAIL_USER+'>',to:'xarinatrejo@gmail.com, alejandro.nv88@gmail.com',subject:'🔔 Recordatorio Proyecto Shalom',text:texto});
  console.log('correo enviado');
}
