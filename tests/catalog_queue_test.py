import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from catalog_cloud_worker import process_job
class Fake:
    def __init__(self,status=None):
        self.rows=[] if status is None else [{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","status":status}]
        self.calls=[]
    def request(self,path,method="GET",body=None,**kwargs):
        self.calls.append((path,method,body))
        return self.rows if method=="GET" else [{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}]
class QueueTest(unittest.TestCase):
    def test_idle_queue_no_collection(self):
        self.assertIsNone(process_job(Fake(),True,lambda _:self.fail("network")))
    def test_manual_no_queue(self):
        self.assertEqual(process_job(Fake(),False,lambda _:(2,0)),(2,0))
    def test_claim_and_finish(self):
        f=Fake("pending")
        self.assertEqual(process_job(f,True,lambda _:(2,1)),(2,1))
        self.assertEqual(f.calls[1][2],{"status":"running"})
        self.assertEqual(f.calls[2][2],{"status":"partial","candidates":2,"errors":1})
    def test_failed_claimed_job(self):
        f=Fake("pending")
        def bad(_):raise ValueError("failure")
        with self.assertRaises(ValueError):process_job(f,True,bad)
        self.assertEqual(f.calls[-1][2]["status"],"failed")
    def test_existing_running_refuses_overlap(self):
        with self.assertRaises(ValueError):process_job(Fake("running"),False,lambda _:self.fail("network"))
