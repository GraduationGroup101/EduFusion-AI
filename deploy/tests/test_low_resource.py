import importlib.util, unittest
from pathlib import Path
import yaml
ROOT=Path(__file__).resolve().parents[2]
PROFILE=ROOT/'deploy/dokploy/low-resource'
spec=importlib.util.spec_from_file_location('preparation',ROOT/'deploy/scripts/validate_preparation.py')
v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)

class LowResourceTests(unittest.TestCase):
    def test_all_units_keep_private_state_and_explicit_configuration(self):
        files=[]
        for file in PROFILE.glob('*.compose.yaml'):
            doc=yaml.safe_load(file.read_text()); files.append(file)
            self.assertEqual(v.violations(doc),[],file.name)
            for service in doc['services'].values():
                self.assertNotIn('build',service)
                self.assertEqual(service['mem_limit'],service['memswap_limit'])
            template=file.with_name(file.name.replace('.compose.yaml','.env.example'))
            import re
            names=set(re.findall(r'\$\{([A-Z0-9_]+)',file.read_text()))
            self.assertEqual(names,{x.split('=',1)[0] for x in template.read_text().splitlines() if x and not x.startswith('#')})
        self.assertEqual(len(files),10)
    def test_memory_sum_and_reserved_host_budget(self):
        values=[]
        for file in PROFILE.glob('*.compose.yaml'):
            for service in yaml.safe_load(file.read_text())['services'].values():
                self.assertTrue(service['mem_limit'].endswith('m'))
                values.append(int(service['mem_limit'][:-1]))
        self.assertEqual(sum(values),5632)
        self.assertGreaterEqual(8192-sum(values),2048)
    def test_one_active_lecture_and_rag(self):
        lecture=yaml.safe_load((PROFILE/'lecture.compose.yaml').read_text())['services']['lecture']
        self.assertEqual(lecture['environment']['JOB_MAX_ACTIVE'],'1')
        self.assertEqual(lecture['environment']['VISUAL_NOTES_AUTO_INIT_SCHEMA'],'false')
        chat=yaml.safe_load((PROFILE/'chatbot.compose.yaml').read_text())['services']['chatbot']
        self.assertEqual(chat['environment']['RAG_MAX_INFLIGHT'],'1')
    def test_heavy_routes_use_private_admission(self):
        env=yaml.safe_load((PROFILE/'backend.compose.yaml').read_text())['services']['backend']['environment']
        self.assertEqual(env['QUESTION_GENERATOR_API_URL'],'http://admission:10000')
        self.assertEqual(env['LECTURESCRIBE_API_URL'],'http://admission:11000')
    def test_proxy_cannot_generate_credentials_or_disable_features(self):
        text=(ROOT/'deploy/admission/nginx.conf').read_text()
        self.assertIn('limit_conn_zone $heavy_request_key zone=heavy:1m',text)
        self.assertEqual(text.count('limit_conn heavy 1;'),2)
        self.assertNotIn('proxy_set_header X-Service',text)
        self.assertNotIn('proxy_set_header X-Gateway',text)
        self.assertNotIn('proxy_set_header Authorization',text)
        self.assertNotIn('return 200',text.split('location / {')[1].split('}')[0])
    def test_no_workers_or_models_added(self):
        self.assertFalse(list(PROFILE.glob('*worker*.compose.yaml')))
        env=yaml.safe_load((PROFILE/'backend.compose.yaml').read_text())['services']['backend']['environment']
        self.assertEqual(env['LECTURE_STUDY_ENABLED'],'false')
        self.assertFalse(list(PROFILE.glob('*ollama*')))
if __name__=='__main__':unittest.main()
