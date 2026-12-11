import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
const execute = promisify(execFile);

test('rejects a changed cached WebAssembly standard library before compilation', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'wasm-stdlib-'));
  try {
    const archive = path.join(directory, 'stdlib.tar.xz');
    await writeFile(archive, 'not the pinned distribution');
    const root = new URL('../', import.meta.url);
    const output = new URL('dist/release/weather/corrupt-stdlib/worker.wasm', root).pathname;
    await assert.rejects(execute('bash', ['scripts/build_release_worker.sh', 'weather', 'worker.wasm', output], {
      cwd: root, env: { ...process.env, REDEVEN_WASM_STDLIB_ARCHIVE: archive },
    }), error => error.code === 1 && /FAILED/.test(error.stdout));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

for (const name of ['mind-map', 'weather']) {
  test(`${name} canonical Worker and UI use the already compiled release identity`, async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'official-release-order-'));
    try {
      const appRoot = path.join(root, 'apps', name);
      for (const directory of ['scripts', `apps/${name}/scripts`, `apps/${name}/generated`, 'bin']) await mkdir(path.join(root, directory), { recursive: true });
      await writeFile(path.join(root, 'package.json'), '{"type":"module"}');
      const source = JSON.stringify({ app: { slug: name, version: '1.3.0' } });
      await writeFile(path.join(appRoot, 'manifest.json'), source);
      const generated = path.join(appRoot, 'generated/manifest.json');
      await writeFile(generated, JSON.stringify({ app: { app_id: `github.repo.42.${name}`, version: '1.3.0' } }));
      await writeFile(path.join(appRoot, 'scripts/build.mjs'), await readFile(new URL(`../apps/${name}/scripts/build.mjs`, import.meta.url)));
      const worker = name === 'mind-map' ? path.join(appRoot, 'scripts/build-release-wasm.sh') : path.join(root, 'scripts/build_weather_release_wasm.sh');
      await writeFile(worker, `#!/bin/sh\nprintf 'worker\\n' >> "$ORDER_LOG"\n`, { mode: 0o755 });
      await writeFile(path.join(root, 'bin/npm'), `#!/bin/sh\nprintf 'ui\\n' >> "$ORDER_LOG"\nexit 71\n`, { mode: 0o755 });
      const log = path.join(root, 'order.log');
      const options = { env: { ...process.env, PATH: `${root}/bin:${process.env.PATH}`, ORDER_LOG: log, REDEVPLUGIN_OFFICIAL_RELEASE: '1' } };
      const script = path.join(appRoot, 'scripts/build.mjs');
      await assert.rejects(execute(process.execPath, [script], options), error => error.code === 71);
      assert.equal(await readFile(log, 'utf8'), 'worker\nui\n');
      assert.equal(await readFile(path.join(appRoot, 'manifest.json'), 'utf8'), source);
      assert.equal(JSON.parse(await readFile(generated)).app.app_id, `github.repo.42.${name}`);
      await rm(log); await rm(generated);
      await assert.rejects(execute(process.execPath, [script], options), /ENOENT/);
      await assert.rejects(readFile(log), { code: 'ENOENT' });
    } finally { await rm(root, { recursive: true, force: true }); }
  });
}
