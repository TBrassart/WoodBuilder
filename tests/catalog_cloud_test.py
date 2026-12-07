import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from catalog_cloud_worker import Client,collect
class Fake:
    def __init__(self,rows):
        self.rows=rows
        self.saved=[]
    def request(self,path,method="GET",body=None):
        if method=="GET":return self.rows
        self.saved.append(body)
class TestCloudWorker(unittest.TestCase):
    def test_requires_public_key(self):
        self.assertRaises(ValueError,Client,"https://abcdefghijklmnopqrst.supabase.co","sb_secret_abcdefghijklmnop")
    def test_saves_private_session_not_offers(self):
        f=Fake([{"supplier_id":"castorama","url":"https://www.castorama.fr/example","permission":"fixture","enabled":True}])
        def mock(config):
            self.assertEqual(config["sources"][0]["supplierId"],"castorama")
            return [],[{"url":"fixture","error":"refus"}]
        self.assertEqual(collect(f,mock),(0,1))
        self.assertEqual(f.saved[0]["mode"],"live")
        self.assertEqual(f.saved[0]["result"]["schema"],"plankeo-candidates-v1")
    def test_empty_manifest_no_collect(self):
        f=Fake([])
        self.assertRaises(ValueError,collect,f,lambda _:self.fail("network"))
        self.assertEqual(f.saved,[])
if __name__=="__main__":unittest.main()
