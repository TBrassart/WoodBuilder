"""Manual or explicitly enabled scheduled collection, with a restricted collector account."""
import json
import os
import re
import sys
from urllib.request import build_opener, ProxyHandler, Request
from catalog_collect import NoRedirect, collect_live

class Client:
    def __init__(self,url,key):
        if not re.fullmatch(r"https://[a-z0-9]{20}\.supabase\.co",url) or not re.fullmatch(r"sb_publishable_[A-Za-z0-9_-]{10,200}",key):
            raise ValueError("Configuration publique Supabase invalide")
        self.url=url
        self.key=key
        self.token=None
        self.opener=build_opener(ProxyHandler({}),NoRedirect())
    def request(self,path,method="GET",body=None,authenticated=True):
        headers={"apikey":self.key,"Content-Type":"application/json","Prefer":"return=minimal"}
        if authenticated:
            if not self.token:raise ValueError("Session absente")
            headers["Authorization"]="Bearer "+self.token
        req=Request(self.url+path,data=None if body is None else json.dumps(body).encode(),headers=headers,method=method)
        with self.opener.open(req,timeout=25) as response:
            raw=response.read(5_000_001)
            if len(raw)>5_000_000:raise ValueError("Réponse trop grande")
            return json.loads(raw) if raw else None
    def login(self,email,password):
        data=self.request("/auth/v1/token?grant_type=password","POST",{"email":email,"password":password},False)
        self.token=data["access_token"]
        rows=self.request("/rest/v1/plankeo_members?select=role")
        if not isinstance(rows,list) or not any(r.get("role")=="collector" for r in rows):
            raise ValueError("Compte collecteur dédié requis")
    def logout(self):
        try:
            if self.token:self.request("/auth/v1/logout","POST",{})
        finally:self.token=None

def collect(client,collect_fn=collect_live):
    rows=client.request("/rest/v1/plankeo_sources?select=supplier_id,url,permission,enabled&enabled=eq.true&order=id&limit=21")
    if not isinstance(rows,list) or not 1<=len(rows)<=20:
        raise ValueError("Activer entre 1 et 20 sources autorisées")
    config={"sources":[{"supplierId":r["supplier_id"],"url":r["url"],"permission":r["permission"],"enabled":r["enabled"]} for r in rows]}
    raw_delay=os.environ.get('PLANKEO_MIN_DELAY','5') or '5'
    config['min_delay']=float(raw_delay)
    candidates,errors=collect_fn(config)
    client.request("/rest/v1/plankeo_runs","POST",{"mode":"live","result":{"schema":"plankeo-candidates-v1","candidates":candidates,"errors":errors}})
    return len(candidates),len(errors)

def main():
    client=None
    try:
        client=Client(os.environ.get("PLANKEO_SUPABASE_URL",""),os.environ.get("PLANKEO_SUPABASE_PUBLISHABLE_KEY",""))
        email=os.environ.get("PLANKEO_COLLECTOR_EMAIL","")
        password=os.environ.get("PLANKEO_COLLECTOR_PASSWORD","")
        if not email or not password:raise ValueError("Compte collecteur non configuré")
        client.login(email,password)
        good,bad=collect(client)
        print(f"Session privée enregistrée : {good} candidat(s), {bad} erreur(s).")
        return 2 if bad else 0
    except Exception:
        # Never echo URLs, auth errors, source permission references or response bodies into public CI logs.
        print("Collecte non exécutée ou session non enregistrée. Vérifier la configuration et les droits dans Supabase.",file=sys.stderr)
        return 2
    finally:
        if client:
            try:client.logout()
            except Exception:pass
if __name__=="__main__":
    sys.exit(main())
