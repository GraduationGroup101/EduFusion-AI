import copy
import importlib.util
from pathlib import Path
import unittest
import yaml
ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('validation',ROOT/'deploy/scripts/validate_preparation.py')
v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)

class PreparationTests(unittest.TestCase):
    def setUp(self):
        self.doc=yaml.safe_load((ROOT/'deploy/dokploy/backend.compose.yaml').read_text())
    def test_repository_manifests(self):
        files,errors=v.validate_tree(ROOT)
        self.assertTrue(files);self.assertEqual(errors,[])
    def test_no_public_backend(self):
        self.doc['services']['backend']['ports']=['5000:5000']
        self.assertTrue(v.violations(self.doc))
    def test_no_boot_migrations(self):
        self.doc['services']['backend']['command']=['sh','-c','npm run migrate && npm start']
        self.assertTrue(v.violations(self.doc))
    def test_no_literal_credentials(self):
        self.doc['services']['backend']['environment']['JWT_SECRET']='synthetic-invalid-config'
        self.assertTrue(v.violations(self.doc))
    def test_no_host_privilege(self):
        self.doc['services']['backend']['privileged']=True
        self.assertTrue(v.violations(self.doc))
    def test_no_empty_replacement_store(self):
        doc=yaml.safe_load((ROOT/'deploy/dokploy/postgres.compose.yaml').read_text())
        doc['volumes']['postgres-data'].pop('external')
        self.assertTrue(v.violations(doc))
    def test_no_wrong_proxy_hops(self):
        self.doc['services']['backend']['environment']['TRUST_PROXY']='1'
        self.assertTrue(v.violations(self.doc))
    def test_runtime_has_no_migration_entrypoint(self):
        text=(ROOT/'backend/Dockerfile').read_text()
        self.assertIn('CMD ["node", "src/index.js"]',text)
        self.assertNotIn('COPY backend/scripts',text)
        self.assertIn('COPY backend/migrations ./migrations',text)
    def test_same_origin_websockets_and_long_requests(self):
        text=(ROOT/'frontend/nginx.conf').read_text()
        self.assertIn('proxy_set_header Upgrade $http_upgrade',text)
        self.assertIn('proxy_read_timeout 3600s',text)
        self.assertIn('proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for',text)
        self.assertNotIn('onrender.com',text)
    def test_no_deploy_in_active_container_workflow(self):
        text=(ROOT/'.github/workflows/container-validation.yml').read_text()
        self.assertNotIn('compose.deploy',text)
        self.assertNotIn('docker push',text)
    def test_pg18_mount_is_version_parent(self):
        text=(ROOT/'deploy/dokploy/postgres.compose.yaml').read_text()
        self.assertIn('/var/lib/postgresql',text)
        self.assertNotIn('/var/lib/postgresql/data',text)

if __name__=='__main__': unittest.main()
