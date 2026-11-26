import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const helper = fileURLToPath(new URL('../.agents/skills/flagsmith-release-preflight/scripts/preflight.mjs', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'preflight-test-'));
writeFileSync(join(dir, 'flagsmith'), '#!/usr/bin/env node\n' +
`const args = process.argv.slice(2);
if (args[0] !== 'environment' || args[1] !== 'document' ||
    !['Development', 'Production'].includes(args[2]) ||
    args[args.indexOf('--project') + 1] !== '42' || !args.includes('--no-input') ||
    !args[args.indexOf('--jq') + 1].includes('"show_demo_button"')) process.exit(99);
const row = JSON.parse(process.env.FIXTURE)[args[2]];
if (row.stdout) process.stdout.write(row.stdout);
if (row.stderr) process.stderr.write(row.stderr);
process.exitCode = row.exitCode ?? 0;
`, { mode: 0o755 });
writeFileSync(join(dir, 'flagsmith.json'), '{"project":42}');
test.after(() => rmSync(dir, { recursive: true, force: true }));

function run({ prod = 'false\n', expectedProd = 'false', stderr, exitCode, config = 'flagsmith.json', dev = 'true\n', flag = 'show_demo_button' } = {}) {
  const r = spawnSync(process.execPath, [helper, flag, 'true', expectedProd, config], {
    cwd: dir, encoding: 'utf8', env: { ...process.env, PATH: dir + delimiter + process.env.PATH,
      FIXTURE: JSON.stringify({ Development: { stdout: dev }, Production: { stdout: prod, stderr, exitCode } }) },
  });
  assert.equal(r.stderr, '');
  return [r.status, JSON.parse(r.stdout), r.stdout];
}
const cases = [
  ['explicit difference can pass', {}, 0, 'PASS'],
  ['unapproved difference holds', { expectedProd: 'true' }, 1, 'HOLD'],
  ['missing state is not OFF', { prod: 'null\n' }, 2, 'INCONCLUSIVE'],
  ['zero exit with diagnostics is not evidence', { stderr: 'private token=not_for_output' }, 2, 'INCONCLUSIVE'],
  ['nonzero exit with valid stdout is not evidence', { exitCode: 1 }, 2, 'INCONCLUSIVE'],
  ['mixed output is not evidence', { prod: 'false\ntrue\n' }, 2, 'INCONCLUSIVE'],
  ['verified mismatch wins over unknown', { dev: 'null\n', expectedProd: 'true' }, 1, 'HOLD'],
  ['missing config', { config: 'missing' }, 2, 'INCONCLUSIVE'],
  ['no implicit release plan', { expectedProd: 'unknown' }, 2, 'INCONCLUSIVE'],
];
for (const [title, inputs, status, verdict] of cases) test(title, () => {
  const [code, report, raw] = run(inputs);
  assert.equal(code, status);
  assert.equal(report.verdict, verdict);
  assert.doesNotMatch(raw, /not_for_output/);
});
