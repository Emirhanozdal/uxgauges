# Retest a day apart, one version

The same 53 pages as `validation/retest`, measured with uxgauges 0.1.8 (tag `v0.1.8`) in both runs.

- Run A: 2026-12-15, 08:31 to 08:58 UTC.
- Run B: 2026-12-16, 06:24 to 06:48 UTC, about 21.5 hours after run A (the plan was 24). Results: `results.md`,
  `results.json`, and [docs/retest.md](../../docs/retest.md#a-day-apart).
- To repeat run B, with the same version:
  `git worktree add /tmp/uxg-v018 v0.1.8 && cd /tmp/uxg-v018 && pnpm install && pnpm build`, then copy this folder and the
  current `scripts/retest.mjs` and `scripts/stats.mjs` in (0.1.8's copy does not read `RETEST_DIR`; the measuring is
  done by 0.1.8's `dist/cli.mjs`) and
  `RETEST_DIR=validation/retest-24h node scripts/retest.mjs run b && RETEST_DIR=validation/retest-24h node scripts/retest.mjs analyse`.

A first attempt compared a run B from 0.1.8 with the run A of `validation/retest`, made on 2026-12-14 with the code of that
morning. Between the two, the agent experience rules were added and several rules were corrected, so the comparison
mixed code changes with day-to-day change (every page changed somewhere, because the agent rules existed in one run
only). It was set aside, and its run B became run A here.
