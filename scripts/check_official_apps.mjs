import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  loadAllAppSources,
  readJSON,
  repoRootFrom,
  validateAppCollection,
  validateAppSource,
} from './lib/officialApps.mjs';

const repoRoot = repoRootFrom(import.meta.url);
const sources = await loadAllAppSources(repoRoot);
const errors = [];

errors.push(...validateAppCollection(sources));

const index = await readJSON(path.join(repoRoot, '.redevplugin', 'index.json'));
const target = index.targets.find((item) => item.ecosystem === 'redevplugin' && item.host === 'redeven');
if (!target || target.apps.length !== sources.length) {
  errors.push('repository index must list every official app exactly once');
} else {
  for (const source of sources) {
    const entries = target.apps.filter((entry) => entry.slug === source.manifest.app.slug);
    const entry = entries[0];
    if (entries.length !== 1 || entry.path !== `apps/${source.name}` || entry.manifest !== 'manifest.json' ||
      entry.release.tag_template.replace('{version}', source.manifest.app.version) !== source.release.release_train_tag ||
      entry.release.package_asset_template.replace('{version}', source.manifest.app.version) !== `${source.name}-${source.manifest.app.version}.redevplugin`) {
      errors.push(`${source.name}: repository index does not match the app source and release`);
    }
  }
}

for (const source of sources) {
  errors.push(...await validateAppSource(source));
}

const agents = await readFile(path.join(repoRoot, 'AGENTS.md'), 'utf8');
for (const phrase of [
  'First-party Apps only',
  'Do not use `go.work`',
  'Do not import or copy source from `../redeven` or `../redevplugin`',
  'released ReDevPlugin CLI/SDK/contract',
]) {
  if (!agents.includes(phrase)) {
    errors.push(`AGENTS.md must contain: ${phrase}`);
  }
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(`official app check: ${error}`);
  }
  process.exit(1);
}

console.log(`official app check: ${sources.length} app source(s) verified`);
