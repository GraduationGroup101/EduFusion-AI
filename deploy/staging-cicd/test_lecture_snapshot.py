"""Offline state-machine, data-custody and isolation checks; no Docker daemon."""
import copy
import json
import os
from pathlib import Path
import signal
import stat
import tempfile
import unittest
from unittest.mock import Mock, patch

import guarded_release as release
import lecture_snapshot as lecture

SHA='1'*40
OLD='sha256:'+'a'*64
NEW='sha256:'+'b'*64
THIRD='sha256:'+'c'*64


def service():
    return {'ID':'lecture-service-id','Version':{'Index':1},'UpdateStatus':{'State':'completed'},
            'Spec':{'Name':lecture.SERVICE,'Mode':{'Replicated':{'Replicas':1}},
                    'TaskTemplate':{'ContainerSpec':{'Image':OLD,'User':'10001:10001',
                        'ReadOnly':True,'CapabilityDrop':['ALL'],'Privileges':{'NoNewPrivileges':True},
                        'Env':['LECTURESCRIBE_DATA_DIR='+lecture.DATA,'SYNTHETIC_SECRET=do-not-print'],
                        'Mounts':[{'Type':'volume','Source':lecture.VOLUME,'Target':lecture.DATA}]},
                        'Networks':[{'Target':'private-network-id'}]},
                    'UpdateConfig':{'Order':'stop-first','Parallelism':1},'EndpointSpec':{'Mode':'vip'}}}


def policy():
    return {'kind':'swarm','lecture':True,'user':'10001:10001','service':lecture.SERVICE,
            'snapshot_adapter':lecture.ADAPTER,'smoke':['fixed-probe'],'pin_writer':['pin','lecture']}


def status(draining=False, active=0):
    return {'drain_supported':True,'draining':draining,'active_jobs':active,'queued_jobs':active,
            'running_jobs':0,'pending_callbacks':0,'callback_deliveries':0}


REAL_VERIFY_MARKER=lecture.verify_marker
def portable_verify_marker(path,value,ops):
    # The deployment is Linux/root. Windows has no POSIX owner/mode semantics;
    # emulate that metadata while still running the actual safe fd/JSON check.
    if os.name=='nt' or os.geteuid()!=0:
        with patch.object(lecture.os,'fstat',return_value=Mock(st_uid=0,st_mode=stat.S_IFREG|0o600)):
            return REAL_VERIFY_MARKER(path,value,ops)
    return REAL_VERIFY_MARKER(path,value,ops)


class FakeDocker:
    def __init__(self):
        self.current=service();self.updates=[];self.fail_update_after_apply=None
    def service(self,name): return copy.deepcopy(self.current)
    def image(self,image): return {'Id':image}
    def update(self,current,spec):
        self.updates.append(copy.deepcopy(spec));self.current['Spec']=copy.deepcopy(spec)
        self.current['Version']['Index']+=1
        if len(self.updates)==self.fail_update_after_apply: raise release.ReleaseDenied('ambiguous_update_failure')


class LectureSnapshotTests(unittest.TestCase):
    def execute(self,docker,directory,*,health=None,snapshot_error=None,compatibility=None,drain_error=None,
                receipt_error=False,after_unlink=False):
        root=Path(directory);source=root/'live';source.mkdir()
        receipts=root/'receipts';receipts.mkdir()
        archive=root/'archive.tar';archive.write_bytes(b'synthetic-archive')
        snapshots=[]
        real_private_json=release.private_json
        real_remove_marker=lecture.remove_marker
        unlink_interrupted=False
        def save(path,value,**kwargs):
            if receipt_error and Path(path).name=='receipt.json':
                self.assertTrue((source/lecture.MARKER).exists())
                raise OSError('injected receipt write failure')
            return real_private_json(path,value,**kwargs)
        def remove(*args,**kwargs):
            nonlocal unlink_interrupted
            result=real_remove_marker(*args,**kwargs)
            if after_unlink and not unlink_interrupted:
                unlink_interrupted=True
                raise KeyboardInterrupt()
            return result
        def snapshot(*args,**kwargs):
            snapshots.append(kwargs['require_idle'])
            if snapshot_error: raise snapshot_error
            return archive,{'sha256':'synthetic-hash'}
        patches=[patch.object(lecture,'checked_volume',return_value=source),
                 patch.object(lecture,'volume_writers',return_value=[{'Labels':{'com.docker.swarm.service.id':'lecture-service-id'}}]),
                 patch.object(lecture,'drain_status',side_effect=[status(),status(True)]),
                 patch.object(lecture,'drain',side_effect=drain_error),
                 patch.object(lecture,'wait_stopped'),patch.object(lecture,'take_snapshot',side_effect=snapshot),
                 patch.object(lecture,'compatibility',side_effect=compatibility),
                 patch.object(release,'health_wait',side_effect=health or (lambda *a,**k:{'Id':'runtime'})),
                 patch.object(release,'command'),patch.object(lecture,'verify_marker',side_effect=portable_verify_marker),
                 patch.object(release,'private_json',side_effect=save),patch.object(lecture,'remove_marker',side_effect=remove)]
        from contextlib import ExitStack
        with ExitStack() as stack:
            mocks=[stack.enter_context(item) for item in patches]
            try:
                lecture.promote_lecture(docker,policy(),NEW,SHA,{'spec_digest':release.spec_digest(service()['Spec'])},receipts,fresh_check=lambda:None,ops=release)
            except BaseException as error:
                return error,receipts,source,snapshots,mocks
        return None,receipts,source,snapshots,mocks

    def test_success_stops_snapshots_checks_two_readers_then_restores_one_writer(self):
        docker=FakeDocker()
        with tempfile.TemporaryDirectory() as directory:
            error,receipts,source,snapshots,mocks=self.execute(docker,directory)
            self.assertIsNone(error)
            self.assertEqual(docker.updates,[lecture.stopped_spec(service()['Spec']),release.image_only_spec(service()['Spec'],NEW)])
            self.assertEqual(snapshots,[True])
            self.assertEqual([c.args[3] for c in mocks[6].call_args_list],[OLD,NEW])
            mocks[7].assert_called_once_with(docker,policy(),NEW,cold_start=True)
            self.assertFalse((source/lecture.MARKER).exists())
            saved=json.loads((receipts/'receipt.json').read_text())
            self.assertEqual(saved['image'],NEW);self.assertFalse(saved['live_data_restored'])
            self.assertEqual(json.loads((receipts/'previous-service.json').read_text()),service())

    def test_snapshot_failure_restores_old_full_spec_and_removes_only_owned_marker(self):
        docker=FakeDocker()
        with tempfile.TemporaryDirectory() as directory:
            error,receipts,source,_,mocks=self.execute(docker,directory,snapshot_error=RuntimeError('backup failed'))
            self.assertEqual(str(error),'candidate_failed_rollback_verified')
            self.assertEqual(docker.current['Spec'],service()['Spec'])
            self.assertEqual(len(docker.updates),2)
            self.assertFalse((source/lecture.MARKER).exists())
            mocks[6].assert_not_called()

    def test_ambiguous_stop_response_and_keyboard_interrupt_restore_old_service(self):
        for interrupted in [False,True]:
            with self.subTest(interrupted=interrupted),tempfile.TemporaryDirectory() as directory:
                docker=FakeDocker();docker.fail_update_after_apply=1 if not interrupted else None
                error,_,source,_,_=self.execute(docker,directory,drain_error=KeyboardInterrupt() if interrupted else None)
                self.assertEqual(str(error),'candidate_failed_rollback_verified')
                self.assertEqual(docker.current['Spec'],service()['Spec'])
                self.assertFalse((source/lecture.MARKER).exists())

    def test_candidate_failure_checks_current_data_without_restoring_prior_snapshot(self):
        docker=FakeDocker();calls=[]
        def health(*args,**kwargs):
            calls.append((args[2],kwargs))
            if args[2]==NEW: raise release.ReleaseDenied('bad candidate')
            return {'Id':'old-runtime'}
        with tempfile.TemporaryDirectory() as directory:
            error,receipts,source,snapshots,mocks=self.execute(docker,directory,health=health)
            self.assertEqual(str(error),'candidate_failed_rollback_verified')
            self.assertEqual(snapshots,[True,False])
            self.assertEqual(calls,[(NEW,{'cold_start':True}),
                                   (OLD,{'allow_rollback_completed':True,'cold_start':True})])
            self.assertEqual([c.args[3] for c in mocks[6].call_args_list],[OLD,NEW,OLD])
            self.assertEqual([s['Mode']['Replicated']['Replicas'] for s in docker.updates],[0,1,0,1])
            self.assertEqual(docker.current['Spec'],service()['Spec'])
            self.assertFalse((source/lecture.MARKER).exists())
            self.assertFalse(json.loads((receipts/'failure.json').read_text())['live_data_restored'])

    def test_third_image_or_unrelated_drift_refuses_overwrite_and_keeps_barrier(self):
        for kind in ['third-image','environment']:
            with self.subTest(kind=kind),tempfile.TemporaryDirectory() as directory:
                docker=FakeDocker()
                def health(*args,**kwargs):
                    if kind=='third-image':docker.current['Spec']['TaskTemplate']['ContainerSpec']['Image']=THIRD
                    else:docker.current['Spec']['TaskTemplate']['ContainerSpec']['Env'].append('OPERATOR=change')
                    raise release.ReleaseDenied('candidate failed')
                error,receipts,source,_,_=self.execute(docker,directory,health=health)
                self.assertEqual(str(error),'rollback_blocked_configuration_drift')
                self.assertEqual(len(docker.updates),2)
                self.assertTrue((source/lecture.MARKER).exists())

    def test_missing_drain_api_fails_before_marker_or_service_mutation(self):
        docker=FakeDocker()
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            with patch.object(lecture,'checked_volume',return_value=root),\
                    patch.object(lecture,'volume_writers',return_value=[{'Labels':{'com.docker.swarm.service.id':'lecture-service-id'}}]),\
                    patch.object(lecture,'drain_status',side_effect=release.ReleaseDenied('lecture_drain_api_unavailable')):
                with self.assertRaisesRegex(release.ReleaseDenied,'lecture_drain_api_unavailable'):
                    lecture.promote_lecture(docker,policy(),NEW,SHA,{'spec_digest':release.spec_digest(service()['Spec'])},root,fresh_check=lambda:None,ops=release)
            self.assertEqual(docker.updates,[]);self.assertFalse((root/lecture.MARKER).exists())

    def test_receipt_failure_recovers_while_barrier_still_blocks_new_work(self):
        docker=FakeDocker()
        with tempfile.TemporaryDirectory() as directory:
            error,_,source,snapshots,_=self.execute(docker,directory,receipt_error=True)
            self.assertEqual(str(error),'candidate_failed_rollback_verified')
            self.assertEqual(docker.current['Spec'],service()['Spec'])
            self.assertEqual(snapshots,[True,False]);self.assertFalse((source/lecture.MARKER).exists())

    def test_signal_after_admission_release_never_stops_committed_candidate(self):
        docker=FakeDocker()
        with tempfile.TemporaryDirectory() as directory:
            error,receipts,source,snapshots,_=self.execute(docker,directory,after_unlink=True)
            self.assertIsNone(error);self.assertEqual(len(docker.updates),2)
            self.assertEqual(docker.current['Spec']['TaskTemplate']['ContainerSpec']['Image'],NEW)
            self.assertEqual(snapshots,[True]);self.assertFalse((source/lecture.MARKER).exists())
            self.assertEqual(json.loads((receipts/'receipt.json').read_text())['status'],'accepted')

    def test_foreign_or_missing_marker_blocks_candidate_recovery_before_any_stop(self):
        for missing in [False,True]:
            with self.subTest(missing=missing),tempfile.TemporaryDirectory() as directory:
                docker=FakeDocker()
                def health(*args,**kwargs):
                    marker=Path(directory)/'live'/lecture.MARKER
                    if missing:marker.unlink()
                    else:marker.write_text('{"operator":"different-barrier"}')
                    raise release.ReleaseDenied('candidate failed')
                error,receipts,_,_,_=self.execute(docker,directory,health=health)
                self.assertEqual(str(error),'rollback_blocked_drain_marker_drift')
                self.assertEqual(len(docker.updates),2)
                self.assertEqual(json.loads((receipts/'failure.json').read_text())['status'],'rollback_blocked_drain_marker_drift')

    def test_atomic_marker_publication_survives_interrupt_on_either_side_of_link(self):
        for after_link in [False,True]:
            with self.subTest(after_link=after_link),tempfile.TemporaryDirectory() as directory:
                marker=Path(directory)/lecture.MARKER;value={'release_id':'synthetic'}
                real_link=os.link;real_save=release.private_json
                def save(*args,**kwargs):
                    real_save(*args,**kwargs)
                    if not after_link:raise KeyboardInterrupt()
                def link(*args,**kwargs):
                    real_link(*args,**kwargs)
                    raise KeyboardInterrupt()
                with patch.object(release,'private_json',side_effect=save),patch.object(lecture.os,'link',side_effect=link):
                    with self.assertRaises(KeyboardInterrupt):lecture.publish_marker(marker,value,release)
                self.assertEqual(marker.exists(),after_link)
                if after_link:self.assertEqual(json.loads(marker.read_text()),value)
                self.assertEqual(list(Path(directory).glob('.drain-publish-*')),[])

    def test_paused_or_restarting_volume_consumers_are_never_ignored(self):
        docker=Mock();docker.api.return_value=[{'State':'paused'},{'State':'restarting'}]
        self.assertEqual(len(lecture.volume_writers(docker)),2)

    def test_stop_barrier_waits_for_tasks_and_paused_volume_consumers(self):
        docker=FakeDocker();zero=lecture.stopped_spec(service()['Spec']);docker.current['Spec']=zero
        busy=[{'DesiredState':'shutdown','Status':{'State':'running'}}]
        with patch.object(lecture,'service_tasks',side_effect=[busy,[],[]]) as tasks,\
                patch.object(lecture,'volume_writers',side_effect=[[{'State':'paused'}],[]]) as consumers,\
                patch.object(lecture.time,'sleep'):
            lecture.wait_stopped(docker,zero,release)
            self.assertEqual(tasks.call_count,3);self.assertEqual(consumers.call_count,2)

    def test_authenticated_drain_requires_supported_consistent_boolean_and_counts(self):
        for value in [status(),{**status(),'drain_supported':False},{**status(),'active_jobs':True},
                      {**status(),'active_jobs':1}, {**status(),'draining':'false'}]:
            with self.subTest(value=value),patch.object(release,'current_runtime',return_value={'Id':'live'}),\
                    patch.object(release,'command',return_value=json.dumps(value)) as command:
                if value==status():
                    self.assertEqual(lecture.drain_status(Mock(),policy(),service()['Spec'],release),value)
                    self.assertNotIn('SYNTHETIC_SECRET',str(command.call_args))
                else:
                    with self.assertRaisesRegex(release.ReleaseDenied,'lecture_drain_status_invalid'):
                        lecture.drain_status(Mock(),policy(),service()['Spec'],release)

    def test_drain_holds_owned_marker_until_authenticated_idle_ack(self):
        with tempfile.TemporaryDirectory() as directory:
            marker=Path(directory)/lecture.MARKER;value={'release_id':'test'}
            release.private_json(marker,value,exclusive=True)
            docker=FakeDocker()
            with patch.object(lecture,'drain_status',side_effect=[status(True,1),status(True),status(True)]) as probe,\
                    patch.object(lecture.time,'sleep'),patch.object(lecture,'verify_marker',side_effect=portable_verify_marker):
                lecture.drain(docker,policy(),service()['Spec'],marker,value,release)
                self.assertEqual(probe.call_count,3)
            self.assertTrue(marker.exists())

    def test_sigterm_raises_into_recovery_and_restores_handler(self):
        previous=signal.getsignal(signal.SIGTERM)
        with self.assertRaisesRegex(release.ReleaseDenied,'lecture_controller_interrupted'):
            with lecture.recoverable_interrupts(release):
                signal.getsignal(signal.SIGTERM)(signal.SIGTERM,None)
        self.assertIs(signal.getsignal(signal.SIGTERM),previous)

    def test_registry_busy_or_bad_callbacks_fail_closed_without_data_changes(self):
        cases=[{'jobs':{'a':{'status':'running'}},'callbacks':{}},
               {'jobs':{},'callbacks':{'missing':[['https://staging.example/callback','a'*64]]}},
               {'jobs':{'a':{'status':'failed'}},'callbacks':{'a':[['http://unsafe/callback','a'*64]]}}]
        for value in cases:
            with self.subTest(value=value),tempfile.TemporaryDirectory() as directory:
                root=Path(directory);path=root/'jobs.json';data=json.dumps(value);path.write_text(data)
                with self.assertRaises(release.ReleaseDenied):lecture.validate_registry(root,release,require_idle=True)
                self.assertEqual(path.read_text(),data)

    def test_rejected_source_types_record_private_path_and_fail_closed(self):
        for kind, mode, links in [("symlink", stat.S_IFLNK, 1), ("fifo", stat.S_IFIFO, 1),
                                  ("socket", stat.S_IFSOCK, 1), ("hardlink", stat.S_IFREG, 2)]:
            with self.subTest(kind=kind), tempfile.TemporaryDirectory() as directory:
                root = Path(directory); source = root / "live"; source.mkdir()
                entry = source / "private-entry"; entry.write_bytes(b"preserve me")
                evidence = root / "rejection.json"
                original = Path.lstat
                def fake(path, *args, **kwargs):
                    if path == entry:
                        return Mock(st_mode=mode, st_nlink=links, st_size=11)
                    return original(path, *args, **kwargs)
                with patch.object(Path, "lstat", fake):
                    with self.assertRaisesRegex(release.ReleaseDenied, "^lecture_snapshot_links_or_special_files_denied$"):
                        lecture.file_inventory(source, release, float("inf"), evidence)
                self.assertEqual(json.loads(evidence.read_text()),
                                 {"phase": "source_inventory", "relative_path": "private-entry", "entry_type": kind})
                self.assertEqual(entry.read_bytes(), b"preserve me")
                if os.name == "posix": self.assertEqual(evidence.stat().st_mode & 0o777, 0o600)

    def test_archive_rejection_records_creation_phase(self):
        import tarfile
        for kind, code in [("symlink", tarfile.SYMTYPE), ("hardlink", tarfile.LNKTYPE),
                           ("fifo", tarfile.FIFOTYPE)]:
            with self.subTest(kind=kind), tempfile.TemporaryDirectory() as directory:
                root = Path(directory); source = root / "live"; source.mkdir()
                member = tarfile.TarInfo("private-entry"); member.type = code
                with patch.object(lecture, "validate_registry"), patch.object(tarfile.TarFile, "gettarinfo", return_value=member):
                    with self.assertRaisesRegex(release.ReleaseDenied, "^lecture_snapshot_links_or_special_files_denied$"):
                        lecture.take_snapshot(source, root / "backup", {}, release, require_idle=True)
                evidence = json.loads((root / "backup" / "rejection.json").read_text())
                self.assertEqual(evidence, {"phase": "archive_creation", "relative_path": "private-entry", "entry_type": kind})
                self.assertFalse((root / "backup" / "manifest.json").exists())

    def test_snapshot_guard_failure_preserves_reason_and_rolls_back(self):
        docker = FakeDocker()
        with tempfile.TemporaryDirectory() as directory:
            error, receipts, source, _, mocks = self.execute(
                docker, directory, snapshot_error=release.ReleaseDenied("lecture_snapshot_links_or_special_files_denied"))
            self.assertEqual(str(error), "candidate_failed_rollback_verified")
            self.assertEqual(docker.current["Spec"], service()["Spec"])
            self.assertFalse((source / lecture.MARKER).exists())
            failure = json.loads((receipts / "failure.json").read_text())
            self.assertEqual(failure["failure_reason"], "lecture_snapshot_links_or_special_files_denied")
            self.assertFalse(failure["live_data_restored"])
            mocks[6].assert_not_called()

    def test_complete_snapshot_round_trip_preserves_bytes_and_private_manifest(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);live=root/'live';live.mkdir()
            (live/'jobs.json').write_text(json.dumps({'jobs':{},'callbacks':{}}))
            (live/'transcript_cache.json').write_text('{"videos":{}}')
            (live/'OutputForWhisper').mkdir();(live/'OutputForWhisper'/'raw.txt').write_bytes(b'synthetic speech')
            archive,manifest=lecture.take_snapshot(live,root/'backup',{'old_image':OLD},release,require_idle=True)
            clone=root/'clone';clone.mkdir();lecture.extract_copy(archive,clone,release)
            self.assertEqual((clone/'OutputForWhisper'/'raw.txt').read_bytes(),b'synthetic speech')
            self.assertEqual(manifest['sha256'],lecture.archive_hash(archive,release))
            self.assertFalse(manifest['restored_to_live_volume'])
            if os.name=='posix':self.assertEqual((root/'backup'/'manifest.json').stat().st_mode&0o777,0o600)

    def test_snapshot_checksum_and_large_file_deadline_fail_before_reader_container(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);archive=root/'archive.tar';archive.write_bytes(b'not the snapshot')
            with patch.object(release,'command') as command:
                with self.assertRaisesRegex(release.ReleaseDenied,'lecture_snapshot_checksum_mismatch'):
                    lecture.compatibility(Mock(),archive,'wrong',OLD,root,release)
                command.assert_not_called()
            with patch.object(lecture.time,'monotonic',return_value=2):
                with self.assertRaisesRegex(release.ReleaseDenied,'lecture_snapshot_time_limit'):
                    lecture.archive_hash(archive,release,deadline=1)

    def test_compatibility_uses_readonly_clone_no_egress_no_real_keys_and_exact_cleanup(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);live=root/'live';live.mkdir()
            (live/'jobs.json').write_text(json.dumps({'jobs':{'job':{'status':'failed'}},
                'callbacks':{'job':[['https://staging.example/callback','a'*64]]}}))
            archive,manifest=lecture.take_snapshot(live,root/'backup',{},release,require_idle=False)
            created={};cid='d'*64
            def command(args,**kwargs):
                if args[:2]==['docker','create']:
                    created['args']=args;created['name']=args[args.index('--name')+1]
                    mount=args[args.index('--mount')+1];clone=Path(mount.split('src=',1)[1].split(',dst=',1)[0])
                    value=json.loads((clone/'jobs.json').read_text())
                    self.assertNotEqual(value['callbacks']['job'][0][1],'a'*64)
                    return cid
                return ''
            inspected={'Image':OLD,'State':{'Running':False,'ExitCode':0}}
            def api(method,path,body=None):
                if method=='GET':return {**inspected,'Config':{'Labels':{'edufusion.lecture-reader':created['name']}}}
            docker=Mock();docker.api.side_effect=api
            with patch.object(release,'command',side_effect=command):
                lecture.compatibility(docker,archive,manifest['sha256'],OLD,archive.parent,release)
            args=created['args']
            self.assertEqual(args[args.index('--network')+1],'none');self.assertIn('--read-only',args)
            self.assertIn('LECTURESCRIBE_ALLOW_PROVIDER_REQUESTS=false',args)
            self.assertIn('CALLBACKS_ENABLED=false',args);self.assertIn('OPENROUTER_API_KEY=',args)
            self.assertNotIn('SYNTHETIC_SECRET',str(args));self.assertIn(',readonly',args[args.index('--mount')+1])
            self.assertEqual(json.loads((live/'jobs.json').read_text())['callbacks']['job'][0][1],'a'*64)
            docker.api.assert_any_call('DELETE','/containers/'+cid+'?force=true&v=false')

    def test_only_reviewed_adapter_can_clear_policy_snapshot_gate(self):
        base=json.loads((Path(__file__).parent/'policy.review.json').read_text())
        base['targets']['lecture'].update(enabled=True,legacy_connections_safe=True)
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'policy.json';path.write_text(json.dumps(base))
            with patch.object(release,'root_owned',side_effect=Path):
                release.load_policy(path)
            base['targets']['lecture']['snapshot_adapter']='unreviewed'
            path.write_text(json.dumps(base))
            with patch.object(release,'root_owned',side_effect=Path):
                with self.assertRaisesRegex(release.ReleaseDenied,'lecture_snapshot_lifecycle_unavailable'):
                    release.load_policy(path)

    def test_unit_allows_only_exact_lecture_volume_and_reserves_bounded_recovery_time(self):
        unit=(Path(__file__).parent/'edufusion-staging-release.service').read_text()
        paths=next(line.split('=',1)[1].split() for line in unit.splitlines() if line.startswith('ReadWritePaths='))
        self.assertIn('/var/lib/docker/volumes/'+lecture.VOLUME+'/_data',paths)
        self.assertNotIn('/var/lib/docker',paths);self.assertNotIn('/var/lib/docker/volumes',paths)
        for protection in ['ProtectSystem=strict','ProtectHome=true','NoNewPrivileges=true',
                           'TimeoutStartSec=40min','TimeoutStopSec=15min']:
            self.assertIn(protection,unit)


if __name__=='__main__':unittest.main()
