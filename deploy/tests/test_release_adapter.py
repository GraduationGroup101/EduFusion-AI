import copy,importlib.util,json
from pathlib import Path
import unittest
from unittest.mock import patch
import yaml
ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('apply_release',ROOT/'deploy/scripts/apply_release.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class ReleaseAdapterTests(unittest.TestCase):
 def setUp(self):
  self.base=yaml.safe_load((ROOT/'deploy/dokploy/backend.compose.yaml').read_text());self.release=copy.deepcopy(self.base)
  self.release['services']['backend']['image']='ghcr.io/example/backend@sha256:'+'a'*64
  self.target={'source_type':'raw','environment':'staging','dokploy_url':'https://dokploy.example.invalid','compose_id':'synthetic_fixture','service':'backend'}
 def test_payload_does_not_read_or_replace_secrets(self):
  with patch('urllib.request.urlopen',side_effect=AssertionError('network prohibited')):
   payload=m.prepare(self.base,self.release,self.target)
  self.assertEqual(set(payload),{'composeId','composeFile'})
 def test_rejects_mutable_image(self):
  self.release['services']['backend']['image']='example:latest'
  with self.assertRaises(ValueError):m.prepare(self.base,self.release,self.target)
 def test_rejects_changed_state_bindings(self):
  self.release['networks']['postgres']['name']='wrong-empty-state'
  with self.assertRaises(ValueError):m.prepare(self.base,self.release,self.target)
 def test_rejects_changed_environment(self):
  self.release['services']['backend']['environment']['DATABASE_URL']='postgresql://wrong'
  with self.assertRaises(ValueError):m.prepare(self.base,self.release,self.target)
 def test_rejects_credential_url(self):
  self.target['dokploy_url']='https://user:secret@example.invalid'
  with self.assertRaises(ValueError):m.prepare(self.base,self.release,self.target)
 def test_rejects_placeholder_target(self):
  self.target['compose_id']='__SET_APPROVED_COMPOSE_ID__'
  with self.assertRaises(ValueError):m.prepare(self.base,self.release,self.target)
 def test_rejects_git_source_overwrite(self):
  self.target['source_type']='github'
  with self.assertRaises(ValueError):m.prepare(self.base,self.release,self.target)
if __name__=='__main__':unittest.main()
