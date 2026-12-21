#!/usr/bin/env node
// Fetches the licensed SDK binaries from the private store (SPEC-0003-R09, ADR-0004).
// The token comes from BIOSTAR_SDK_TOKEN and is never printed.
//
//   BIOSTAR_SDK_TOKEN=... node scripts/fetch-sdk.mjs
//
// Optional:
//   BIOSTAR_SDK_REPO   default ark360-hq/biostar-air-odc-plugin
//   BIOSTAR_SDK_REF    default release/v0.1.1

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const token = process.env.BIOSTAR_SDK_TOKEN;
const repo = process.env.BIOSTAR_SDK_REPO ?? 'ark360-hq/biostar-air-odc-plugin';
const ref = process.env.BIOSTAR_SDK_REF ?? 'release/v0.1.1';

if (!token) {
  console.error('fetch-sdk: BIOSTAR_SDK_TOKEN is not set');
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), 'biostar-sdk-'));
const clone = spawnSync(
  'git',
  [
    '-c',
    `http.extraHeader=AUTHORIZATION: bearer ${token}`,
    'clone',
    '--depth',
    '1',
    '--branch',
    ref,
    `https://github.com/${repo}.git`,
    work,
  ],
  { encoding: 'utf8' },
);
if (clone.status !== 0) {
  rmSync(work, { recursive: true, force: true });
  console.error('fetch-sdk: could not read the private SDK store');
  process.exit(1);
}

const aar = join(work, 'android/libs/SpaceSDK.aar');
const xcf = join(work, 'ios/Frameworks/AirfobSpaceSDK.xcframework');
if (!existsSync(aar) || !existsSync(xcf)) {
  rmSync(work, { recursive: true, force: true });
  console.error('fetch-sdk: the private store is missing an SDK binary');
  process.exit(1);
}

mkdirSync(join(root, 'android/libs'), { recursive: true });
mkdirSync(join(root, 'ios/Frameworks'), { recursive: true });
cpSync(aar, join(root, 'android/libs/SpaceSDK.aar'));
cpSync(xcf, join(root, 'ios/Frameworks/AirfobSpaceSDK.xcframework'), { recursive: true });
rmSync(work, { recursive: true, force: true });

const check = spawnSync(process.execPath, [join(root, 'scripts/vendor-sdk.mjs'), '--check'], {
  encoding: 'utf8',
});
if (check.status !== 0) {
  console.error('fetch-sdk: hash check failed');
  process.exit(1);
}
