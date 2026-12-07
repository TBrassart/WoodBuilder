import {cpSync, mkdirSync, rmSync, existsSync, readFileSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
const local=resolve('node_modules/typescript/bin/tsc');
rmSync('dist',{recursive:true,force:true});mkdirSync('dist',{recursive:true});
const result=existsSync(local)?spawnSync(process.execPath,[local,'-p','tsconfig.json'],{stdio:'inherit'}):spawnSync(process.platform==='win32'?'tsc.cmd':'tsc',['-p','tsconfig.json'],{stdio:'inherit',shell:process.platform==='win32'});
if(result.error||result.status!==0){console.error('Compilation impossible. Installez les dépendances avec npm install.');process.exit(1);}
cpSync('public','dist',{recursive:true});
// Version the entire module directory so browser caches cannot mix releases.
const version=JSON.parse(readFileSync('package.json','utf8')).version;
const assetDir='js-v'+version;
cpSync('dist/js','dist/'+assetDir,{recursive:true});
const html=readFileSync('dist/index.html','utf8').replace('src="js/app.js"','src="'+assetDir+'/app.js"').replace('href="style.css"','href="style.css?v='+version+'"');
writeFileSync('dist/index.html',html);
const admin=readFileSync('dist/catalog-admin.html','utf8').replace('src="js/catalog-web-admin.js"','src="'+assetDir+'/catalog-web-admin.js"').replace('href="style.css"','href="style.css?v='+version+'"').replace('href="catalog-admin.css"','href="catalog-admin.css?v='+version+'"');writeFileSync('dist/catalog-admin.html',admin);
console.log('Build WoodBuilder prêt : dist/');
