import { loadAllAppSources, repoRootFrom, resolveAppForReleaseTag } from './lib/officialApps.mjs';

const tag = String(process.argv[2] ?? '').trim();
if (!/^[A-Za-z0-9][A-Za-z0-9._+@-]{0,254}$/u.test(tag)) {
  console.error('usage: node scripts/resolve_release_app.mjs <release-tag>');
  process.exit(2);
}

const source = resolveAppForReleaseTag(await loadAllAppSources(repoRootFrom(import.meta.url)), tag);
process.stdout.write(`${source.name}\n`);
