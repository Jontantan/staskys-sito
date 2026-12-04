"""Test della scelta dei King in _scripts/kings.py, senza rete e senza token."""
from __future__ import annotations

import unittest

import kings


HX = "371742547774537728"
MBRI = "820381161188229160"


class ShouldApplyTests(unittest.TestCase):
    def test_default_does_not_apply(self):
        self.assertFalse(kings.should_apply(["_scripts/kings.py"]))
        self.assertFalse(kings.should_apply(["_scripts/kings.py", "--dry-run"]))

    def test_apply_flag_is_opt_in(self):
        self.assertTrue(kings.should_apply(["_scripts/kings.py", "--apply"]))


class BoardPathTests(unittest.TestCase):
    def test_reaction_uses_official_leaderboard_not_raw_scores(self):
        path = kings.board_path("reaction", True)
        self.assertIn("/leaderboard?", path)
        self.assertNotIn("/scores?", path)
        self.assertIn("game=eq.reaction", path)

    def test_snake_and_breakout_also_use_leaderboard(self):
        self.assertIn("/leaderboard?", kings.board_path("snake", False))
        self.assertIn("/leaderboard?", kings.board_path("breakout", False))

    def test_wordle_stays_on_today_scores(self):
        path = kings.board_path("wordle", True, now_utc="2026-12-04T23:00:00+00:00")
        self.assertIn("/scores?", path)
        self.assertNotIn("/leaderboard?", path)
        self.assertIn("created_at=gte.", path)


class UniqueBestTests(unittest.TestCase):
    def test_post_reset_board_gives_reaction_to_hxskyy_not_mbri(self):
        # Classifica ufficiale dopo l'azzeramento del 27/11: 180 batte 196.
        # I 121 ms di ottobre di mbri non ci sono (e non devono vincere).
        rows = [
            {"discord_id": HX, "username": "blueberry", "score": 180,
             "created_at": "2026-11-28T22:00:00+00:00"},
            {"discord_id": "1535375840374947882", "username": "okrim", "score": 181,
             "created_at": "2026-11-28T23:00:00+00:00"},
            {"discord_id": MBRI, "username": "mbri", "score": 196,
             "created_at": "2026-11-30T00:28:18+00:00"},
        ]
        out = kings.unique_best(rows)
        self.assertEqual(out[0]["discord_id"], HX)
        self.assertEqual(out[0]["score"], 180)

    def test_raw_all_time_scores_would_wrongly_pick_mbri(self):
        # Questo era il bug: leggere /scores senza reset metteva mbri (121 ms,
        # ottobre) davanti a hxskyy (180 ms, dopo l'azzeramento).
        raw = [
            {"discord_id": MBRI, "username": "mbri", "score": 121,
             "created_at": "2026-10-27T00:00:00+00:00"},
            {"discord_id": HX, "username": "Hxskyy", "score": 132,
             "created_at": "2026-10-28T00:00:00+00:00"},
            {"discord_id": HX, "username": "blueberry", "score": 180,
             "created_at": "2026-11-28T22:00:00+00:00"},
            {"discord_id": MBRI, "username": "mbri", "score": 196,
             "created_at": "2026-11-30T00:28:18+00:00"},
        ]
        # /scores?order=score.asc tiene il 121 per primo: unique_best sceglie mbri.
        self.assertEqual(kings.unique_best(raw)[0]["discord_id"], MBRI)
        self.assertEqual(kings.unique_best(raw)[0]["score"], 121)


class NoSideEffectsTests(unittest.TestCase):
    def test_main_without_apply_does_not_call_discord(self):
        called = []

        def boom(*_a, **_k):
            called.append(True)
            raise AssertionError("non deve parlare con Discord")

        old_dc, old_sb = kings.dc, kings.sb
        kings.dc = boom
        kings.sb = boom
        argv = kings.sys.argv
        try:
            kings.sys.argv = ["kings.py"]
            kings.main()
        finally:
            kings.sys.argv = argv
            kings.dc = old_dc
            kings.sb = old_sb
        self.assertEqual(called, [])


if __name__ == "__main__":
    unittest.main()
