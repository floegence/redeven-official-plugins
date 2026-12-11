import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadAppSource, repoRootFrom, sha256Hex, stableJSONString, validateAppSource } from './lib/officialApps.mjs';
import { platformCLI } from './lib/platform.mjs';
import { expectedManifest } from './lib/authorProject.mjs';

const root = repoRootFrom(import.meta.url);
const name = process.argv[2];
const release = process.argv[3] === '--release';
if (!name || (process.argv.length > 3 && !release) || process.argv.length > 4) throw new Error('usage: node scripts/build_official_app.mjs <app-name> [--release]');
const source = await loadAppSource(root, name);
const errors = await validateAppSource(source);
if (errors.length) throw new Error(errors.join('\n'));
const version = source.manifest.app.version;
const output = path.join(root, 'dist', name, version);
const filename = `${name}-${version}.redevplugin`;
const packagePath = path.join(output, filename);
await mkdir(output, { recursive: true });
await platformCLI(['package', path.join(source.appRoot, 'dist'), packagePath]);
const inspection = await platformCLI(['release', 'inspect', packagePath]);
const expected = await expectedManifest(source.appRoot, release);
if (Object.keys(expected).some(key => inspection[key] !== expected[key])) throw new Error('packaged manifest differs from compiled source');
const bytes = await readFile(packagePath);
const metadata = { schema_version: 'redeven.official_app_artifact.v1', app_id: inspection.app_id, version,
  package_file: filename, archive_sha256: `sha256:${sha256Hex(bytes)}`, size: bytes.length,
  package_sha256: inspection.package_sha256, manifest_sha256: inspection.manifest_sha256, entries_sha256: inspection.entries_sha256 };
await writeFile(path.join(output, `${name}-${version}.metadata.json`), stableJSONString(metadata));
console.log(stableJSONString(metadata).trimEnd());
