import hashlib
import importlib.util
import io
import json
import tempfile
from contextlib import redirect_stdout
from pathlib import Path
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('runner', Path(__file__).with_name('run-demo.py'))
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)

RUN = '12345678-1234-4234-8234-123456789abc'
URI = 'obj://aaaaaaaa/bbbbbbbb/screenshot.png'


class RunDemoTests(unittest.TestCase):
    def png_proof(self):
        header = bytes.fromhex('89504e470d0a1a0a0000000d494844520000028000000168')
        data = header.ljust(65536, b'\0')
        digest = 'sha256:' + hashlib.sha256(data).hexdigest()
        receipt = {'run_id': RUN, 'task_index': 0, 'artifact': 'screenshot.png'}
        return data, {'sha256': digest}, receipt

    def test_valid_download_receipt(self):
        data, art, receipt = self.png_proof()
        self.assertEqual(runner.check_png(data, art, receipt, RUN), art['sha256'])

    def test_bad_checksum_and_wrong_run_rejected_even_with_optimization(self):
        data, art, receipt = self.png_proof()
        with self.assertRaisesRegex(RuntimeError, 'checksum mismatch'):
            runner.check_png(b'X' + data[1:], art, receipt, RUN)
        with self.assertRaisesRegex(RuntimeError, 'receipt identity'):
            runner.check_png(data, art, {**receipt, 'run_id': 'another'}, RUN)

    def test_invalid_png_dimensions_despite_matching_checksum(self):
        data, art, receipt = self.png_proof()
        data = data[:16] + bytes(4) + data[20:]
        art['sha256'] = 'sha256:' + hashlib.sha256(data).hexdigest()
        with self.assertRaisesRegex(RuntimeError, '640 x 360 PNG'):
            runner.check_png(data, art, receipt, RUN)

    def test_task_and_manifest_identity(self):
        artifact = {'name': 'screenshot.png', 'uri': URI, 'size_bytes': 65536}
        task = {'task_index': 0, 'run_id': RUN, 'status': 'succeeded',
                'output_manifest': {'artifacts': [artifact]}}
        self.assertEqual(runner.task_artifact({'items': [task]}, RUN, URI), artifact)
        with self.assertRaisesRegex(RuntimeError, 'Task identity'):
            runner.task_artifact([{**task, 'run_id': 'other'}], RUN, URI)
        with self.assertRaisesRegex(RuntimeError, 'storage location'):
            runner.task_artifact([task], RUN, 'obj://other')

    def test_nonfresh_names_block_creation(self):
        with patch.object(runner, 'token', 'mock'), patch.object(
            runner, 'call', return_value=(200, {})) as api:
            with self.assertRaisesRegex(RuntimeError, 'Fresh names'):
                runner.main()
            self.assertEqual([op.args[0] for op in api.call_args_list], ['GET'])

    def wait(self, status_at, put_deadline=280):
        clock = [0]
        def read(timeout):
            self.assertGreater(timeout, 0)
            self.assertLessEqual(timeout, 30)
            return {'aggregate_status': status_at(clock[0])}
        def sleep(seconds):
            clock[0] += seconds
        return runner.wait_for_run(read, 0, put_deadline, now=lambda: clock[0], sleep=sleep)

    def test_late_start_gets_full_execution_budget(self):
        self.assertEqual(self.wait(
            lambda t: 'queued' if t < 70 else 'running' if t < 215 else 'succeeded'), 'succeeded')

    def test_final_queue_read_observes_start_before_deadline(self):
        self.assertEqual(self.wait(
            lambda t: 'queued' if t < 72 else 'running' if t < 82 else 'succeeded'), 'succeeded')

    def test_final_execution_read_observes_completion_before_deadline(self):
        self.assertEqual(self.wait(lambda t: 'running' if t < 148 else 'succeeded'), 'succeeded')

    def test_final_put_read_collects_already_finished_run(self):
        self.assertEqual(self.wait(
            lambda t: 'running' if t < 43 else 'succeeded', put_deadline=45), 'succeeded')

    def test_lost_create_response_replays_original_key_and_body(self):
        with tempfile.TemporaryDirectory() as directory, redirect_stdout(io.StringIO()):
            journal = runner.CreateReceipt(Path(directory))
            keys = []
            writes = []
            body = {'name': 'ours', 'test_secret': 'do-not-store'}
            def api(method, path, request, *, idempotency_key, timeout):
                saved = json.loads(journal.path.read_text())
                self.assertEqual(saved['Job']['idempotency_key'], idempotency_key)
                self.assertNotIn('do-not-store', journal.path.read_text())
                keys.append(idempotency_key)
                self.assertEqual(request, body)
                if len(keys) == 1:
                    writes.append(RUN)
                    raise TimeoutError()
                return 201, {'id': writes[0]}
            with patch.object(runner, 'call', side_effect=api):
                id_, _ = runner.create(journal,'Job','/v1/jobs',body,{'name':'ours'},
                    lambda value: value['id'], replay=True)
            self.assertEqual(id_, RUN)
            self.assertEqual(keys, [keys[0], keys[0]])
            self.assertEqual(writes, [RUN])
            self.assertEqual(journal.operations['Job']['state'], 'confirmed')
            self.assertEqual(journal.path.stat().st_mode & 0o777, 0o600)

    def test_lost_job_create_reports_recovery_receipt_without_guessing_ownership(self):
        with tempfile.TemporaryDirectory() as directory, redirect_stdout(io.StringIO()) as stdout:
            path = Path(directory)/'create-receipt.json'
            seen = []
            def api(method, route, body=None, **kwargs):
                seen.append((method, route, kwargs.get('idempotency_key')))
                if method == 'GET':
                    return 404, {}
                self.assertTrue(path.exists(), 'Intent must be durable before POST.')
                raise TimeoutError()
            with patch.object(runner, 'token', 'mock-worker-credential'), patch.object(
                runner, 'call', side_effect=api), patch.object(runner.tempfile, 'mkdtemp', return_value=directory):
                with self.assertRaisesRegex(RuntimeError, 'Job create response was lost'):
                    runner.main()
            saved = json.loads(path.read_text())['Job']
            self.assertEqual(saved['state'], 'unconfirmed')
            self.assertEqual(saved['locator'], {'name': runner.job})
            self.assertIn('create outcome unconfirmed', stdout.getvalue())
            self.assertIn(str(path), stdout.getvalue())
            self.assertEqual([x[0] for x in seen], ['GET','GET','POST','POST'])
            self.assertEqual(seen[2][2], seen[3][2])
            self.assertNotIn('mock-worker-credential', path.read_text())

    def test_ambiguous_bucket_create_is_report_only(self):
        with tempfile.TemporaryDirectory() as directory, redirect_stdout(io.StringIO()) as stdout:
            journal = runner.CreateReceipt(Path(directory))
            with patch.object(runner, 'call', side_effect=TimeoutError()) as api:
                with self.assertRaisesRegex(RuntimeError, 'bucket create response was lost'):
                    runner.create(journal,'bucket','/v1/apps/ours/buckets',{'name':'proof'},
                        {'name':'proof','app_id':RUN},lambda value: value['id'])
            api.assert_called_once()
            journal.report_unconfirmed()
            self.assertIn('create outcome unconfirmed', stdout.getvalue())
            saved = json.loads(journal.path.read_text())['bucket']
            self.assertEqual(saved['locator'], {'name':'proof','app_id':RUN})
            self.assertNotIn('idempotency_key', saved)

    def test_queue_and_execution_expire_separately(self):
        with self.assertRaisesRegex(RuntimeError, 'queue deadline'):
            self.wait(lambda t: 'queued')
        with self.assertRaisesRegex(RuntimeError, 'execution deadline'):
            self.wait(lambda t: 'running')

    def test_put_deadline_caps_both_phases(self):
        for status in ('queued', 'running'):
            with self.subTest(status=status):
                with self.assertRaisesRegex(RuntimeError, 'Signed upload window'):
                    self.wait(lambda t: status, put_deadline=45)

    def run_fixture(self, scenario):
        job_id = '00000000-0000-4000-8000-000000000001'
        app_id = '00000000-0000-4000-8000-000000000002'
        bucket_id = '00000000-0000-4000-8000-000000000003'
        job_path = '/v1/jobs/'+runner.job
        app_path = '/v1/apps/'+runner.slug
        bucket_path = app_path+'/buckets/'+bucket_id
        run_path = job_path+'/runs/'+RUN
        data, manifest, download_receipt = self.png_proof()
        art = {**manifest, 'name':'screenshot.png', 'size_bytes':65536,
               'uri':f'obj://{app_id}/{bucket_id}/screenshot.png'}
        state, deleted, post_paths = {}, [], []
        def api(method, path, body=None, **kwargs):
            if method == 'GET':
                if path == run_path+'/tasks':
                    return 200, {'tasks':[{'run_id':RUN,'status':'succeeded','task_index':0,
                                            'output_manifest':{'artifacts':[art]}}]}
                if path == run_path and scenario == 'status-lost':
                    raise TimeoutError()
                return (200, state[path]) if path in state else (404, {})
            if method == 'DELETE':
                state.pop(path, None)
                deleted.append(path)
                return 204, {}
            if method == 'POST':
                post_paths.append(path)
                if path == '/v1/jobs':
                    state[job_path] = {'id':job_id,'name':runner.job,'image_materialization_status':'ready'}
                    return 201, state[job_path]
                if path == '/v1/apps':
                    state[app_path] = {'id':app_id,'slug':runner.slug}
                    return 201, state[app_path]
                if path == app_path+'/buckets':
                    state[bucket_path] = {'id':bucket_id,'name':runner.bucket}
                    return 201, state[bucket_path]
                if path == job_path+'/runs':
                    if scenario == 'dispatch-rejected':
                        return 403, {}
                    status = ('running' if scenario in ('dispatch-lost','status-lost') else
                              'failed' if scenario == 'terminal-failure' else 'succeeded')
                    state[run_path] = {'id':RUN,'job_id':job_id,'aggregate_status':status}
                    if scenario == 'dispatch-lost':
                        raise TimeoutError()
                    return 201,state[run_path]
            self.fail(f'unexpected request: {method} {path}')
        def cli(*args, **kwargs):
            if args[:2] == ('bucket','sign'):
                return {'url':'https://fixture.invalid/object?signature=must-not-persist'}
            self.assertEqual(args[:6], ('job','artifact','download',runner.job,RUN,'0'))
            if scenario == 'download-lost':
                raise TimeoutError()
            Path(args[-1]).write_bytes(data if scenario != 'wrong-bytes' else b'bad')
            return download_receipt
        with tempfile.TemporaryDirectory() as directory, redirect_stdout(io.StringIO()) as output:
            with patch.object(runner,'token','mock'), patch.object(
                runner,'call',side_effect=api), patch.object(runner,'runcli',side_effect=cli), patch.object(
                runner.tempfile,'mkdtemp',return_value=directory):
                if scenario == 'success':
                    runner.main()
                else:
                    with self.assertRaises((RuntimeError, TimeoutError)):
                        runner.main()
            raw = (Path(directory)/'create-receipt.json').read_text()
            self.assertNotIn('must-not-persist', raw)
            journal = json.loads(raw)
        return journal, deleted, post_paths, output.getvalue()

    def test_main_preserves_resources_after_ambiguous_dispatch(self):
        journal, deleted, posts, output = self.run_fixture('dispatch-lost')
        self.assertEqual(deleted, [])
        self.assertEqual(posts.count('/v1/jobs/'+runner.job+'/runs'), 2)
        self.assertEqual(journal['run']['state'], 'unconfirmed')
        self.assertEqual(journal['run']['cleanup']['state'], 'retained')
        self.assertIn('inspect runs for test Job', output)

    def test_main_preserves_confirmed_run_after_read_or_verification_failure(self):
        for scenario in ('status-lost','download-lost','wrong-bytes'):
            with self.subTest(scenario=scenario):
                journal, deleted, _, output = self.run_fixture(scenario)
                self.assertEqual(deleted, [])
                self.assertEqual(journal['run']['id'], RUN)
                self.assertEqual(journal['run']['cleanup']['state'], 'retained')
                self.assertIn('recover exact run:', output)
                self.assertNotIn('PASS exact job PNG', output)

    def test_main_cleans_up_only_after_proof_or_definite_no_artifact(self):
        for scenario in ('success','terminal-failure','dispatch-rejected'):
            with self.subTest(scenario=scenario):
                journal, deleted, _, output = self.run_fixture(scenario)
                self.assertEqual(len(deleted), 4)
                self.assertNotIn('cleanup', journal['run'])
                self.assertEqual('PASS exact job PNG' in output, scenario == 'success')

    def test_cleanup_continues_after_losing_job_and_object_responses(self):
        app_path = '/v1/apps/'+runner.slug
        job_path = '/v1/jobs/'+runner.job
        bucket_path = app_path+'/buckets/b'
        calls = []
        removed = set()
        def api(method, path, body=None, **kwargs):
            calls.append((method, path))
            if method == 'GET':
                return (404, {}) if path in removed else (200, {'id': 'j' if path == job_path else 'a'})
            if path in (job_path, bucket_path+'/objects?key=screenshot.png'):
                raise TimeoutError('not printed')
            removed.add(path)
            return 204, {}
        with patch.object(runner, 'call', side_effect=api), redirect_stdout(io.StringIO()) as output:
            failures = runner.cleanup('j', None, 'a', 'b')
        self.assertEqual(failures, [('Job', 'j'), ('object in bucket', 'b')])
        self.assertIn(('DELETE', bucket_path), calls)
        self.assertIn(('DELETE', app_path), calls)
        self.assertIn(('GET', app_path), calls[calls.index(('DELETE', app_path))+1:])
        self.assertNotIn('not printed', output.getvalue())

    def test_cleanup_cancels_only_the_exact_run_and_checks_wrapped_receipt(self):
        job_path = '/v1/jobs/'+runner.job
        run_path = job_path+'/runs/'+RUN
        seen = []
        def api(method, path, body=None, **kwargs):
            seen.append((method, path))
            if path == run_path:
                return 200, {'id': RUN, 'job_id': 'j', 'aggregate_status': 'running'}
            if path == run_path+'/cancel':
                return 200, {'run': {'id': RUN, 'job_id': 'j', 'aggregate_status': 'cancelled'}}
            return 404, {}
        with patch.object(runner, 'call', side_effect=api):
            self.assertEqual(runner.cleanup('j', RUN, None, None), [])
        self.assertEqual(seen, [('GET', run_path), ('POST', run_path+'/cancel'), ('GET', job_path)])

    def test_cleanup_refuses_to_delete_replaced_resource(self):
        with patch.object(runner, 'call', return_value=(200, {'id': 'replacement'})) as api:
            with redirect_stdout(io.StringIO()):
                outstanding = runner.cleanup('j', None, 'a', 'b')
        self.assertTrue(outstanding)
        self.assertTrue(all(op.args[0] == 'GET' for op in api.call_args_list))


if __name__ == '__main__':
    unittest.main()
