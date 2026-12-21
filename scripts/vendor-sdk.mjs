#!/usr/bin/env node
// Copies the Suprema Airfob Space SDK binaries into this package. They are never committed to source
// control: Suprema supplies them privately to each licensee.
//
//   node scripts/vendor-sdk.mjs --aar <SpaceSDK.aar> --xcframework <AirfobSpaceSDK.xcframework> [--manifest <file>]
//   node scripts/vendor-sdk.mjs --check
//
// --manifest is an optional JSON file of expected SHA-256 hashes, in this shape:
//   { "files": [ { "path": "android/libs/SpaceSDK.aar", "sha256": "..." },
//                { "path": "ios/Frameworks/AirfobSpaceSDK.xcframework/Info.plist", "sha256": "..." } ] }
// When given, every listed file must match and the xcframework may hold nothing unlisted.
// Without it, the script records the hashes of what it copied in scripts/sdk-files.json, and --check
// verifies against that record before publishing.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const record = join(root, 'scripts', 'sdk-files.json');
const AAR = 'android/libs/SpaceSDK.aar';
const XCF = 'ios/Frameworks/AirfobSpaceSDK.xcframework';

const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const posix = (p) => p.split(sep).join('/');
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

function current() {
  const files = [];
  if (existsSync(join(root, AAR))) files.push(join(root, AAR));
  if (existsSync(join(root, XCF))) files.push(...walk(join(root, XCF)));
  return files.map((f) => ({ path: posix(relative(root, f)), sha256: sha256(f) }));
}

function verify(expected) {
  const problems = [];
  const have = new Map(current().map((f) => [f.path, f.sha256]));
  for (const f of expected.files) {
    if (!have.has(f.path)) problems.push(`missing ${f.path}`);
    else if (have.get(f.path) !== f.sha256) problems.push(`hash mismatch ${f.path}`);
  }
  const listed = new Set(expected.files.map((f) => f.path));
  for (const path of have.keys()) if (path.startsWith(XCF + '/') && !listed.has(path)) problems.push(`not listed ${path}`);
  if (!listed.has(AAR)) problems.push(`not listed ${AAR}`);
  return problems;
}

function arg(name) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

function fail(problems) {
  console.error(problems.join('\n'));
  process.exit(1);
}

if (process.argv.includes('--check')) {
  if (!existsSync(record)) fail(['No SDK vendored yet. Run: npm run vendor-sdk -- --aar <file> --xcframework <dir>']);
  const problems = verify(JSON.parse(readFileSync(record, 'utf8')));
  if (problems.length) fail(problems);
  console.log('SDK files match scripts/sdk-files.json.');
  process.exit(0);
}

const aar = arg('--aar') && resolve(arg('--aar'));
const xcf = arg('--xcframework') && resolve(arg('--xcframework'));
if (!aar || !xcf || !existsSync(aar) || !existsSync(xcf)) {
  fail(['Usage: npm run vendor-sdk -- --aar <SpaceSDK.aar> --xcframework <AirfobSpaceSDK.xcframework> [--manifest <file>]']);
}

mkdirSync(join(root, 'android/libs'), { recursive: true });
cpSync(aar, join(root, AAR));
rmSync(join(root, XCF), { recursive: true, force: true });
mkdirSync(join(root, 'ios/Frameworks'), { recursive: true });
cpSync(xcf, join(root, XCF), { recursive: true });

const manifest = arg('--manifest');
if (manifest) {
  const problems = verify(JSON.parse(readFileSync(resolve(manifest), 'utf8')));
  if (problems.length) fail(problems);
}
writeFileSync(record, JSON.stringify({ files: current() }, null, 2) + '\n');
console.log(`Vendored ${current().length} SDK files${manifest ? ', all matching the manifest' : ''}.`);
