// Publishes the installer built by `npm run desktop:build` to GitHub Releases.
// Usage: npm run release
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = 'devwebtester/workmonitor-releases';

const root = path.resolve(__dirname, '..');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const tag = `v${version}`;
const releaseDir = path.join(root, 'release');

const files = [
  `WorkMonitor-Setup-${version}.exe`,
  `WorkMonitor-Setup-${version}.exe.blockmap`,
  'latest.yml',
].map((name) => path.join(releaseDir, name));

// 1) All 3 files must exist.
const missing = files.filter((f) => !fs.existsSync(f));
if (missing.length) {
  console.error('Missing files (run "npm run desktop:build" first):');
  missing.forEach((f) => console.error('  - ' + f));
  process.exit(1);
}

// 2) latest.yml must belong to this version (not an old build).
const yml = fs.readFileSync(path.join(releaseDir, 'latest.yml'), 'utf8');
if (!new RegExp(`^version:\\s*${version.replace(/\./g, '\\.')}\\s*$`, 'm').test(yml)) {
  console.error(`latest.yml is not for version ${version}. Run "npm run desktop:build" again.`);
  process.exit(1);
}

// 3) GitHub CLI must be installed and logged in.
const ghVersion = spawnSync('gh', ['--version'], { encoding: 'utf8' });
if (ghVersion.error || ghVersion.status !== 0) {
  console.error('GitHub CLI (gh) not found. Install it: winget install GitHub.cli');
  console.error('Then close and reopen the terminal and run: gh auth login');
  process.exit(1);
}
const auth = spawnSync('gh', ['auth', 'status'], { encoding: 'utf8' });
if (auth.status !== 0) {
  console.error('Not logged in to GitHub. Run once: gh auth login');
  process.exit(1);
}

// 4) Create the release (marked as latest) and upload the 3 files.
console.log(`Publishing ${tag} to ${REPO} ...`);
const result = spawnSync(
  'gh',
  [
    'release', 'create', tag,
    ...files,
    '--repo', REPO,
    '--title', `WorkMonitor ${version}`,
    '--notes', `WorkMonitor Desktop ${version}`,
    '--latest',
  ],
  { stdio: 'inherit' }
);

if (result.status !== 0) {
  console.error('\nRelease failed. If the tag already exists, increase "version" in package.json and build again.');
  process.exit(result.status || 1);
}

console.log('\nDone. Installed apps will show the update within 30 minutes.');