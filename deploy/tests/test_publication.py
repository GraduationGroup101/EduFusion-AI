import copy,json,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
BASELINE=json.loads("{\"vercel.json\":{\"$schema\":\"https://openapi.vercel.sh/vercel.json\",\"git\":{\"deploymentEnabled\":{\"codex/phase-0-1-security-foundation\":false}}},\"backend/vercel.json\":{\"$schema\":\"https://openapi.vercel.sh/vercel.json\",\"git\":{\"deploymentEnabled\":{\"codex/phase-0-1-security-foundation\":false}}},\"frontend/vercel.json\":{\"$schema\":\"https://openapi.vercel.sh/vercel.json\",\"git\":{\"deploymentEnabled\":{\"codex/phase-0-1-security-foundation\":false}},\"rewrites\":[{\"source\":\"/(.*)\",\"destination\":\"/index.html\"}]}}")
BRANCHES=('codex/dokploy-staging-preparation','codex/phase-2-schema-safety')
class Publication(unittest.TestCase):
    def test_exact_branch_exclusion_preserves_other_configuration(self):
        for file,old in BASELINE.items():
            current=json.loads((ROOT/file).read_text())
            policy=current['git']['deploymentEnabled']
            for branch in BRANCHES: self.assertIs(policy[branch],False)
            self.assertFalse(any(value is True for value in policy.values()),'An overlapping allow rule could override the exclusion')
            expected=copy.deepcopy(old)
            for branch in BRANCHES: expected.setdefault('git',{}).setdefault('deploymentEnabled',{})[branch]=False
            self.assertEqual(current,expected,'Unrelated/main configuration changed')
if __name__=='__main__':unittest.main()
