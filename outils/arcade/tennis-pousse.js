// Un doigt qui vise à fond vers le fond, un coin ou une ligne et lève dans le vert : part des frappes qui sortent. Attendu : 0 % dans le vert.
// node outils/arcade/tennis-pousse.js
const E=require('./tennis-etalon.js'),C=E.C,G=()=>{let a=0;for(let i=0;i<6;i++)a+=Math.random();return(a-3)/.707};
for(const [nom,X,Z] of [['fond',0,9],['coin',9,9],['ligne',9,2]])for(const ret of [0,.06])for(const n of [0,1,6]){let v=0,o=0,t=0,ot=0,ok=0,sc=0,mots={};for(let i=0;i<30;i++){const s=C.creer(n,(Math.random()*1e9)|0);s.lag=.04;C.lancer(s);let N=-1,q=null;while(!s.fini&&s.tr<400){const c=s.coups;C.unPas(s);s.evt.length=0;
if(s.ph==='sert'){if(!s.lance&&!s.tenu)C.poser(s,0);else if(C.ecartS(s)>=.04+ret)C.lever(s,0)}
else if(s.ph==='vient'&&s.pr&&s.pr.S){if(s.v.n!==N){if(s.tenu)C.lever(s);N=s.v.n;q={t:s.tr+.3,j:.05*G()+.04+ret,k:0,p:0}}if(s.tr>q.t&&!q.f){if(!s.tenu)C.poser(s,0);if(!s.vise){const S=s.pr.S,k=Math.min(1,(s.tr-q.t)/.24+.08)-q.k;if(k>0){q.k+=k;C.glisser(s,(S.x-s.org.x)*k,(S.z-s.org.z)*k)}}else{if(q.p<10){q.p++;C.glisser(s,X*(N%2?1:-1)/10,Z/10)}if(C.ecartS(s)>=q.j){C.lever(s,0);q.f=1}}}}
if(s.coups>c&&s.v&&s.v.de===0&&s.v.type!=='service'){t++;const d=s.pr.dedans;if(!d)ot++;if(s.v.q>=1){v++;if(!d)o++}}}ok+=s.reussi;sc+=C.score(s)/(1+n/2)}
console.log(nom,'retard',ret,'niv',n+1,': vert',v+'/'+t,'dehors',(100*o/(v||1)).toFixed(0)+' %, toutes',(100*ot/(t||1)).toFixed(0)+' %, réussite',(100*ok/30).toFixed(0)+' %, score',Math.round(sc/30))}
