export function patchGradle(source,version,code){
 if(!/^\d+\.\d+\.\d+(?:-[a-z]+\.\d+)?$/.test(version)||!Number.isInteger(code)||code<1)throw Error('Invalid Android version');
 function one(s,rx,value){if([...s.matchAll(new RegExp(rx.source,'gm'))].length!==1)throw Error('Unexpected Gradle template: '+rx.source);return s.replace(rx,value);}
 return one(one(source,/^(\s*versionCode\s*=?\s*)\d+\s*$/m,(_,prefix)=>prefix+code),/^(\s*versionName\s*=?\s*)["'][^"']+["']\s*$/m,(_,prefix)=>prefix+'"'+version+'"');
}
export function secureManifest(s){
 if(!s.includes('android:allowBackup="true"'))throw Error('Unexpected Android manifest template');
 return s.replace('android:allowBackup="true"','android:allowBackup="false"\n        android:usesCleartextTraffic="false"');
}
