import {cpSync, mkdirSync, rmSync, existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
const local=resolve('node_modules/typescript/bin/tsc');
rmSync('dist',{recursive:true,force:true});mkdirSync('dist',{recursive:true});
const result=existsSync(local)?spawnSync(process.execPath,[local,'-p','tsconfig.json'],{stdio:'inherit'}):spawnSync(process.platform==='win32'?'tsc.cmd':'tsc',['-p','tsconfig.json'],{stdio:'inherit',shell:process.platform==='win32'});
if(result.error||result.status!==0){console.error('Compilation impossible. Installez les dépendances avec npm install.');process.exit(1);}
cpSync('public','dist',{recursive:true});console.log('Build WoodBuilder prêt : dist/');
