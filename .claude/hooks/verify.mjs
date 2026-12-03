// Stop hook: after every step, run all tests (parity, isolation, docs) and build the library.
// Exit code 2 sends the failure back to Claude, which then has to fix it.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../..', import.meta.url));

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {}

for (const script of ['test', 'build:lib']) {
  const result = spawnSync('npm', ['run', script], { cwd, encoding: 'utf8' });
  if (result.status === 0) continue;
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}${result.error ?? ''}`.slice(-4000);
  const message = `npm run ${script} failed`;
  if (input.stop_hook_active) {
    // already sent back once: report to the user instead of looping forever
    console.log(JSON.stringify({ systemMessage: `${message}, and was not fixed. Run it manually.` }));
    process.exit(0);
  }
  console.error(
    `${message}. Fix it before finishing. If src/ changed, update packages/analytics/docs/GUIDE.md ` +
      `to match, then run \`npm run docs:approve\`. Do not weaken tests to make them pass.\n\n${output}`,
  );
  process.exit(2);
}
