"""Local-only administration state and session storage."""
import datetime as dt
import json
import uuid
from pathlib import Path
from catalog_collect import checked_url, HOSTS

def validate_sources(rows):
    if not isinstance(rows,list) or len(rows)>500:
        raise ValueError("500 fiches maximum.")
    seen=set()
    for r in rows:
        if not isinstance(r,dict) or r.get("supplierId") not in HOSTS or not isinstance(r.get("enabled"),bool) or not isinstance(r.get("permission"),str) or len(r["permission"])>500:
            raise ValueError("Source invalide.")
        checked_url(r["supplierId"],r.get("url"))
        if r["url"] in seen:
            raise ValueError("URL déjà présente.")
        seen.add(r["url"])
        if r["enabled"] and not r["permission"].strip():
            raise ValueError("Autorisation documentée requise pour une source active.")
    return rows

def manifest(rows):
    active=[dict(r) for r in validate_sources(rows) if r["enabled"]]
    if not 1<=len(active)<=20:
        raise ValueError("Activer entre 1 et 20 fiches pour cette session.")
    return {"sources":active}

def write_json(path, data):
    path=Path(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_name(path.name+".tmp")
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
    tmp.replace(path)

def load_sources(root):
    path=Path(root)/"sources.json"
    return validate_sources(json.loads(path.read_text(encoding="utf-8"))) if path.exists() else []

def save_sources(root, rows):
    write_json(Path(root)/"sources.json",validate_sources(rows))

def store_session(root, mode, candidates, errors, requested):
    if mode not in ("html","live"):
        raise ValueError("Mode inconnu")
    ident=dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")+"-"+uuid.uuid4().hex[:8]
    directory=Path(root)/"sessions"
    result={"schema":"plankeo-candidates-v1","candidates":candidates,"errors":errors}
    write_json(directory/(ident+".json"),result)
    meta={"id":ident,"mode":mode,"created":dt.datetime.now(dt.timezone.utc).isoformat(),"requested":requested,"candidates":len(candidates),"errors":len(errors)}
    write_json(directory/(ident+".meta.json"),meta)
    return meta

def sessions(root):
    result=[]
    for f in sorted((Path(root)/"sessions").glob("*.meta.json"),reverse=True):
        try:
            m=json.loads(f.read_text(encoding="utf-8"))
            if m["id"]+".meta.json"==f.name and (f.parent/(m["id"]+".json")).is_file():
                result.append(m)
        except (ValueError,OSError,KeyError,TypeError):
            continue
    return result
