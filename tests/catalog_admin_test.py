import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from catalog_admin_core import validate_sources,manifest,save_sources,load_sources,store_session,sessions
def row(active=False):
    return {"supplierId":"castorama","url":"https://www.castorama.fr/fixture","enabled":active,"permission":"fixture" if active else ""}
class AdminTests(unittest.TestCase):
    def test_validate_and_manifest(self):
        self.assertEqual(validate_sources([row()]),[row()])
        self.assertRaises(ValueError,manifest,[row()])
        self.assertEqual(manifest([row(True)])["sources"],[row(True)])
        self.assertRaises(ValueError,validate_sources,[row(),row()])
        self.assertRaises(ValueError,validate_sources,[dict(row(),enabled=True)])
        self.assertRaises(ValueError,validate_sources,[dict(row(),url="https://example.com/")])
    def test_persistence(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(load_sources(d),[])
            save_sources(d,[row()])
            self.assertEqual(load_sources(d),[row()])
            self.assertRaises(ValueError,save_sources,d,[row(),row()])
            self.assertEqual(load_sources(d),[row()])
    def test_session_history(self):
        with tempfile.TemporaryDirectory() as d:
            a=store_session(d,"live",[],[{"url":"fixture","error":"refus"}],1)
            b=store_session(d,"html",[{"id":"fixture"}],[],1)
            self.assertNotEqual(a["id"],b["id"])
            self.assertEqual(len(sessions(d)),2)
            self.assertTrue((Path(d)/"sessions"/(a["id"]+".json")).exists())
if __name__=="__main__":unittest.main()
