"""Discover candidate product URLs from explicitly permitted sitemap/list pages.
Never visit discovered products or enable sources. Pagination is explicit, not recursive.
"""
import argparse
import json
import re
import sys
import time
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin,urlsplit
try:
    from .catalog_collect import HOSTS,checked_url,read_url,robots_allowed,LIMIT
except ImportError:
    from catalog_collect import HOSTS,checked_url,read_url,robots_allowed,LIMIT

# Narrow path patterns are hints, not proof that a page is a product.
PATTERNS={
    "castorama":re.compile(r"/[^/]+(?:/[^/]+)*/[A-Za-z0-9_-]+\.prd$"),
    "brico-depot":re.compile(r"/p/\d{8,14}/[^/]+/?$"),
    "leroy-merlin":re.compile(r"/produits/(?:[^/]+/)*[^/]+-\d+\.html$"),
    "manomano":re.compile(r"/p/[^/]+-\d+/?$")
}
class Links(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.urls=[]
    def handle_starttag(self,tag,attrs):
        if tag=="a" and len(self.urls)<20000:
            href=dict(attrs).get("href")
            if isinstance(href,str):self.urls.append(href)

def discover(supplier,base,documents,limit=20):
    origin=checked_url(supplier,base).hostname
    if isinstance(limit,bool) or not isinstance(limit,int) or not 1<=limit<=100 or not 1<=len(documents)<=5:raise ValueError("1 à 5 documents, 1 à 100 pistes")
    seen=set()
    rows=[]
    for url,kind,raw in documents:
        if checked_url(supplier,url).hostname!=origin:raise ValueError("Même hôte exact requis")
        if len(raw.encode("utf-8"))>LIMIT:raise ValueError("Document trop volumineux")
        if kind=="sitemap":
            if re.search(r"<!\s*(?:DOCTYPE|ENTITY)",raw,re.I):raise ValueError("DTD et entités interdites")
            root=ET.fromstring(raw)
            if root.tag.split("}")[-1]!="urlset":raise ValueError("Sitemap de pages requis ; indices non suivis automatiquement")
            candidates=[e.text or "" for e in root.findall("{*}url/{*}loc")]
        elif kind=="html":
            p=Links();p.feed(raw);candidates=p.urls
        else:raise ValueError("Format non pris en charge")
        for href in candidates:
            target=urljoin(url,href.strip())
            try:u=checked_url(supplier,target)
            except (ValueError,TypeError):continue
            if u.hostname!=origin or u.query or not PATTERNS[supplier].fullmatch(u.path) or target in seen:continue
            seen.add(target);rows.append({"supplier_id":supplier,"url":target,"permission":"","enabled":False})
            if len(rows)>=limit:return {"schema":"plankeo-source-discovery-v1","sources":rows}
    return {"schema":"plankeo-source-discovery-v1","sources":rows}
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--supplier",choices=HOSTS,required=True)
    parser.add_argument("--base",required=True)
    parser.add_argument("--kind",choices=["sitemap","html"],required=True)
    parser.add_argument("--permission",required=True,help="Référence de l'autorisation de collecte")
    parser.add_argument("--file",type=Path,action="append",default=[])
    parser.add_argument("--url",action="append",default=[],help="URL exacte de document autorisé (pas de produit)")
    parser.add_argument("--limit",type=int,default=20)
    parser.add_argument("--out",type=Path,required=True)
    a=parser.parse_args()
    try:
        if not a.permission.strip() or len(a.permission)>500 or a.out.exists() or bool(a.file)==bool(a.url) or not 1<=len(a.file or a.url)<=5 or not 1<=a.limit<=100:raise ValueError("Autorisation, sortie nouvelle et 1 à 5 documents requis")
        host=checked_url(a.supplier,a.base).hostname
        docs=[]
        if a.file:
            for f in a.file:
                if f.stat().st_size>LIMIT:raise ValueError("Fichier trop volumineux")
                docs.append((a.base,a.kind,f.read_text(encoding="utf-8")))
        else:
            for url in a.url:
                if checked_url(a.supplier,url).hostname!=host:raise ValueError("Même hôte exact requis")
                if PATTERNS[a.supplier].fullmatch(urlsplit(url).path):raise ValueError("URL de liste/sitemap requise")
            robots=read_url("https://"+host+"/robots.txt",500000)
            for url in a.url:
                allowed,delay=robots_allowed(robots,url)
                if not allowed:raise ValueError("robots.txt interdit")
                time.sleep(delay)
                docs.append((url,a.kind,read_url(url)))
        result=discover(a.supplier,a.base,docs,a.limit)
        a.out.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
        print(str(len(result["sources"]))+" pistes désactivées. Aucune fiche produit visitée.")
        return 0
    except (ValueError,OSError,ET.ParseError) as e:
        print("Découverte interrompue : "+str(e)[:200],file=sys.stderr)
        return 2
if __name__=="__main__":sys.exit(main())
