# Release Preflight for Flagsmith

**Toggle Wars · Track 04: Flagsmith Agent Skills**

A flag being ON in Development and OFF in Production may be intentional. Release Preflight checks both against an explicit release plan instead of treating every difference as a blocker. It uses two read-only Flagsmith CLI queries scoped to one project, with built-in jq returning one boolean per environment rather than exposing a full environment document to the agent.

## Setup

1. Install Node.js 22+ and [Flagsmith CLI v2](https://docs.flagsmith.com/integrating-with-flagsmith/CLI).
2. In [Flagsmith Cloud](https://app.flagsmith.com/), make a demo project with its default Development and Production environments. Create `show_demo_button` as disabled, then enable it **only in Development**.
3. Run `flagsmith init` in a separate local demo folder (e.g. `~/release-preflight`). Sign in, pick the demo project, then Development. Keep the generated `flagsmith.json` and credentials local.
4. Open this repository with a coding agent that discovers repository skills, or load the skill at `.agents/skills/flagsmith-release-preflight/SKILL.md` using your runner's import method. Ask it to check `show_demo_button`: Development should be ON and Production OFF. Point it to the local `flagsmith.json`.

### Direct smoke test

Run from this repository:

```sh
node .agents/skills/flagsmith-release-preflight/scripts/preflight.mjs show_demo_button true false "$HOME/release-preflight/flagsmith.json"
node .agents/skills/flagsmith-release-preflight/scripts/preflight.mjs show_demo_button true true "$HOME/release-preflight/flagsmith.json"
```

With the demo configuration above, the first run returns **PASS** and the second returns **HOLD**. The second line represents a different release plan, not a change to Flagsmith. A missing or unreadable flag is not OFF. Missing evidence without a verified mismatch returns **INCONCLUSIVE**. The helper never modifies Flagsmith.

### Tests and recording

Run `node --test` for offline verdict and error-handling tests. For the judging video, show the agent invoking the skill, then the PASS and HOLD reports against the same flag. Record the agent runner's observed input and output token counts for the demo, separately from CLI response size. Token usage is not measured by the helper.

Scope: environment defaults only; segment and identity overrides and application behavior are not evaluated.
