import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const REQUIRED_ENV_VARS = [
  'CHROME_EXTENSION_ID',
  'CHROME_PUBLISHER_ID',
  'CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL',
  'CHROME_SERVICE_ACCOUNT_PRIVATE_KEY',
];

const SUPPORTED_FLAGS = new Set([
  '--dry-run',
  '--draft',
  '--cancel-pending',
  '--allow-dirty',
  '--skip-checks',
  '--skip-zip',
  '--status',
  '--help',
  '-h',
]);

export function parseArgs(argv) {
  const unknownFlags = argv.filter((arg) => !SUPPORTED_FLAGS.has(arg));
  if (unknownFlags.length > 0) {
    throw new Error(
      `Unknown option(s): ${unknownFlags.join(', ')}. Run with --help for supported flags.`,
    );
  }

  return {
    dryRun: argv.includes('--dry-run'),
    draft: argv.includes('--draft'),
    cancelPending: argv.includes('--cancel-pending'),
    allowDirty: argv.includes('--allow-dirty'),
    skipChecks: argv.includes('--skip-checks'),
    skipZip: argv.includes('--skip-zip'),
    status: argv.includes('--status'),
    help: argv.includes('--help') || argv.includes('-h'),
  };
}

export function normalizePrivateKey(value) {
  if (!value) return value;
  return value.replaceAll('\\n', '\n').trim();
}

export function loadSubmitEnv(baseEnv, envFilePath) {
  const merged = { ...baseEnv };

  if (envFilePath && existsSync(envFilePath)) {
    const parsed = parseEnv(readFileSync(envFilePath, 'utf8'));
    for (const [key, value] of Object.entries(parsed)) {
      if (merged[key] === undefined || merged[key] === '') {
        merged[key] = value;
      }
    }
  }

  if (merged.CHROME_SERVICE_ACCOUNT_PRIVATE_KEY) {
    merged.CHROME_SERVICE_ACCOUNT_PRIVATE_KEY = normalizePrivateKey(
      merged.CHROME_SERVICE_ACCOUNT_PRIVATE_KEY,
    );
  }

  return merged;
}

export function findMissingEnvVars(env) {
  return REQUIRED_ENV_VARS.filter((key) => !env[key]?.trim());
}

export function resolveZipPath(rootDir, packageJson) {
  return resolve(rootDir, '.output', `${packageJson.name}-${packageJson.version}-chrome.zip`);
}

export function buildWxtSubmitArgs(options, zipPath) {
  if (options.status) {
    return ['submit', 'status', '--chrome-api-version=v2'];
  }

  return [
    'submit',
    '--chrome-api-version=v2',
    `--chrome-zip=${zipPath}`,
    `--chrome-skip-submit-review=${options.draft ? 'true' : 'false'}`,
    `--chrome-cancel-pending=${options.cancelPending ? 'true' : 'false'}`,
    `--dry-run=${options.dryRun ? 'true' : 'false'}`,
  ];
}

function printHelp() {
  console.log(`Usage: pnpm publish:chrome [-- <flags>]

Packages and uploads the Chrome extension to the Chrome Web Store via API v2.
By default:
  1. Verifies required Chrome Web Store credentials (.env.submit or env vars)
  2. Verifies a clean git working tree
  3. Runs pnpm check, pnpm typecheck, pnpm test:run, and pnpm zip
  4. Uploads .output/<name>-<version>-chrome.zip and submits it for review

Flags:
  --dry-run          Validate credentials & build zip without uploading or submitting
  --draft            Upload the zip as a draft without submitting for review
  --cancel-pending   Cancel any in-flight Chrome Web Store review before submitting
  --allow-dirty      Allow publishing with uncommitted local git changes
  --skip-checks      Skip pnpm check / typecheck / test:run (used when CI ran them)
  --skip-zip         Skip pnpm zip and reuse existing .output/<name>-<version>-chrome.zip
  --status           Query current published and review status from Chrome Web Store
  -h, --help         Show this help message
`);
}

function runCommand(command, args, env, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    env,
    stdio: 'inherit',
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function assertCleanGitTree(cwd) {
  const output = execFileSync('git', ['status', '--porcelain'], {
    cwd,
    encoding: 'utf8',
  }).trim();

  if (output.length > 0) {
    console.error(
      'Error: Git working tree has uncommitted changes.\n' +
        'Commit or stash your changes before publishing, or re-run with --allow-dirty.\n\n' +
        output,
    );
    process.exit(1);
  }
}

function main() {
  const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    printHelp();
    return;
  }

  const envFilePath = resolve(rootDir, '.env.submit');
  const submitEnv = loadSubmitEnv(process.env, envFilePath);
  const missing = findMissingEnvVars(submitEnv);

  if (missing.length > 0) {
    console.error(
      `Error: Missing required Chrome Web Store environment variable(s): ${missing.join(', ')}\n` +
        'Run `pnpm publish:chrome:init` or copy `.env.submit.example` to `.env.submit`.\n' +
        'See docs/publishing.md for setup instructions.',
    );
    process.exit(1);
  }

  const wxtBin = resolve(rootDir, 'node_modules', '.bin', 'wxt');

  if (options.status) {
    runCommand(wxtBin, buildWxtSubmitArgs(options), submitEnv, rootDir);
    return;
  }

  if (!options.allowDirty) {
    assertCleanGitTree(rootDir);
  }

  const packageJson = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));

  if (!options.skipChecks) {
    runCommand('pnpm', ['check'], submitEnv, rootDir);
    runCommand('pnpm', ['typecheck'], submitEnv, rootDir);
    runCommand('pnpm', ['test:run'], submitEnv, rootDir);
  }

  if (!options.skipZip) {
    runCommand('pnpm', ['zip'], submitEnv, rootDir);
  }

  const zipPath = resolveZipPath(rootDir, packageJson);
  if (!existsSync(zipPath)) {
    console.error(`Error: Expected packaged extension zip not found at ${zipPath}`);
    process.exit(1);
  }

  const mode = options.dryRun
    ? 'dry-run (auth check only)'
    : options.draft
      ? 'draft upload (skip review submission)'
      : 'upload & submit for review';
  console.log(`\nPublishing ${packageJson.name} v${packageJson.version} [${mode}]`);
  console.log(`Package: ${zipPath}\n`);

  runCommand(wxtBin, buildWxtSubmitArgs(options, zipPath), submitEnv, rootDir);
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  try {
    main();
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
