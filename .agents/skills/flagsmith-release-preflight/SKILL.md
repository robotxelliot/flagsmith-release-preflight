---
name: flagsmith-release-preflight
description: Check a Flagsmith flag's Development and Production defaults against a release plan using read-only Flagsmith CLI evidence. Use before promoting a feature or preparing a release handoff.
compatibility: Node.js 22+, Flagsmith CLI v2, and a signed-in Flagsmith Cloud session.
---

# Flagsmith release preflight

Confirm the exact flag name, approved expected booleans for Development and Production, and the initialized Flagsmith config for the intended project. If any are missing, ask; never infer a release plan from current settings.

Run `node scripts/preflight.mjs FLAG DEV_EXPECTED PROD_EXPECTED CONFIG_PATH` using the script path relative to this skill. Resolve the config path from the project (default `flagsmith.json`). Use only this read-only path. The script reduces each environment document to one default-state boolean; do not fetch raw documents, change flags or expose credentials.

Report the verdict and both expected/observed comparisons from its JSON, plus the next action. Exit 0 = PASS, 1 = HOLD, 2 = INCONCLUSIVE. A verified mismatch warrants HOLD even if the other read fails. PASS checks environment defaults only; it does not certify segment rules, identity overrides, app behavior, or deployment readiness. A reviewer still decides whether to ship.
