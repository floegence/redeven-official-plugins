import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

for (const [workflow, entrypoint] of [
  ['release.yml', 'node scripts/resolve_release_app.mjs'],
  ['recover-release.yml', 'node scripts/resolve_release_app.mjs'],
]) {
  test(`${workflow} installs released contracts before loading App metadata`, async () => {
    const source = await readFile(new URL(`../.github/workflows/${workflow}`, import.meta.url), 'utf8');
    const install = source.indexOf('- run: npm ci');
    assert.ok(install >= 0 && install < source.indexOf(entrypoint));
  });
}

test('ordinary CI checks source without launching the acceptance gate', async () => {
  const workflow = await readFile(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.match(workflow, /run: npm run check/);
  assert.doesNotMatch(workflow, /npm (?:ci|test|audit)|catalog:verify|playwright|npm run verify/);
});
