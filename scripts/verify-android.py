"""Verify the assembled APK contains local web assets, not a remote wrapper."""
import json,sys,zipfile,hashlib
from pathlib import Path
apk=Path(sys.argv[1])
version=json.loads(Path("package.json").read_text())["version"]
with zipfile.ZipFile(apk) as z:
    names=set(z.namelist())
    for name in ("AndroidManifest.xml","assets/public/index.html","assets/public/js-v"+version+"/app.js","assets/public/logo-plankeo.webp","assets/public/catalog-config.json","assets/capacitor.config.json"):
        if name not in names:raise SystemExit("Missing APK entry: "+name)
    c=json.loads(z.read("assets/capacitor.config.json"))
    if c.get("appId")!="fr.plankeo.app" or c.get("server",{}).get("url") or c.get("server",{}).get("cleartext") or c.get("android",{}).get("allowMixedContent"):raise SystemExit("Unsafe native config")
    if "assets/public/catalog-admin.html" in names:raise SystemExit("Admin page unexpectedly packaged")
    config=json.loads(z.read("assets/public/catalog-config.json"))
    if not config.get("key","").startswith("sb_publishable_"):raise SystemExit("Non-publishable backend key")
    html=z.read("assets/public/index.html").decode()
    if "js-v"+version+"/app.js" not in html:raise SystemExit("Unversioned entry point")
print("Local assets verified, SHA256:",hashlib.sha256(apk.read_bytes()).hexdigest())
