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

def runtime(image=NEW, identifier='candidate-container'):
    return {'Id':identifier,'Image':image,
            'State':{'Running':True,'OOMKilled':False,'Health':{'Status':'healthy'}}}

def task(image=NEW, identifier='candidate-task', container='candidate-container'):
    return {'ID':identifier,'DesiredState':'running','Spec':{'ContainerSpec':{'Image':image}},
            'Status':{'State':'running','ContainerStatus':{'ContainerID':container}}}

def candidate_service():
    current=service()
    current['Spec']=release.image_only_spec(current['Spec'],NEW)
    return current

def target_policy():
    return {'enabled':True,'kind':'swarm','repository':'Org/Repo','branch':'main',
            'workflows':['ci.yml'],'service':spec()['Name'],'smoke':['fixed-smoke'],
            'user':'10001:10001'}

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

    def test_swarm_convergence_waits_for_completed_update_and_exact_task(self):
        docker=Mock();docker.service.return_value=candidate_service();docker.api.return_value=[task()]
        policy=target_policy()
        with patch.object(release,'running_runtimes',return_value=[runtime()]):
            self.assertEqual(release.converged_runtime(docker,policy,NEW)['Id'],'candidate-container')
            for state in ['updating','paused','rollback_started','rollback_completed',None]:
                with self.subTest(state=state):
                    docker.service.return_value=candidate_service()
                    docker.service.return_value['UpdateStatus']['State']=state
                    self.assertIsNone(release.converged_runtime(docker,policy,NEW))
            docker.service.return_value=candidate_service()
            wrong=task();wrong['Status']['State']='starting'
            old=task(OLD,'old-task','old-container');old['DesiredState']='shutdown'
            wrong_container=task(container='different-container')
            for tasks in [[],[wrong],[task(),old],[wrong_container],[task(OLD)]]:
                with self.subTest(tasks=tasks):
                    docker.api.return_value=tasks
                    self.assertIsNone(release.converged_runtime(docker,policy,NEW))
        recovered=service();recovered['UpdateStatus']['State']='rollback_completed'
        docker.service.return_value=recovered;docker.api.return_value=[task(OLD)]
        with patch.object(release,'running_runtimes',return_value=[runtime(OLD)]):
            self.assertIsNone(release.converged_runtime(docker,policy,OLD))
            self.assertEqual(release.converged_runtime(docker,policy,OLD,
                             allow_rollback_completed=True)['Image'],OLD)

    def test_swarm_convergence_rejects_lingering_or_wrong_image_containers(self):
        docker=Mock();docker.service.return_value=candidate_service();docker.api.return_value=[task()]
        for containers in [[],[runtime(OLD)],[runtime(),runtime(OLD,'old-container')]]:
            with self.subTest(containers=containers),patch.object(release,'running_runtimes',return_value=containers):
                self.assertIsNone(release.converged_runtime(docker,target_policy(),NEW))

    def test_explicit_cold_start_accepts_absent_status_only_with_exact_convergence(self):
        docker=Mock();docker.api.return_value=[task()]
        variants=[{}, {'UpdateStatus':None}, {'UpdateStatus':{}}, {'UpdateStatus':{'State':None}}]
        with patch.object(release,'running_runtimes',return_value=[runtime()]):
            for variant in variants:
                with self.subTest(variant=variant):
                    current=candidate_service();current.pop('UpdateStatus');current.update(variant)
                    docker.service.return_value=current
                    self.assertIsNone(release.converged_runtime(docker,target_policy(),NEW))
                    self.assertEqual(release.converged_runtime(docker,target_policy(),NEW,cold_start=True)['Image'],NEW)
            for state in ['updating','paused','rollback_started','rollback_completed']:
                docker.service.return_value['UpdateStatus']={'State':state}
                self.assertIsNone(release.converged_runtime(docker,target_policy(),NEW,cold_start=True))
            docker.service.return_value['UpdateStatus']=None
            docker.api.return_value=[task(OLD)]
            self.assertIsNone(release.converged_runtime(docker,target_policy(),NEW,cold_start=True))
            docker.api.return_value=[task(),task(OLD,'old-task','old-container')]
            self.assertIsNone(release.converged_runtime(docker,target_policy(),NEW,cold_start=True))

    def test_cold_start_health_forwards_explicit_flag_without_weakening_probe_samples(self):
        docker=Mock()
        with patch.object(release,'converged_runtime',return_value=runtime()) as converge,\
                patch.object(release.time,'monotonic',side_effect=[0,1,2,3]),\
                patch.object(release.time,'sleep'),\
                patch.object(release.subprocess,'run',return_value=Mock(returncode=0)) as probe:
            release.health_wait(docker,target_policy(),NEW,cold_start=True)
            self.assertEqual(probe.call_count,3)
            converge.assert_called_with(docker,target_policy(),NEW,allow_rollback_completed=False,cold_start=True)

    def test_health_samples_begin_only_after_swarm_convergence(self):
        with patch.object(release,'converged_runtime',side_effect=[None,runtime(),runtime(),runtime()]) as converge,\
                patch.object(release.time,'monotonic',side_effect=[0,1,2,3,4]),\
                patch.object(release.time,'sleep'),\
                patch.object(release.subprocess,'run',return_value=Mock(returncode=0)) as probe:
            self.assertEqual(release.health_wait(Mock(),target_policy(),NEW,deadline=20)['Id'],'candidate-container')
            self.assertEqual(converge.call_count,4)
            self.assertEqual(probe.call_count,3)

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

    def test_ambiguous_swarm_update_failure_verifies_or_restores_old_image(self):
        original=service();updated=copy.deepcopy(original);updated['Spec']=release.image_only_spec(original['Spec'],NEW)
        recovered=copy.deepcopy(original);recovered['UpdateStatus']['State']='rollback_completed'
        for latest,expected_updates in [(updated,2),(recovered,1)]:
            with self.subTest(latest_image=latest['Spec']['TaskTemplate']['ContainerSpec']['Image']):
                docker=Mock();docker.service.side_effect=[original,latest]
                docker.update.side_effect=[release.ReleaseDenied('docker_api_failed'),None]
                docker.image.return_value={'Id':OLD}
                policy={'service':original['Spec']['Name'],'pin_writer':['pin','lecture']}
                with tempfile.TemporaryDirectory() as directory,\
                        patch.object(release,'health_wait',return_value=runtime(OLD)) as health,\
                        patch.object(release,'command') as command:
                    with self.assertRaisesRegex(release.ReleaseDenied,'candidate_failed_rollback_verified'):
                        release.promote_swarm(docker,policy,NEW,SHA,{'spec_digest':release.spec_digest(original['Spec'])},Path(directory),fresh_check=lambda:None)
                    self.assertEqual(docker.update.call_count,expected_updates)
                    if expected_updates==2:self.assertEqual(docker.update.call_args.args[1],original['Spec'])
                    health.assert_called_once_with(docker,policy,OLD,allow_rollback_completed=True)
                    command.assert_called_once_with(['pin','lecture',OLD],timeout=20)
                    self.assertEqual(json.loads((Path(directory)/'failure.json').read_text())['restored_image'],OLD)

    def test_failed_candidate_refuses_rollback_over_operator_third_image(self):
        original=service();updated=copy.deepcopy(original);updated['Spec']=release.image_only_spec(original['Spec'],NEW)
        third=copy.deepcopy(updated);third['Spec']['TaskTemplate']['ContainerSpec']['Image']='sha256:'+'c'*64
        self.assertEqual(release.spec_digest(third['Spec']),release.spec_digest(updated['Spec']))
        docker=Mock();docker.service.side_effect=[original,updated,third]
        with tempfile.TemporaryDirectory() as directory,\
                patch.object(release,'health_wait',side_effect=release.ReleaseDenied('bad health')) as health,\
                patch.object(release,'command') as command:
            with self.assertRaisesRegex(release.ReleaseDenied,'rollback_blocked_configuration_drift'):
                release.promote_swarm(docker,{'service':original['Spec']['Name']},NEW,SHA,{'spec_digest':release.spec_digest(original['Spec'])},Path(directory),fresh_check=lambda:None)
            self.assertEqual(docker.update.call_count,1)
            health.assert_called_once_with(docker,{'service':original['Spec']['Name']},NEW)
            command.assert_not_called()

    def test_compose_fingerprint_ignores_only_one_exact_application_image(self):
        original='services:\n  mongo:\n    image: mongo@sha256:keep\n  chatbot:\n    image: '+OLD+'\n'
        new=original.replace(OLD,NEW)
        self.assertEqual(release.compose_digest(original,OLD),release.compose_digest(new,NEW))
        with self.assertRaises(release.ReleaseDenied):release.compose_digest(original+OLD,OLD)
        self.assertNotEqual(release.compose_digest(original,OLD),release.compose_digest(new.replace('mongo@sha256:keep','mongo:changed'),NEW))

    def test_unchanged_sha_revalidates_runtime_and_baseline_without_mutation(self):
        with tempfile.TemporaryDirectory() as directory:
            state=Path(directory)/'state';state.mkdir();baselines=Path(directory)/'baselines';baselines.mkdir()
            (state/'example-accepted.json').write_text(json.dumps({'commit':SHA,'image':NEW}))
            (baselines/'example.json').write_text(json.dumps({'spec_digest':release.spec_digest(spec())}))
            config={'token_broker':['broker'],'state_directory':str(state),'baseline_directory':str(baselines)}
            docker=Mock();docker.service.return_value=candidate_service()
            docker.image.return_value={'Id':NEW,'Config':{'Labels':{'org.opencontainers.image.revision':SHA},'User':'10001:10001'}}
            with patch.object(release,'command',return_value='synthetic-token') as command,\
                    patch.object(release,'GitHub') as github,patch.object(release,'Docker',return_value=docker),\
                    patch.object(release,'root_owned',side_effect=Path),\
                    patch.object(release,'health_wait',return_value=runtime()) as health,\
                    patch.object(release.subprocess,'run') as build,\
                    patch.object(release,'ci_ready',side_effect=AssertionError('accepted SHA already passed CI')):
                github.return_value.branch_sha.return_value=SHA
                result=release.process_target('example',target_policy(),config)
                self.assertEqual(result['status'],'unchanged')
                self.assertTrue(result['runtime_and_baseline_verified'])
                health.assert_called_once_with(docker,target_policy(),NEW,deadline=15)
                docker.update.assert_not_called();build.assert_not_called()
                github.return_value.archive.assert_not_called()
                command.assert_called_once_with(['broker','Org/Repo'],timeout=30)
                self.assertFalse((state/'attempts').exists())

    def test_unchanged_sha_refuses_image_or_configuration_drift_without_deploy(self):
        baseline={'spec_digest':release.spec_digest(spec())}
        for changed in ['image','settings','after_health']:
            with self.subTest(changed=changed):
                current=candidate_service();drift=copy.deepcopy(current)
                if changed=='image':drift['Spec']['TaskTemplate']['ContainerSpec']['Image']=OLD
                else:drift['Spec']['TaskTemplate']['ContainerSpec']['Env']=['operator-change']
                docker=Mock();docker.service.side_effect=[current,drift] if changed=='after_health' else [drift]
                docker.image.return_value={'Id':NEW,'Config':{'Labels':{'org.opencontainers.image.revision':SHA},'User':'10001:10001'}}
                with patch.object(release,'health_wait',return_value=runtime()),patch.object(release,'command') as command:
                    with self.assertRaises(release.ReleaseDenied):
                        release.verify_accepted_runtime(docker,target_policy(),NEW,SHA,baseline)
                    docker.update.assert_not_called();command.assert_not_called()

    def test_initial_pending_ci_waits_without_build_or_attempt_but_final_check_denies(self):
        with tempfile.TemporaryDirectory() as directory,\
                patch.object(release,'command',return_value='synthetic-token'),\
                patch.object(release,'GitHub') as github,patch.object(release,'Docker') as docker,\
                patch.object(release.subprocess,'run') as build:
            github.return_value.branch_sha.return_value=SHA
            github.return_value.json.return_value={'workflow_runs':[ci(status='in_progress',conclusion=None)]}
            config={'token_broker':['broker'],'state_directory':directory}
            result=release.process_target('waiting',target_policy(),config)
            self.assertEqual(result,{'target':'waiting','status':'waiting_for_ci','commit':SHA})
            self.assertFalse((Path(directory)/'attempts').exists())
            docker.assert_not_called();build.assert_not_called()
            with self.assertRaisesRegex(release.ReleaseDenied,'exact_main_commit_ci_not_successful'):
                release.check_ci(github.return_value,target_policy(),SHA)

    def test_main_continues_independent_targets_after_ci_wait(self):
        import stat
        import sys
        fcntl=Mock(LOCK_EX=2,LOCK_NB=4);policy={'global_lock':'unused','targets':{'waiting':{},'eligible':{}}}
        with patch.object(sys,'argv',['guarded_release.py']),patch.dict(sys.modules,{'fcntl':fcntl}),\
                patch.object(release.os,'geteuid',return_value=0,create=True),\
                patch.object(release.os,'O_NOFOLLOW',0,create=True),patch.object(release.os,'umask'),\
                patch.object(release.os,'open',return_value=10),\
                patch.object(release.os,'fstat',return_value=Mock(st_uid=0,st_mode=stat.S_IFREG)),\
                patch.object(release,'load_policy',return_value=policy),\
                patch.object(release,'process_target',side_effect=[{'status':'waiting_for_ci'},{'status':'accepted'}]) as process,\
                patch('builtins.print'):
            release.main()
            self.assertEqual([call.args[0] for call in process.call_args_list],['waiting','eligible'])


if __name__=='__main__':unittest.main()
