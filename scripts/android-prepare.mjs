import {existsSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const pkg=JSON.parse(readFileSync('package.json','utf8')),config=JSON.parse(readFileSync('capacitor.config.json','utf8'));
import {patchGradle,secureManifest} from './android-build-config.mjs';
function run(file,args){const r=spawnSync(process.execPath,[file,...args],{stdio:'inherit'});if(r.status!==0)throw Error('Command failed: '+file);}
{
 if(config.server.url||config.server.cleartext||config.android.allowMixedContent||config.webDir!=='dist')throw Error('Invalid local Android configuration');
 if(existsSync('android'))throw Error('Android already exists. Preserve or move the generated directory before regenerating.');
 run('scripts/build.mjs',[]);
 // Remove administrative entry point from the native package; the admin workflow stays on the web.
 const html=readFileSync('dist/index.html','utf8');
 const changed=html.replace(/href="catalog-admin\.html"/g,'href="https://tbrassart.github.io/WoodBuilder/catalog-admin.html"');
 writeFileSync('dist/index.html',changed);
 rmSync('dist/catalog-admin.html',{force:true});rmSync('dist/catalog-admin.css',{force:true});
 run('node_modules/@capacitor/cli/bin/capacitor',['add','android']);
 const gradle='android/app/build.gradle',manifest='android/app/src/main/AndroidManifest.xml';
 writeFileSync(gradle,patchGradle(readFileSync(gradle,'utf8'),pkg.version,110001));
 writeFileSync(manifest,secureManifest(readFileSync(manifest,'utf8')));
 run('node_modules/@capacitor/cli/bin/capacitor',['sync','android']);
 console.log('Android debug project prepared: '+pkg.version);
}
