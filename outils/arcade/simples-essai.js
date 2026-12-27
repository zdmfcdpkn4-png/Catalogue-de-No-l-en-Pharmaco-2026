// Vérifie un lot de joueurs simples : node outils/arcade/simples-essai.js <lot.js> [borne], depuis la racine ; niveaux 1 à 5, sans raté, un raté sur dix, un sur deux (scores ramenés au niveau 1). N=20 parties.

const [,, lot, jeu] = process.argv, m = require(process.cwd()+'/outils/arcade/'+lot), fs=require('fs');
const g = Function(fs.readFileSync('arcade/socle.js','utf8').match(/function graineNiveau[^\n]*/)[0]+'\nreturn graineNiveau;')();
const q=L=>{L.sort((a,b)=>a-b);return L[L.length>>1]}, N=+(process.env.N||20);
for (const j of jeu?[jeu]:Object.keys(m)) { const f=m[j](); for (const r of [0,.1,.5]) { let o=j+' raté '+r+' :'; for (let n=0;n<5;n++){ const T=((globalThis.PharmacoArcadeNiveaux[j]||{})._coeur||{}).TIRAGES||[], S=[];let ok=0,c=0,v=0,k=0,t=0; for(let i=0;i<N;i++){const x=f(r,n,i,g(j,n,T[n]||0)); if(!Number.isFinite(x.score))throw Error('score');S.push(Math.round(x.score/(1+n/2)));ok+=x.reussi;c+=x.coeur;v+=x.verts;k+=x.gestes;t+=x.t} o+=` | ${n+1}: ${ok}/${N} méd ${q(S)} min ${S[0]} (cœur ${(c/N).toFixed(1)} vert ${(v/N).toFixed(1)}/${(k/N).toFixed(1)} ${(t/N).toFixed(0)}s)`;} console.log(o);} }
