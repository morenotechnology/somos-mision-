import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {foldChurch,findChurches} from './churchCatalog.js';
const raw=JSON.parse(readFileSync(new URL('../data/ipuc-catalog.json',import.meta.url),'utf8'));
const rows=raw.map(([id,district,nombre,city,department])=>({id,district,nombre,city,label:foldChurch(nombre),terms:foldChurch([nombre,city,department,'Distrito',district].join(' '))}));
test('directorio oficial completo y con identidades únicas y seguras',()=>{
 assert.equal(raw.length,5189);assert.equal(new Set(rows.map(x=>x.id)).size,raw.length);assert.equal(new Set(rows.map(x=>x.district)).size,35);assert.ok(rows.every(x=>Number.isSafeInteger(x.id)&&x.id<0));
});
test('busca en todo el directorio y respeta distrito, municipio y tildes',()=>{
 assert.equal(foldChurch('Bogotá'),'bogota');
 assert.ok(findChurches(rows,'cabecera del llano').length>=2);
 assert.equal(findChurches(rows,'bucaramanga cabecera del llano','1').length,1);
 assert.equal(findChurches(rows,'bucaramanga cabecera del llano','35').length,0);
 assert.deepEqual(findChurches(rows,'ipuc'),[]);assert.deepEqual(findChurches(rows,'xxSitioInventado007'),[]);
});
