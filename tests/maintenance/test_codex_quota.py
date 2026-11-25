"""Quota orchestration tests: no live login, model calls or queue mutations."""
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('quota', Path(__file__).resolve().parents[2] / 'scripts/codex_quota.py')
quota = importlib.util.module_from_spec(spec)
spec.loader.exec_module(quota)


def snapshot(used=95, weekly=48, reset=200):
    return quota.normalize_quota({'rateLimits': {'limitId': 'codex',
        'primary': {'usedPercent': used, 'windowDurationMins': 300, 'resetsAt': reset},
        'secondary': {'usedPercent': weekly, 'windowDurationMins': 10080, 'resetsAt': 500}}})


class QuotaTests(unittest.TestCase):
    def test_parse_only_explicit_five_hour_window(self):
        result = snapshot(68)
        self.assertEqual(result['windows'][0]['remaining_percent'], 32)
        with self.assertRaises(quota.QuotaError):
            quota.normalize_quota({'rateLimits': {'primary': {'usedPercent': 5, 'windowDurationMins': 60, 'resetsAt': 123}}})

    def test_invalid_or_missing_values_are_not_guessed(self):
        for value in (None, True, -1, 101, '95'):
            with self.subTest(value=value), self.assertRaises(quota.QuotaError):
                snapshot(value)

    def test_threshold_and_weekly_limit(self):
        self.assertIsNone(quota.wake_deadline(snapshot(94), 100))
        self.assertEqual(quota.wake_deadline(snapshot(95), 100), 230)
        self.assertEqual(quota.wake_deadline(snapshot(95, 99), 100), 530)

    def test_non_time_limits_block_dispatch(self):
        for field, value in [('spend_control_reached', True), ('limit_reached', 'unknown')]:
            state = snapshot(10)
            state[field] = value
            with self.assertRaises(quota.QuotaError):
                quota.wake_deadline(state, 100)

    def test_arm_is_explicit_scoped_and_private(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'wake.json'
            with patch.object(quota, 'read_quota', return_value=snapshot()):
                with self.assertRaises(quota.QuotaError):
                    quota.arm(None, '/codex', path=path)
                state = quota.arm('00000000-0000-4000-8000-000000000001', '/codex', path=path)
                self.assertEqual(state['status'], 'armed')
                self.assertEqual(path.stat().st_mode & 0o777, 0o600)
                with self.assertRaises(quota.QuotaError):
                    quota.arm(state['thread_id'], '/codex', path=path)

    def test_does_not_arm_early(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(quota, 'read_quota', return_value=snapshot(50)):
            path = Path(directory) / 'wake.json'
            with self.assertRaises(quota.QuotaError):
                quota.arm('00000000-0000-4000-8000-000000000001', '/codex', path=path)
            self.assertFalse(path.exists())

    def test_wait_fetches_fresh_quota_after_reset(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'wake.json'
            quota.save({'status': 'armed', 'wake_not_before': 1, 'codex': '/codex'}, path)
            with patch.object(quota, 'read_quota', return_value=snapshot(2)) as read, patch.object(quota, 'dispatch', return_value='resume_requested') as dispatch:
                self.assertEqual(quota.wait(path), 'resume_requested')
                read.assert_called_once()
                dispatch.assert_called_once()

    def test_wait_uses_short_sleep_and_honors_cancel(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'wake.json'
            state = {'status': 'armed', 'wake_not_before': 9999999999, 'codex': '/codex'}
            quota.save(state, path)
            def cancel(delay):
                self.assertLessEqual(delay, 60)
                quota.save(dict(state, status='cancelled'), path)
            with patch.object(quota.time, 'sleep', side_effect=cancel), patch.object(quota, 'dispatch') as dispatch:
                self.assertEqual(quota.wait(path), 'cancelled')
                dispatch.assert_not_called()

    def test_warning_is_not_success_and_uncertain_dispatch_is_not_repeated(self):
        for result, expected in [(subprocess.CompletedProcess([], 0, '', 'Warning: failed resume'), 'dispatch_needs_attention'),
                                 (subprocess.CompletedProcess([], 0, 'Queued', ''), 'resume_requested')]:
            with tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / 'wake.json'
                state = {'status': 'armed', 'thread_id': 'fixed-existing-thread', 'codex': '/codex'}
                with patch.object(quota.subprocess, 'run', return_value=result) as run:
                    self.assertEqual(quota.dispatch(state, path), expected)
                    self.assertEqual(run.call_args.args[0][2:4], ['--thread', 'fixed-existing-thread'])
                    self.assertEqual(quota.wait(path), expected)
                    run.assert_called_once()

    def test_timeout_does_not_retry_queue(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'wake.json'
            state = {'status': 'armed', 'thread_id': 'fixed-existing-thread', 'codex': '/codex'}
            with patch.object(quota.subprocess, 'run', side_effect=subprocess.TimeoutExpired('codex', 45)) as run:
                self.assertEqual(quota.dispatch(state, path), 'dispatch_uncertain')
                self.assertEqual(quota.wait(path), 'dispatch_uncertain')
                run.assert_called_once()


if __name__ == '__main__':
    unittest.main()
