"""Offline Dokploy metadata identity and disabled Lecture lifecycle checks."""
import copy
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import dokploy_pin as pin
import guarded_release as release


def chatbot_row():
    return {'composeId': 'jBXk-hWJ9sow4xszaY6-7',
            'appName': 'compose-input-back-end-panel-8hwwp1',
            'environmentId': 'ylmrCXOUvkbitlrxXyxv3', 'autoDeploy': False,
            'composeStatus': 'done'}


class PinBindingTests(unittest.TestCase):
    def test_chatbot_accepts_exact_dokploy_compose_identity_and_disabled_native_deploy(self):
        pin.validate_staging_identity('chatbot', chatbot_row())
        policy=json.loads((Path(__file__).parent/'policy.review.json').read_text())
        # The Compose record appName and the running container are distinct identities.
        self.assertEqual(policy['targets']['chatbot']['container'], 'edufusion-staging-chatbot')
        self.assertNotEqual(policy['targets']['chatbot']['container'], chatbot_row()['appName'])

    def test_chatbot_rejects_container_name_as_metadata_identity_or_changed_guards(self):
        changes=[{'composeId': 'different-compose'},
                 {'appName': 'edufusion-staging-chatbot'},
                 {'environmentId': 'production'}, {'autoDeploy': True}, {'autoDeploy': None}]
        for change in changes:
            with self.subTest(change=change):
                row=chatbot_row();row.update(change)
                with self.assertRaisesRegex(RuntimeError, 'dokploy_staging_identity_or_guard_changed'):
                    pin.validate_staging_identity('chatbot', row)

    def test_other_target_identity_bindings_are_preserved(self):
        for name,(identity,app) in pin.TARGETS.items():
            if name=='chatbot': continue
            with self.subTest(name=name):
                row={'applicationId':identity,'appName':app,'environmentId':pin.ENV,'autoDeploy':False}
                pin.validate_staging_identity(name,row)
                row['applicationId']='different-application'
                with self.assertRaisesRegex(RuntimeError, 'dokploy_staging_identity_or_guard_changed'):
                    pin.validate_staging_identity(name,row)

    def test_lecture_cannot_enable_without_snapshot_lifecycle_even_after_legacy_gate(self):
        original=json.loads((Path(__file__).parent/'policy.review.json').read_text())
        for marker in [True,False]:
            with self.subTest(lecture_marker=marker),tempfile.TemporaryDirectory() as temporary:
                policy=copy.deepcopy(original)
                policy['targets']['lecture'].update(enabled=True,legacy_connections_safe=True,lecture=marker)
                policy['targets']['lecture'].pop('snapshot_adapter',None)
                path=Path(temporary)/'policy.json';path.write_text(json.dumps(policy))
                with patch.object(release,'root_owned',side_effect=Path):
                    with self.assertRaisesRegex(release.ReleaseDenied,'lecture_snapshot_lifecycle_unavailable'):
                        release.load_policy(path)

    def test_eligible_four_load_with_lecture_disabled(self):
        policy=json.loads((Path(__file__).parent/'policy.review.json').read_text())
        for name in ['edupredict','quiz','backend','frontend']:
            policy['targets'][name].update(enabled=True,legacy_connections_safe=True)
        with tempfile.TemporaryDirectory() as temporary:
            path=Path(temporary)/'policy.json';path.write_text(json.dumps(policy))
            with patch.object(release,'root_owned',side_effect=Path):
                self.assertEqual(release.load_policy(path),policy)


if __name__=='__main__': unittest.main()
