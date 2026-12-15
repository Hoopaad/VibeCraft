"""Tests use synthetic data only; never load the live deployment."""
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import bcrypt

ROOT=Path(__file__).resolve().parents[1]

class BackendTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp=tempfile.TemporaryDirectory()
        local=Path(cls.temp.name)
        config=json.loads((ROOT/'examples/config.json').read_text())
        config['architecture_file']=str(ROOT/'examples/architecture.svg')
        (local/'config.json').write_text(json.dumps(config))
        (local/'admin.bcrypt').write_bytes(bcrypt.hashpw(b'example-test-only',bcrypt.gensalt(rounds=4)))
        (local/'session.key').write_bytes(b'test-key-not-for-deployment')
        with patch.dict(os.environ,{'HOOPAAD_DATA_DIR':str(local)}):
            spec=importlib.util.spec_from_file_location('hoopaad_test_server',ROOT/'server.py')
            cls.server=importlib.util.module_from_spec(spec)
            spec.loader.exec_module(cls.server)
    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()
    def test_inventory(self):
        rows=[{'name':'demo-app','state':'running','status':'Up 1 minute (healthy)','project':'demo','service':'app'},
              {'name':'demo-db','state':'exited','status':'Exited (0)','project':'demo','service':'db'}]
        with patch.object(self.server,'command',return_value='\n'.join(map(json.dumps,rows))) as command:
            got=self.server.read_docker()
        self.assertEqual(got[0]['health'],'healthy')
        self.assertEqual(got[1]['state'],'exited')
        self.assertEqual(got[1]['health'],'not_reported')
        self.assertEqual(command.call_args.args[0][:3],['/usr/bin/docker','ps','-a'])
    def test_empty_host_configuration(self):
        with patch.object(self.server,'command') as command:
            self.assertEqual(self.server.read_host(),[])
            command.assert_not_called()
    def test_session_validation(self):
        token=self.server.issue_session()
        self.assertTrue(self.server.valid_session(token))
        self.assertFalse(self.server.valid_session(token+'x'))
    def test_sample_map(self):
        self.assertIn(b'demo-app',self.server.assets['architecture.svg'])

if __name__=='__main__':
    unittest.main()
