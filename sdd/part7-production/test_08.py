"""Synthetic edge cases only. Run in this directory with python3 -B test_08.py."""
import unittest
from datetime import date, timedelta
from trial_days import summarize

START = date(2026, 1, 2)


def at(day, hour=10):
    return f"{START + timedelta(days=day)}T{hour:02}:00:00+08:00"


def sample():
    return dict(zone="Asia/Shanghai", window=["09:00", "12:00"], as_of=at(14, 0),
                ready=dict(radar=at(-3), rehearsal=at(-2), chenguang=at(-1)),
                checks=[dict(app=app, at=at(i), passed=True)
                        for app in ("radar", "rehearsal", "chenguang") for i in range(14)],
                incidents=[])


class Trial(unittest.TestCase):
    def test_missing_evidence_is_separate_from_daily_coverage(self):
        result = summarize(sample())
        self.assertTrue(result["coverage_ok"])
        self.assertIsNone(result["second_service"])
        self.assertEqual(result["repeat_use"], {"rehearsal": None, "chenguang": None})

    def test_second_service_uses_later_start_and_does_not_round_down(self):
        data = sample()
        receipt = dict(app="chenguang", authorized_ready=at(-1, 5), locked=at(-1, 6),
                       accepted=at(-1), preparation_minutes=75, waiting_minutes=40, manual_minutes=15)
        data["second_service"] = receipt
        result = summarize(data)["second_service"]
        self.assertEqual(result["elapsed_seconds"], 14400)
        self.assertTrue(result["within_four_hours"])
        receipt.update(authorized_ready=at(-1, 6), locked=at(-1, 5))
        self.assertTrue(summarize(data)["second_service"]["within_four_hours"])
        receipt["authorized_ready"] = "2025-12-31T21:59:59Z"
        self.assertFalse(summarize(data)["second_service"]["within_four_hours"])
        for change in [dict(accepted=at(-1, 3)), dict(accepted=at(-1, 11)),
                       dict(app="radar"), dict(waiting_minutes=-1)]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                summarize({**data, "second_service": {**receipt, **change}})

    def test_repeat_requires_two_independent_completions_in_one_service(self):
        data = sample()
        first = dict(app="rehearsal", at=at(0), user="p1", event="e1", role="guest",
                     authorized=True, completed=True)
        second = dict(first, event="e2", at=at(2))
        for change in [dict(event="e1"), dict(user="p2"), dict(at=at(0)), dict(role="author"),
                       dict(role="probe"), dict(authorized=False), dict(completed=False),
                       dict(app="chenguang"), dict(at=at(-3))]:
            data["uses"] = [first, {**second, **change}]
            with self.subTest(change=change):
                self.assertFalse(summarize(data)["repeat_use"]["rehearsal"])
        data["uses"] = [second, first, dict(second, app="chenguang")]
        result = summarize(data)
        self.assertEqual(result["repeat_use"], {"rehearsal": True, "chenguang": False})
        self.assertNotIn("p1", str(result))
        conflicting = dict(first, user="p2")
        for rows in ([first, conflicting, second], [second, conflicting, first]):
            self.assertFalse(summarize({**data, "uses": rows})["repeat_use"]["rehearsal"])

    def test_failed_retest_keeps_case_open_until_success(self):
        data = sample()
        data["checks"][0].update(passed=False, diagnosis="case-1")
        data["checks"].append(dict(app="radar", at=at(0, 11), passed=False, retest="case-1"))
        self.assertFalse(summarize(data)["coverage_ok"])
        data["checks"].append(dict(app="radar", at=at(0, 12), passed=True, retest="case-1"))
        result = summarize(data)
        self.assertTrue(result["coverage_ok"])
        self.assertEqual(result["apps"]["radar"]["failures_since_ready"], 2)
        self.assertEqual(result["apps"]["radar"]["success_days"], 13)

    def test_common_start_and_completed_days(self):
        data = sample()
        self.assertTrue(summarize(data)["coverage_ok"])
        data["as_of"] = at(13, 23)
        self.assertFalse(summarize(data)["coverage_ok"])
        data["ready"]["chenguang"] = at(0)
        self.assertEqual(summarize(data)["apps"]["radar"]["start"], "2026-01-03")

    def test_missing_or_outside_window(self):
        data = sample()
        data["checks"][0]["at"] = at(0, 12)
        result = summarize(data)
        self.assertFalse(result["coverage_ok"])
        self.assertEqual(result["apps"]["radar"]["missing"], ["2026-01-02"])

    def test_retests_cannot_fill_gaps_and_offsets_do_not_shift_the_day(self):
        data = sample()
        data["checks"][0]["at"] = "2026-01-02T02:00:00Z"
        self.assertTrue(summarize(data)["coverage_ok"])
        data["checks"][0]["retest"] = "earlier"
        self.assertFalse(summarize(data)["coverage_ok"])

    def test_retest_does_not_replace_first_result(self):
        data = sample()
        data["checks"][0]["passed"] = False
        data["checks"].insert(0, dict(app="radar", at=at(0, 11), passed=True))
        self.assertFalse(summarize(data)["coverage_ok"])
        data["checks"][1]["diagnosis"] = "case-1"
        self.assertFalse(summarize(data)["coverage_ok"])
        data["checks"][0]["retest"] = "case-1"
        result = summarize(data)
        self.assertTrue(result["coverage_ok"])
        self.assertEqual(result["apps"]["radar"]["success_days"], 13)
        data["checks"][3].update(passed=False, diagnosis="case-2")
        data["checks"].append(dict(app="radar", at=at(2, 11), passed=True, retest="case-2"))
        self.assertFalse(summarize(data)["coverage_ok"])

    def test_last_three_and_unresolved_late_failure(self):
        data = sample()
        data["checks"][11].update(passed=False, diagnosis="case-3")
        data["checks"].append(dict(app="radar", at=at(11, 11), passed=True, retest="case-3"))
        self.assertFalse(summarize(data)["coverage_ok"])
        data = sample()
        data["checks"].append(dict(app="radar", at=at(13, 15), passed=False, diagnosis="late"))
        self.assertFalse(summarize(data)["coverage_ok"])

    def test_only_affected_app_restarts_after_severe_incident(self):
        data = sample()
        data["incidents"] = [dict(app="rehearsal", at=at(4), resolved=None)]
        self.assertFalse(summarize(data)["coverage_ok"])
        data["incidents"][0]["resolved"] = at(5)
        result = summarize(data)
        self.assertEqual(result["apps"]["rehearsal"]["start"], "2026-01-08")
        self.assertTrue(result["apps"]["chenguang"]["coverage_ok"])
        self.assertFalse(result["coverage_ok"])

    def test_ambiguous_inputs_rejected(self):
        for change in [dict(at=at(0)[:19]), dict(passed="false"), dict(app="unknown"),
                       dict(at=at(1)), dict(at=at(15))]:
            data = sample()
            data["checks"][0].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                summarize(data)


if __name__ == "__main__":
    unittest.main()
