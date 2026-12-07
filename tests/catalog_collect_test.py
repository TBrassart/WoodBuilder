import unittest
from unittest.mock import patch
from scripts.catalog_collect import extract, robots_allowed, checked_url, collect_live
import json

URL="https://www.castorama.fr/produit-exemple"
def page(product):
    return '<script type="application/ld+json">'+json.dumps(product)+'</script>'
def product():
    return {"@type":"Product","name":"Panneau fictif","sku":"TEST","gtin13":"0123456789012","offers":{"@type":"Offer","price":"25.90","priceCurrency":"EUR","availability":"https://schema.org/InStock"}}
class TestCollector(unittest.TestCase):
    def test_graph(self):
        r=extract(page({"@graph":[product()]}),"castorama",URL,"2026-12-07")
        self.assertEqual(r["price"],25.9)
        self.assertEqual(r["stock"],"available")
        self.assertEqual(r["ean"],"0123456789012")
        self.assertNotIn("pack",r)
    def test_ambiguous_prices(self):
        p=product()
        p["offers"]=[p["offers"],dict(p["offers"],price="29")]
        self.assertIsNone(extract(page(p),"castorama",URL,"2026-12-07")["price"])
        p=product()
        p["offers"]["priceCurrency"]="USD"
        self.assertIsNone(extract(page(p),"castorama",URL,"2026-12-07")["price"])
    def test_ambiguous_product(self):
        with self.assertRaises(ValueError):
            extract(page([product(),dict(product(),name="Autre")]),"castorama",URL,"2026-12-07")
    def test_domain_and_robots(self):
        with self.assertRaises(ValueError):
            checked_url("castorama","https://www.castorama.fr.example.com/p")
        self.assertFalse(robots_allowed("User-agent: *\nDisallow: /produit*","https://www.castorama.fr/produit-1")[0])
        self.assertTrue(robots_allowed("User-agent: *\nDisallow: /admin",URL)[0])
    @patch("scripts.catalog_collect.read_url")
    def test_no_permission_no_network(self,fetch):
        with self.assertRaises(ValueError):
            collect_live({"sources":[{"supplierId":"castorama","url":URL,"enabled":False}]})
        fetch.assert_not_called()
    @patch("scripts.catalog_collect.read_url")
    def test_robots_refusal_stops(self,fetch):
        fetch.return_value="User-agent: *\nDisallow: /"
        rows,errors=collect_live({"sources":[{"supplierId":"castorama","url":URL,"enabled":True,"permission":"fixture"}]})
        self.assertEqual(rows,[])
        self.assertEqual(len(errors),1)
        self.assertEqual(fetch.call_count,1)
if __name__=="__main__":
    unittest.main()
