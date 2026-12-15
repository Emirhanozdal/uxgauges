# 24-hour retest, one version

The same 53 pages as `validation/retest`, measured with uxgauges 0.1.8 (tag `v0.1.8`) in both runs.

- Run A: 2026-12-15, 08:31 to 08:58 UTC.
- Run B: at least 24 hours later, with the same version:
  `git worktree add /tmp/uxg-v018 v0.1.8 && cd /tmp/uxg-v018 && pnpm install && pnpm build`, then copy this folder in and
  `RETEST_DIR=validation/retest-24h node scripts/retest.mjs run b && RETEST_DIR=validation/retest-24h node scripts/retest.mjs analyse`.

A first attempt compared a run B from 0.1.8 with the run A of `validation/retest`, made on 2026-12-14 with the code of that
morning. Between the two, the agent experience rules were added and several rules were corrected, so the comparison
mixed code changes with day-to-day change (every page changed somewhere, because the agent rules existed in one run
only). It was set aside, and its run B became run A here.
