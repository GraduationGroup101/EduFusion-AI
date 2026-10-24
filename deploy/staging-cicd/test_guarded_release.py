import copy
import io
import json
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import guarded_release as release

SHA='1'*40
OLD='sha256:'+'a'*64
NEW='sha256:'+'b'*64

def spec():
    return {'Name':'edufusion-staginglecture-o3not2','Mode':{'Replicated':{'Replicas':1}},
      'TaskTemplate':{'ContainerSpec':{'Image':OLD,'Env':['SYNTHETIC_SECRET=never-printed'],
        'User':'10001:10001','ReadOnly':True,'CapabilityDrop':['ALL'],
        'Privileges':{'NoNewPrivileges':True},'Mounts':[{'Type':'volume','Source':'keep-volume','Target':'/data'}]},
        'Networks':[{'Target':'keep-network'}],'Resources':{'Limits':{'MemoryBytes':805306368}}},
        'UpdateConfig':{'Order':'stop-first','Parallelism':1}}

def service():
    return {'ID':'synthetic-id','Version':{'Index':7},'Spec':spec(),'UpdateStatus':{'State':'completed'}}

def ci(number=1,attempt=1,**changes):
    result={'head_repository':{'full_name':'Org/Repo'},'head_sha':SHA,'head_branch':'main',
        'path':'.github/workflows/ci.yml','event':'push','run_number':number,'run_attempt':attempt,
        'status':'completed','conclusion':'success'}
    result.update(changes)
    return result

def archive(entries):
    stream=io.BytesIO()
    with tarfile.open(fileobj=stream,mode='w:gz') as tar:
        for name,kind,body in entries:
            info=tarfile.TarInfo(name); info.type=kind
            if kind==tarfile.REGTYPE:
                info.size=len(body);tar.addfile(info,io.BytesIO(body))
            else:
                info.linkname='/etc/shadow';tar.addfile(info)
    return stream.getvalue()


class ReleaseTests(unittest.TestCase):
    def test_main_ci_requires_exact_repo_sha_path_event_and_latest_attempt(self):
        args=('Org/Repo',SHA,'main','.github/workflows/ci.yml')
        self.assertTrue(release.trusted_ci([ci()],*args))
        for mismatch in ({'head_sha':'2'*40},{'head_branch':'codex/review'},
                         {'head_repository':{'full_name':'attacker/Repo'}},
                         {'event':'pull_request'},{'path':'.github/workflows/fake.yml'},
                         {'conclusion':'failure'},{'status':'in_progress'}):
            self.assertFalse(release.trusted_ci([ci(**mismatch)],*args))
        self.assertFalse(release.trusted_ci([ci(),ci(attempt=2,conclusion='failure')],*args))
        self.assertFalse(release.trusted_ci([ci(),ci(number=2,status='in_progress')],*args))

    def test_image_promotion_preserves_every_other_spec_field(self):
        old=spec(); expected=copy.deepcopy(old);expected['TaskTemplate']['ContainerSpec']['Image']=NEW
        new=release.image_only_spec(old,NEW)
        self.assertEqual(new,expected);self.assertEqual(old,spec())
        self.assertEqual(release.spec_digest(old),release.spec_digest(new))
        changed=copy.deepcopy(old);changed['TaskTemplate']['ContainerSpec']['Env']=['changed']
        self.assertNotEqual(release.spec_digest(changed),release.spec_digest(old))
        with self.assertRaises(release.ReleaseDenied):release.image_only_spec(old,'image:latest')

    def test_archive_rejects_path_traversal_links_duplicate_and_multiple_roots(self):
        malicious=[ [('root/../escape',tarfile.REGTYPE,b'x')],
                    [('/absolute',tarfile.REGTYPE,b'x')],
                    [('root/link',tarfile.SYMTYPE,b'')],
                    [('root/link',tarfile.LNKTYPE,b'')],
                    [('root/a',tarfile.REGTYPE,b'x'),('root/a',tarfile.REGTYPE,b'y')],
                    [('one/a',tarfile.REGTYPE,b'x'),('two/a',tarfile.REGTYPE,b'y')]]
        for entries in malicious:
            with self.subTest(entries=entries),tempfile.TemporaryDirectory() as directory:
                with self.assertRaises(release.ReleaseDenied):release.extract_archive(archive(entries),directory)

    def test_archive_bounded_extraction_preserves_content(self):
        with tempfile.TemporaryDirectory() as directory:
            release.extract_archive(archive([('root/app/main.py',tarfile.REGTYPE,b'print(42)')]),directory)
            self.assertEqual((Path(directory)/'app/main.py').read_bytes(),b'print(42)')
        with tempfile.TemporaryDirectory() as directory,patch.object(release,'MAX_EXPANDED',1):
            with self.assertRaises(release.ReleaseDenied):release.extract_archive(archive([('root/a',tarfile.REGTYPE,b'xx')]),directory)

    @unittest.skipIf(__import__("os").name == "nt", "POSIX mode bits require the Linux deployment runtime")
    def test_build_context_directories_are_nonroot_traversable_under_private_umask(self):
        import os
        with tempfile.TemporaryDirectory() as directory:
            previous = os.umask(0o077)
            try:
                release.extract_archive(archive([('root/backend/src/lib/helper.js',tarfile.REGTYPE,b'exports.ok=true')]),directory)
            finally:
                os.umask(previous)
            for name in ['backend','backend/src','backend/src/lib']:
                self.assertEqual((Path(directory)/name).stat().st_mode & 0o777,0o755)
            self.assertEqual((Path(directory)/'backend/src/lib/helper.js').stat().st_mode & 0o777,0o644)

    def test_service_policy_denies_production_replicas_drift_and_concurrent_update(self):
        current=service(); policy={'service':current['Spec']['Name']};baseline={'spec_digest':release.spec_digest(current['Spec'])}
        release.validate_service(current,policy,baseline)
        for change in ['name','replicas','env','updating']:
            item=copy.deepcopy(current)
            if change=='name':item['Spec']['Name']='production-backend'
            if change=='replicas':item['Spec']['Mode']['Replicated']['Replicas']=0
            if change=='env':item['Spec']['TaskTemplate']['ContainerSpec']['Env']=['changed']
            if change=='updating':item['UpdateStatus']['State']='updating'
            with self.assertRaises(release.ReleaseDenied):release.validate_service(item,policy,baseline)

    def test_image_revision_user_and_mutable_reference_rejection(self):
        image={'Config':{'Labels':{'org.opencontainers.image.revision':SHA},'User':'10001:10001'}}
        release.image_provenance(image,{'user':'10001:10001'},SHA)
        for user in ['','root','0','0:10001']:
            image['Config']['User']=user
            with self.assertRaises(release.ReleaseDenied):release.image_provenance(image,{},SHA)

    def test_failed_swarm_smoke_restores_exact_original_spec_and_saved_pin(self):
        original=service(); updated=copy.deepcopy(original)
        updated['Spec']=release.image_only_spec(original['Spec'],NEW)
        docker=Mock();docker.service.side_effect=[original,updated,updated]
        docker.image.return_value={'Id':OLD}
        policy={'service':original['Spec']['Name'],'pin_writer':['pin','lecture']}
        with tempfile.TemporaryDirectory() as directory,patch.object(release,'health_wait',side_effect=[release.ReleaseDenied('bad health'),{}]),patch.object(release,'command') as command:
            with self.assertRaisesRegex(release.ReleaseDenied,'candidate_failed_rollback_verified'):
                release.promote_swarm(docker,policy,NEW,SHA,{'spec_digest':release.spec_digest(original['Spec'])},Path(directory),fresh_check=lambda:None)
            self.assertEqual(docker.update.call_args_list[0].args[1],updated['Spec'])
            self.assertEqual(docker.update.call_args_list[1].args[1],original['Spec'])
            command.assert_called_once_with(['pin','lecture',OLD],timeout=20)
            self.assertEqual(json.loads((Path(directory)/'failure.json').read_text())['status'],'candidate_failed_rollback_verified')

    def test_failed_swarm_smoke_refuses_overwriting_operator_drift(self):
        original=service();updated=copy.deepcopy(original);updated['Spec']=release.image_only_spec(original['Spec'],NEW)
        drift=copy.deepcopy(updated);drift['Spec']['TaskTemplate']['ContainerSpec']['Env']=['operator-change']
        docker=Mock();docker.service.side_effect=[original,updated,drift]
        with tempfile.TemporaryDirectory() as directory,patch.object(release,'health_wait',side_effect=release.ReleaseDenied('bad')):
            with self.assertRaisesRegex(release.ReleaseDenied,'rollback_blocked_configuration_drift'):
                release.promote_swarm(docker,{'service':original['Spec']['Name']},NEW,SHA,{'spec_digest':release.spec_digest(original['Spec'])},Path(directory),fresh_check=lambda:None)
            self.assertEqual(docker.update.call_count,1)

    def test_compose_fingerprint_ignores_only_one_exact_application_image(self):
        original='services:\n  mongo:\n    image: mongo@sha256:keep\n  chatbot:\n    image: '+OLD+'\n'
        new=original.replace(OLD,NEW)
        self.assertEqual(release.compose_digest(original,OLD),release.compose_digest(new,NEW))
        with self.assertRaises(release.ReleaseDenied):release.compose_digest(original+OLD,OLD)
        self.assertNotEqual(release.compose_digest(original,OLD),release.compose_digest(new.replace('mongo@sha256:keep','mongo:changed'),NEW))


if __name__=='__main__':unittest.main()
