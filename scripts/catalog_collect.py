"""Plankeo catalogue collector: offline HTML or explicitly permitted HTTPS pages.
No browser impersonation, redirects, automatic discovery crawl, accounts or bypass.
"""
import argparse
import datetime as dt
import hashlib
import json
import math
import re
import sys
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request, ProxyHandler
from urllib.error import HTTPError
try:
    from .catalog_extract import meta_product, technical_clues
except ImportError:
    from catalog_extract import meta_product, technical_clues

HOSTS = {
    "castorama": {"www.castorama.fr", "castorama.fr"},
    "brico-depot": {"www.bricodepot.fr", "bricodepot.fr"},
    "leroy-merlin": {"www.leroymerlin.fr", "leroymerlin.fr"},
    "manomano": {"www.manomano.fr", "manomano.fr"},
}
AGENT = "PlankeoCatalog/0.10.1-alpha.5.1"
LIMIT = 4_000_000

def checked_url(supplier, url):
    if not isinstance(url, str) or len(url)>1000 or any(c.isspace() for c in url):
        raise ValueError("URL invalide")
    u = urlsplit(url)
    if (u.scheme != "https" or u.hostname not in HOSTS.get(supplier, set())
        or u.username or u.password or u.port not in (None,443) or u.fragment):
        raise ValueError("HTTPS et domaine marchand exact requis")
    return u

class Scripts(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.active = False
        self.buf = []
        self.blocks = []
    def handle_starttag(self, tag, attrs):
        if tag == "script":
            self.active = (dict(attrs).get("type") or "").lower().split(";")[0].strip() == "application/ld+json"
            self.buf = []
    def handle_data(self, data):
        if self.active:
            self.buf.append(data)
    def handle_endtag(self, tag):
        if tag == "script" and self.active:
            self.blocks.append("".join(self.buf))
            self.active = False

def walk(x, depth=0):
    if depth>20:
        return
    if isinstance(x, dict):
        yield x
        for v in x.values():
            yield from walk(v, depth+1)
    elif isinstance(x, list):
        for v in x:
            yield from walk(v, depth+1)

def typed(x, name):
    t=x.get("@type", [])
    if isinstance(t, str):
        t=[t]
    return isinstance(t,list) and any(isinstance(v,str) and v.rstrip("/").split("/")[-1]==name for v in t)

def short(x, n):
    return " ".join(x.split())[:n] if isinstance(x,str) else ""

def amount(x):
    if isinstance(x,bool) or not isinstance(x,(int,float,str)):
        return None
    if isinstance(x,str) and not re.fullmatch(r"\d+(?:\.\d{1,4})?",x):
        return None
    try:
        v=float(x)
        return v if math.isfinite(v) and 0<=v<=1_000_000 else None
    except (ValueError,OverflowError):
        return None

def extract(html,supplier,url,observed):
    checked_url(supplier,url)
    if len(html.encode("utf-8"))>LIMIT:
        raise ValueError("Page trop volumineuse")
    parser=Scripts()
    parser.feed(html)
    products=[]
    for block in parser.blocks:
        try:
            root=json.loads(block)
        except (ValueError,RecursionError):
            continue
        for x in walk(root):
            if typed(x,"Product") and short(x.get("name"),240) and x not in products:
                products.append(x)
    method="JSON-LD"
    if not products:
        p=meta_product(html)
        method="HTML meta produit"
    elif len(products)==1:
        p=products[0]
    else:
        raise ValueError("Produit absent ou ambigu : revue manuelle nécessaire")
    offers=p.get("offers",[])
    if isinstance(offers,dict):
        offers=[offers]
    offer=offers[0] if isinstance(offers,list) and len(offers)==1 and isinstance(offers[0],dict) and typed(offers[0],"Offer") else {}
    currency=short(offer.get("priceCurrency"),3).upper()
    price=amount(offer.get("price")) if currency=="EUR" else None
    expiry=offer.get("priceValidUntil")
    if expiry is not None:
        try:
            if not isinstance(expiry,str) or dt.date.fromisoformat(expiry)<dt.date.fromisoformat(observed):price=None
        except ValueError:price=None
    availability=short(offer.get("availability"),100).split("/")[-1]
    stock={"InStock":"available","OutOfStock":"unavailable","SoldOut":"unavailable"}.get(availability,"unknown")
    ean=""
    for field in ("gtin13","gtin14","gtin12","gtin8","gtin"):
        v=p.get(field)
        if isinstance(v,str) and re.fullmatch(r"(?:\d{8}|\d{12,14})",v):
            ean=v
            break
    seller=offer.get("seller",{})
    dims,pack,conflicts=technical_clues(p)
    # Explicit reference price only; no claimed promotion unless a single EUR
    # strikethrough price is greater than the active price.
    specs=offer.get("priceSpecification",[])
    if isinstance(specs,dict):specs=[specs]
    old=set()
    if isinstance(specs,list):
        for spec in specs[:30]:
            if isinstance(spec,dict) and str(spec.get("priceType","")).split("/")[-1]=="StrikethroughPrice" and spec.get("priceCurrency")=="EUR":
                n=amount(spec.get("price"))
                if n is not None:old.add(n)
    reference=next(iter(old)) if len(old)==1 and price is not None and next(iter(old))>price else None
    labels={"length":"L","width":"l","thickness":"ép.","diameter":"Ø"}
    clues=[labels[k]+" "+str(v)+" mm" for k,v in dims.items()]
    if pack is not None:clues.append("lot "+str(pack))
    if reference is not None:clues.append("prix barré déclaré "+str(reference)+" EUR")
    notes=method+" : prix EUR affiché, TTC et unité de vente à confirmer."
    if clues:notes+=" Indices non vérifiés : "+", ".join(clues)+"."
    if conflicts:notes+=" À arbitrer : "+" ; ".join(conflicts)+"."
    return {"id":hashlib.sha256((supplier+"|"+url).encode()).hexdigest()[:32],
        "supplierId":supplier,"url":url,"name":short(p.get("name"),240),
        "sku":short(p.get("sku"),100),"ean":ean,"seller":short(seller.get("name"),160) if isinstance(seller,dict) else "",
        "observed":observed,"price":price,"stock":stock,
        "notes":notes[:1000]}

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def read_url(url,limit=LIMIT):
    opener=build_opener(ProxyHandler({}),NoRedirect())
    req=Request(url,headers={"User-Agent":AGENT,"Accept":"text/html, text/plain, application/json"})
    with opener.open(req,timeout=15) as response:
        raw=response.read(limit+1)
        if len(raw)>limit:
            raise ValueError("Réponse trop volumineuse")
        return raw.decode(response.headers.get_content_charset() or "utf-8",errors="replace")

def robots_allowed(body,url):
    # Conservative robots gate: apply all matching groups, deny any matching
    # Disallow even if another group allows it. Unknown directives are ignored.
    groups=[]
    agents=[]
    rules=[]
    for raw in body.splitlines():
        line=raw.split("#",1)[0].strip()
        if ":" not in line:
            continue
        field,value=(v.strip() for v in line.split(":",1))
        field=field.lower()
        if field=="user-agent":
            if rules:
                groups.append((agents,rules))
                agents,rules=[],[]
            agents.append(value.lower())
        elif agents and field in ("allow","disallow","crawl-delay"):
            rules.append((field,value))
    if agents:
        groups.append((agents,rules))
    path=urlsplit(url).path or "/"
    if urlsplit(url).query:
        path+="?"+urlsplit(url).query
    delay=5.0
    for names,rules in groups:
        if not any(a=="*" or (a and a in AGENT.lower()) for a in names):
            continue
        for field,value in rules:
            if field=="crawl-delay":
                try:
                    d=float(value)
                    if not math.isfinite(d) or d<0 or d>60:
                        return False,delay
                    delay=max(delay,d)
                except ValueError:
                    return False,delay
            if field=="disallow" and value:
                end=value.endswith("$")
                pattern=re.escape(value[:-1] if end else value).replace(r"\*",".*")
                if re.match(pattern+("$" if end else ""),path):
                    return False,delay
    return True,delay

def collect_live(config):
    if not isinstance(config,dict) or not isinstance(config.get("sources"),list) or not 1<=len(config["sources"])<=20:
        raise ValueError("Manifest de 1 à 20 fiches requis")
    # Validate entire manifest before network access. No activation by default.
    for row in config["sources"]:
        if not isinstance(row,dict) or row.get("enabled") is not True or not short(row.get("permission"),500):
            raise ValueError("Autorisation documentée et activation explicite requises")
        checked_url(row.get("supplierId"),row.get("url"))
    configured=config.get("min_delay",5)
    if isinstance(configured,bool) or not isinstance(configured,(int,float)) or not math.isfinite(configured) or not 5<=configured<=60:
        raise ValueError("Temporisation entre 5 et 60 secondes requise")
    if len({r["url"] for r in config["sources"]})!=len(config["sources"]):
        raise ValueError("URL dupliquée")
    candidates=[]
    errors=[]
    robots={}
    stopped=set()
    last={}
    for row in config["sources"]:
        supplier,url=row["supplierId"],row["url"]
        u=checked_url(supplier,url)
        origin="https://"+u.hostname
        if origin in stopped:
            errors.append({"url":url,"error":"Source arrêtée après erreur ou refus"})
            continue
        try:
            if origin not in robots:
                robots[origin]=read_url(origin+"/robots.txt",500_000)
                last[origin]=time.monotonic()
            allowed,delay=robots_allowed(robots[origin],url)
            if not allowed:
                raise ValueError("robots.txt interdit ou temporisation non prise en charge")
            time.sleep(max(0,max(configured,delay)-(time.monotonic()-last[origin])))
            html=read_url(url)
            last[origin]=time.monotonic()
            candidates.append(extract(html,supplier,url,dt.date.today().isoformat()))
        except (OSError,ValueError,HTTPError) as exc:
            stopped.add(origin)
            if isinstance(exc,HTTPError):
                reason=("HTTP "+str(exc.code)+" — "+("limitation de débit" if exc.code==429 else "accès refusé" if exc.code in (401,403) else "redirection refusée" if 300<=exc.code<400 else "réponse non exploitable"))
            elif isinstance(exc,ValueError):reason="Validation : "+str(exc)[:250]
            else:reason="Réseau ou délai dépassé"
            errors.append({"url":url,"error":reason[:300]})
    return candidates,errors

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    modes=parser.add_subparsers(dest="mode",required=True)
    offline=modes.add_parser("html",help="Analyser un fichier HTML obtenu avec droit d'utilisation")
    offline.add_argument("--supplier",choices=HOSTS,required=True)
    offline.add_argument("--url",required=True)
    offline.add_argument("--file",type=Path,required=True)
    offline.add_argument("--observed",required=True,help="Date réelle du relevé YYYY-MM-DD")
    offline.add_argument("--out",type=Path,required=True)
    live=modes.add_parser("live",help="Collecter un petit lot de fiches autorisées")
    live.add_argument("--manifest",type=Path,required=True)
    live.add_argument("--out",type=Path,required=True)
    args=parser.parse_args()
    try:
        if args.out.exists():
            raise ValueError("Sortie existante : choisissez un nouveau nom")
        if args.mode=="html":
            if args.file.stat().st_size>LIMIT:
                raise ValueError("Fichier trop volumineux")
            date=dt.date.fromisoformat(args.observed).isoformat()
            rows=[extract(args.file.read_text(encoding="utf-8"),args.supplier,args.url,date)]
            errors=[]
        else:
            rows,errors=collect_live(json.loads(args.manifest.read_text(encoding="utf-8")))
        args.out.write_text(json.dumps({"schema":"plankeo-candidates-v1","candidates":rows,"errors":errors},ensure_ascii=False,indent=2),encoding="utf-8")
        print(f"{len(rows)} candidat(s), {len(errors)} erreur(s). Aucun prix publié automatiquement.")
        return 2 if errors else 0
    except (ValueError,OSError) as exc:
        print(str(exc),file=sys.stderr)
        return 2
if __name__=="__main__":
    sys.exit(main())
