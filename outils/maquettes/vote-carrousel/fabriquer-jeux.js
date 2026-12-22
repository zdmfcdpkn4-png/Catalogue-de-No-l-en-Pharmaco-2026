// Tire du catalogue (index.html, lecture seule) les champs utiles aux maquettes : node outils/maquettes/vote-carrousel/fabriquer-jeux.js
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../../../index.html'), 'utf8');
const G = JSON.parse(html.match(/^const G=(\[.*\]);?\s*$/m)[1]);
const L = G.map(({ n, c, img, a, j, d, p }) => ({ n, c, img, a, j, d, p }));
fs.writeFileSync(path.join(__dirname, 'jeux.js'), '// Fichier produit par fabriquer-jeux.js, ne pas retoucher.\nconst JEUX = [\n' + L.map(x => JSON.stringify(x)).join(',\n') + '\n];\n');
console.log(L.length + ' jeux');
