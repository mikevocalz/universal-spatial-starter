# Source

- Upstream: https://github.com/emalorenzo/three-agent-skills
- Commit: `f950f95ae3b13581546e6d6d8b2f88a08eb3e577`
- Vendored: 2026-11-28. Copied from `skills/three-agent-skills` in [mikevocalz/nyc-mon](https://github.com/mikevocalz/nyc-mon) at `40a0e71`, unchanged. That copy was taken from upstream on 2026-10-16.
- Subpaths: `skills/three-best-practices/`, `skills/r3f-best-practices/`, `THREE_BEST_PRACTICES.md`, `R3F_BEST_PRACTICES.md`
- Licence: MIT, declared as `license: MIT` in each `SKILL.md` frontmatter and in upstream `package.json`. The repo has no `LICENSE` file at this commit (re-checked 2026-11-28 with `gh api repos/emalorenzo/three-agent-skills`: `license: null`), so there is no file to copy.

`r3f-best-practices` ships with the pack but stays unused: ATELIER does not use React Three Fiber. Load `three-best-practices` only.
