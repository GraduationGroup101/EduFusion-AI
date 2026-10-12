"""Dormant release design only; synthetic GitHub responses and no network."""
import io,json,os,runpy,unittest
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2]
SHA='a'*40
WORKFLOWS=['ci.yml','container-validation.yml','schema-safety.yml']
class ReleaseGate(unittest.TestCase):
    def run_gate(self,change=None):
        calls=[]
        def response(request,**kwargs):
            name=request.full_url.split('/workflows/')[1].split('/')[0]
            calls.append(name)
            run={'head_repository':{'full_name':'fixture/edufusion'},'head_sha':SHA,'event':'push','run_number':10,'conclusion':'success'}
            runs=[run]
            if name=='schema-safety.yml' and change: runs=change(run)
            return io.BytesIO(json.dumps({'workflow_runs':runs}).encode())
        with patch.dict(os.environ,{'GITHUB_REPOSITORY':'fixture/edufusion','RELEASE_SHA':SHA,'GH_TOKEN':'synthetic-fixture-only'},clear=True),patch('urllib.request.urlopen',side_effect=response):
            runpy.run_path(str(ROOT/'deploy/scripts/check_release_ci.py'),run_name='__main__')
        return calls
    def test_requires_all_three_workflows(self):self.assertEqual(self.run_gate(),WORKFLOWS)
    def test_missing_schema_run_fails(self):
        with self.assertRaisesRegex(SystemExit,'schema-safety.yml'):self.run_gate(lambda run:[])
    def test_failed_schema_run_fails(self):
        with self.assertRaisesRegex(SystemExit,'schema-safety.yml'):self.run_gate(lambda run:[dict(run,conclusion='failure')])
    def test_wrong_sha_or_pr_only_or_foreign_repo_fails(self):
        for delta in ({'head_sha':'b'*40},{'event':'pull_request'},{'head_repository':{'full_name':'foreign/fork'}}):
            with self.subTest(delta=delta),self.assertRaisesRegex(SystemExit,'schema-safety.yml'):
                self.run_gate(lambda run:[dict(run,**delta)])
    def test_newer_failed_run_cannot_be_hidden_by_older_success(self):
        with self.assertRaisesRegex(SystemExit,'schema-safety.yml'):
            self.run_gate(lambda run:[run,dict(run,run_number=11,conclusion='failure')])
if __name__=='__main__':unittest.main()
