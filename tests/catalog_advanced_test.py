import unittest,json
from unittest.mock import patch
from urllib.error import HTTPError
from scripts.catalog_collect import extract,collect_live
from scripts.catalog_discover import discover
URL="https://www.castorama.fr/test/123_CAFR.prd"
def page(p):return '<script type="application/ld+json">'+json.dumps(p)+'</script>'
def p(name="Panneau MDF 1200 x 600 x 18 mm"):
    return {"@type":"Product","name":name,"offers":{"@type":"Offer","price":"25","priceCurrency":"EUR"}}
class Advanced(unittest.TestCase):
    def test_title_and_property_conflict(self):
        a=p();a["additionalProperty"]=[{"name":"Épaisseur","value":"1.8 mm"}]
        r=extract(page(a),"castorama",URL,"2026-12-07")
        self.assertIn("Dimensions contradictoires : thickness",r["notes"])
        self.assertIn("1200.0 mm",r["notes"])
        self.assertNotIn("ép. 18.0 mm",r["notes"])
    def test_pack_and_reference_price(self):
        a=p("Lot de 40 tourillons 8 x 40 mm");a["offers"]["priceSpecification"]={"priceType":"https://schema.org/StrikethroughPrice","price":30,"priceCurrency":"EUR"}
        self.assertIn("lot 40",extract(page(a),"castorama",URL,"2026-12-07")["notes"])
        self.assertIn("prix barré déclaré 30.0",extract(page(a),"castorama",URL,"2026-12-07")["notes"])
        a["additionalProperty"]=[{"name":"Nombre de pièces","value":150}]
        self.assertIn("Conditionnements contradictoires",extract(page(a),"castorama",URL,"2026-12-07")["notes"])
    def test_html_meta_only_explicit_product(self):
        html='<meta property="og:type" content="product"><meta property="og:title" content="Panneau"><meta property="product:price:amount" content="12.50"><meta property="product:price:currency" content="EUR">'
        r=extract(html,"castorama",URL,"2026-12-07");self.assertEqual(r["price"],12.5);self.assertIn("HTML meta",r["notes"])
        self.assertIsNone(extract(html+'<meta property="product:price:amount" content="15">',"castorama",URL,"2026-12-07")["price"])
        with self.assertRaises(ValueError):extract(html.replace('content="product"','content="website"'),"castorama",URL,"2026-12-07")
    def test_expired_price(self):
        a=p();a["offers"]["priceValidUntil"]="2026-12-01"
        self.assertIsNone(extract(page(a),"castorama",URL,"2026-12-07")["price"])
    def test_sitemap_and_html_no_cross_host_no_query(self):
        base="https://www.castorama.fr/list"
        xml='<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+URL+'</loc></url><url><loc>https://castorama.fr/test/456_CAFR.prd</loc></url></urlset>'
        html='<a href="/test/234_CAFR.prd">a</a><a href="'+URL+'">b</a><a href="/test/456_CAFR.prd?q=1">c</a>'
        r=discover("castorama",base,[(base,"sitemap",xml),(base,"html",html)])
        self.assertEqual(len(r["sources"]),2);self.assertTrue(all(not s["enabled"] and not s["permission"] for s in r["sources"]))
    def test_no_entity_or_recursive_index(self):
        for xml in ['<!DOCTYPE x [<!ENTITY x "a">]><urlset/>','<sitemapindex/>']:
            with self.assertRaises(ValueError):discover("castorama",URL,[(URL,"sitemap",xml)])
    @patch("scripts.catalog_collect.read_url")
    def test_rate_limit_stops_origin(self,fetch):
        fetch.side_effect=["User-agent: *\nDisallow: /admin",HTTPError(URL,429,"Too Many Requests",{},None)]
        with patch("scripts.catalog_collect.time.sleep"):
            rows,errors=collect_live({"sources":[{"supplierId":"castorama","url":url,"enabled":True,"permission":"fixture"} for url in [URL,URL.replace("123","234")]],"min_delay":10})
        self.assertEqual(rows,[]);self.assertIn("429",errors[0]["error"]);self.assertEqual(fetch.call_count,2);self.assertEqual(len(errors),2)
    @patch("scripts.catalog_collect.read_url")
    def test_invalid_delay_no_network(self,fetch):
        with self.assertRaises(ValueError):collect_live({"sources":[{"supplierId":"castorama","url":URL,"enabled":True,"permission":"fixture"}],"min_delay":1})
        fetch.assert_not_called()
