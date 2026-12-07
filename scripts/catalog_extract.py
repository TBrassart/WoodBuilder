"""Conservative structured HTML fallback and technical clues, never verified specifications."""
import re
import unicodedata
from html.parser import HTMLParser

class ProductMeta(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.fields={}
    def handle_starttag(self,tag,attrs):
        if tag!="meta":return
        a=dict(attrs)
        k=(a.get("property") or a.get("name") or "").lower()
        v=a.get("content")
        if k in {"og:type","og:title","product:price:amount","product:price:currency","product:availability","product:retailer_item_id"} and isinstance(v,str) and len(v)<=1000:
            self.fields.setdefault(k,set()).add(v.strip())
    def one(self,k):
        v=self.fields.get(k,set())
        return next(iter(v)) if len(v)==1 else ""
def meta_product(html):
    p=ProductMeta()
    p.feed(html)
    if p.one("og:type").lower() not in ("product","og:product") or not p.one("og:title"):
        raise ValueError("Produit absent ou ambigu : revue manuelle nécessaire")
    return {"@type":"Product","name":p.one("og:title"),"sku":p.one("product:retailer_item_id"),"offers":{"@type":"Offer","price":p.one("product:price:amount"),"priceCurrency":p.one("product:price:currency"),"availability":p.one("product:availability")}}

def norm(x):
    return "".join(c for c in unicodedata.normalize("NFD",x.lower()) if unicodedata.category(c)!="Mn").replace("×","x").replace(",",".")

def mm(value,unit):
    try:
        n=float(value)*{"mm":1,"cm":10,"m":1000}[unit]
        return round(n,4) if 0<n<=10000 else None
    except (ValueError,TypeError,KeyError,OverflowError):
        return None

def technical_clues(p):
    title=norm(str(p.get("name",""))[:240])
    dimensions={}
    conflicts=[]
    props=p.get("additionalProperty",[])
    if isinstance(props,dict):props=[props]
    if not isinstance(props,list):props=[]
    fields={"longueur":"length","largeur":"width","epaisseur":"thickness","diametre":"diameter"}
    vals={k:set() for k in fields.values()}
    for item in props[:100]:
        if not isinstance(item,dict) or not isinstance(item.get("name"),str):continue
        key=fields.get(norm(item["name"]).strip())
        v=item.get("value")
        if not key or not isinstance(v,(str,int,float)) or isinstance(v,bool):continue
        st=norm(str(v))+" "+norm(str(item.get("unitText","")))
        hit=re.fullmatch(r"\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)\s*",st.strip())
        if hit:
            n=mm(hit[1],hit[2])
            if n is not None:vals[key].add(n)
    # Triple dimensions only for panels, explicit final unit, no unstated conversions.
    if re.search(r"\b(?:panneau|contreplaque|mdf|osb|melamine|agglomere)\b",title):
        triples=list(re.finditer(r"(?<![\d.])(\d+(?:\.\d+)?)\s*(mm|cm|m)?\s*x\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)?\s*x\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)\b",title))
        if len(triples)==1:
            h=triples[0]; nums=[mm(h[1],h[2] or h[6]),mm(h[3],h[4] or h[6]),mm(h[5],h[6])]
            if all(n is not None for n in nums):
                t,w,l=sorted(nums)
                if t<=100 and w>=2*t:
                    # Do not assume grain/orientation: use title size only when
                    # explicit labelled length/width don't contradict it.
                    if vals["length"] and vals["width"] and {l,w}==vals["length"]|vals["width"]:pass
                    else:
                        vals["length"].add(l);vals["width"].add(w)
                    vals["thickness"].add(t)
        elif len(triples)>1:conflicts.append("Plusieurs formats dans le titre")
    for k,vs in vals.items():
        if len(vs)==1:dimensions[k]=next(iter(vs))
        elif len(vs)>1:conflicts.append("Dimensions contradictoires : "+k)
    packs=set()
    for hit in re.finditer(r"\b(?:lot|boite|sachet|paquet|pack)\s+de\s+(\d{1,6})\b|\b(\d{1,6})\s*(?:pieces|pcs|unites)\b",title):
        n=int(hit[1] or hit[2])
        if 1<=n<=100000:packs.add(n)
    for item in props[:100]:
        if not isinstance(item,dict) or not isinstance(item.get("name"),str):continue
        if norm(item["name"]).strip() not in ("quantite par lot","nombre de pieces","quantite par pack","conditionnement"):continue
        v=str(item.get("value","")).strip()
        if re.fullmatch(r"\d{1,6}",v) and 1<=int(v)<=100000:packs.add(int(v))
    if len(packs)>1:conflicts.append("Conditionnements contradictoires")
    return dimensions,next(iter(packs)) if len(packs)==1 else None,conflicts
