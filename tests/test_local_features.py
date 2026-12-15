import tempfile,unittest
from pathlib import Path
import local_features as f

class FeaturesTests(unittest.TestCase):
    def test_decisions_are_pinned_to_current_offer(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d); r='a'*40
            f.atomic_json(p/'updates/status.json',{'enabled':True,'available_revision':r})
            with self.assertRaises(ValueError): f.request_update(p,'accept','b'*40)
            f.request_update(p,'accept',r)
            self.assertEqual(f.read_json(p/'updates/request.json',{})['revision'],r)
    def test_view_history(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)
            f.save_view(p,{'name':'Map','mode':'architecture','zoom':2})
            f.save_view(p,{'name':'Map','mode':'inventory','zoom':1})
            self.assertEqual(f.saved_views(p)[0]['mode'],'inventory')
            self.assertEqual(len(list((p/'view-history').glob('*/*.json'))),1)
            with self.assertRaises(ValueError): f.save_view(p,{'name':'Map','mode':'bad'})
    def test_planned_connection_not_probed(self):
        self.assertEqual(f.connections({'connections':[{'name':'planned','planned':True}]})[0]['state'],'planned')
    def test_unmanaged_updates_disabled(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertFalse(f.update_status(Path(d))['enabled'])
