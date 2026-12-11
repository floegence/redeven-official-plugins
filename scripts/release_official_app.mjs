import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { loadAppSource, repoRootFrom, sha256Hex } from './lib/officialApps.mjs';
import { platformCLI } from './lib/platform.mjs';
import { expectedManifest } from './lib/authorProject.mjs';

const execute = promisify(execFile);
const root = repoRootFrom(import.meta.url);
const [action, name] = process.argv.slice(2);
if (!['build', 'verify'].includes(action) || !name) throw new Error('usage: node scripts/release_official_app.mjs <build|verify> <app-name> [artifact-directory]');
let source = await loadAppSource(root, name);
const version = source.manifest.app.version;
const output = process.argv[4] ? path.resolve(process.argv[4]) : path.join(root, 'dist', name, version);
if (action === 'build') {
  for (const [command, args] of [['npm', ['--prefix', source.appRoot, 'run', 'build:release']], [process.execPath, ['scripts/build_official_app.mjs', name, '--release']]]) {
    const result = await execute(command, args, { cwd: root, timeout: 1200000, maxBuffer: 16 * 1024 * 1024 });
    process.stdout.write(result.stdout); process.stderr.write(result.stderr);
  }
  source = await loadAppSource(root, name);
}
const expected = await expectedManifest(source.appRoot, true);
const metadata = JSON.parse(await readFile(path.join(output, `${name}-${version}.metadata.json`), 'utf8'));
const filename = path.join(output, `${name}-${version}.redevplugin`);
const bytes = await readFile(filename);
const inspection = await platformCLI(['release', 'inspect', filename]);
if (metadata.package_file !== path.basename(filename) || metadata.version !== version || metadata.app_id !== expected.app_id ||
    metadata.archive_sha256 !== `sha256:${sha256Hex(bytes)}` || metadata.size !== bytes.length ||
    inspection.version !== version || inspection.app_id !== metadata.app_id ||
    Object.keys(expected).some(key => inspection[key] !== expected[key]) ||
    ['package_sha256', 'manifest_sha256', 'entries_sha256'].some((key) => metadata[key] !== inspection[key])) throw new Error('release artifact readback differs from its exact package');
console.log(JSON.stringify({ app_id: inspection.app_id, version, archive_sha256: metadata.archive_sha256, package_sha256: inspection.package_sha256 }));
