import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [name, dev, prod, configPath = 'flagsmith.json'] = process.argv.slice(2);
const verdictAt = new Date().toISOString();
function emit(report, code) {
  console.log(JSON.stringify({ checkedAt: verdictAt, ...report }));
  process.exitCode = code;
}

if (!name || !/^[A-Za-z0-9_.-]{1,150}$/.test(name) ||
    ![dev, prod].every(x => x === 'true' || x === 'false') ||
    process.argv.length > 6) {
  emit({ verdict: 'INCONCLUSIVE', reason: 'Supply a flag and two explicit true/false expectations (Development, Production), optionally followed by the config path.' }, 2);
} else {
  run();
}

function run() {
  let project;
  const path = resolve(configPath);
  try {
    project = String(JSON.parse(readFileSync(path, 'utf8')).project ?? '');
    if (!/^[1-9][0-9]*$/.test(project)) throw new Error();
  } catch {
    emit({ verdict: 'INCONCLUSIVE', reason: 'Missing or invalid Flagsmith project ID. Run flagsmith init for the intended project.' }, 2);
    return;
  }

  const filter = '[.feature_states[] | select(.feature.name == ' + JSON.stringify(name) +
    ')] | if length == 1 and (.[0].enabled | type) == "boolean" then .[0].enabled else null end';
  function inspect(environment, expected) {
    const result = spawnSync('flagsmith', ['environment', 'document', environment,
      '--api-url', 'https://api.flagsmith.com', '--config-path', path,
      '--project', project, '--no-input', '--jq', filter],
    { encoding: 'utf8', timeout: 15000, maxBuffer: 65536 });
    const state = result.stdout?.trim();
    let reason;
    if (result.error?.code === 'ENOENT') reason = 'Flagsmith CLI not found.';
    else if (result.error?.code === 'ETIMEDOUT') reason = 'Flagsmith read timed out.';
    else if (result.error || result.status !== 0 || result.stderr?.trim()) reason = 'Flagsmith read failed or emitted diagnostics. Check local CLI login and project access.';
    else if (state !== 'true' && state !== 'false') reason = 'No unique boolean flag state returned.';
    return { environment, expected, observed: reason ? null : state === 'true', ...(reason ? { reason } : {}) };
  }

  const evidence = [inspect('Development', dev === 'true'), inspect('Production', prod === 'true')];
  const mismatch = evidence.find(row => row.observed !== null && row.observed !== row.expected);
  const unknown = evidence.some(row => row.observed === null);
  const verdict = mismatch ? 'HOLD' : unknown ? 'INCONCLUSIVE' : 'PASS';
  const next = mismatch ? 'Pause and verify the approved release plan for ' + mismatch.environment + '.'
    : unknown ? 'Recover missing evidence before asking for a release decision.'
    : 'Hand the evidence to a reviewer. This is not deployment approval.';
  emit({ verdict, project, flag: name, evidence, next }, verdict === 'PASS' ? 0 : verdict === 'HOLD' ? 1 : 2);
}
