// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildWxtSubmitArgs,
  findMissingEnvVars,
  loadSubmitEnv,
  normalizePrivateKey,
  parseArgs,
  REQUIRED_ENV_VARS,
  resolveZipPath,
} from './publish-chrome.mjs';

describe('publish-chrome helpers', () => {
  describe('parseArgs', () => {
    it('returns all flags false by default', () => {
      expect(parseArgs([])).toEqual({
        dryRun: false,
        draft: false,
        cancelPending: false,
        allowDirty: false,
        skipChecks: false,
        skipZip: false,
        status: false,
        help: false,
      });
    });

    it('parses supported flags', () => {
      expect(
        parseArgs(['--dry-run', '--draft', '--cancel-pending', '--allow-dirty', '--skip-checks']),
      ).toMatchObject({
        dryRun: true,
        draft: true,
        cancelPending: true,
        allowDirty: true,
        skipChecks: true,
        skipZip: false,
        status: false,
        help: false,
      });
    });

    it('supports -h and --help', () => {
      expect(parseArgs(['-h']).help).toBe(true);
      expect(parseArgs(['--help']).help).toBe(true);
    });

    it('throws on unknown flags', () => {
      expect(() => parseArgs(['--bogus'])).toThrow(/Unknown option\(s\): --bogus/);
    });
  });

  describe('normalizePrivateKey', () => {
    it('converts literal \\n sequences into real newlines and trims whitespace', () => {
      const escaped = '  -----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n  ';
      expect(normalizePrivateKey(escaped)).toBe(
        '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----',
      );
    });

    it('preserves multiline PEM values as-is', () => {
      const pem = '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n';
      expect(normalizePrivateKey(pem)).toBe(
        '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----',
      );
    });
  });

  describe('loadSubmitEnv', () => {
    it('loads .env.submit values without overriding existing process env vars', () => {
      const dir = mkdtempSync(join(tmpdir(), 'publish-chrome-test-'));
      try {
        const envFile = join(dir, '.env.submit');
        writeFileSync(
          envFile,
          [
            'CHROME_EXTENSION_ID=from-file-ext',
            'CHROME_PUBLISHER_ID=from-file-pub',
            'CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL=bot@example.iam.gserviceaccount.com',
            'CHROME_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\nKEYDATA\\n-----END PRIVATE KEY-----\\n"',
          ].join('\n'),
        );

        const merged = loadSubmitEnv(
          {
            CHROME_EXTENSION_ID: 'from-process-ext',
            CHROME_PUBLISHER_ID: '',
          },
          envFile,
        );

        expect(merged.CHROME_EXTENSION_ID).toBe('from-process-ext');
        expect(merged.CHROME_PUBLISHER_ID).toBe('from-file-pub');
        expect(merged.CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL).toBe(
          'bot@example.iam.gserviceaccount.com',
        );
        expect(merged.CHROME_SERVICE_ACCOUNT_PRIVATE_KEY).toBe(
          '-----BEGIN PRIVATE KEY-----\nKEYDATA\n-----END PRIVATE KEY-----',
        );
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('normalizes private keys provided directly via process env when no .env.submit exists', () => {
      const merged = loadSubmitEnv(
        {
          CHROME_SERVICE_ACCOUNT_PRIVATE_KEY: 'LINE1\\nLINE2\\n',
        },
        '/nonexistent/.env.submit',
      );

      expect(merged.CHROME_SERVICE_ACCOUNT_PRIVATE_KEY).toBe('LINE1\nLINE2');
    });
  });

  describe('findMissingEnvVars', () => {
    it('returns all required vars when env is empty', () => {
      expect(findMissingEnvVars({})).toEqual(REQUIRED_ENV_VARS);
    });

    it('returns empty array when all required vars are populated', () => {
      const env = Object.fromEntries(REQUIRED_ENV_VARS.map((key) => [key, 'value']));
      expect(findMissingEnvVars(env)).toEqual([]);
    });

    it('treats whitespace-only values as missing', () => {
      const env = Object.fromEntries(REQUIRED_ENV_VARS.map((key) => [key, 'value']));
      env.CHROME_PUBLISHER_ID = '   ';
      expect(findMissingEnvVars(env)).toEqual(['CHROME_PUBLISHER_ID']);
    });
  });

  describe('resolveZipPath', () => {
    it('resolves the exact versioned WXT Chrome zip path', () => {
      expect(resolveZipPath('/repo', { name: 'bookmarks-cards', version: '3.2.1' })).toBe(
        '/repo/.output/bookmarks-cards-3.2.1-chrome.zip',
      );
    });
  });

  describe('buildWxtSubmitArgs', () => {
    it('builds default submit args for Chrome Web Store API v2', () => {
      expect(buildWxtSubmitArgs(parseArgs([]), '/repo/.output/app-1.0.0-chrome.zip')).toEqual([
        'submit',
        '--chrome-api-version=v2',
        '--chrome-zip=/repo/.output/app-1.0.0-chrome.zip',
        '--chrome-skip-submit-review=false',
        '--chrome-cancel-pending=false',
        '--dry-run=false',
      ]);
    });

    it('sets draft, cancel-pending, and dry-run flags when requested', () => {
      expect(
        buildWxtSubmitArgs(
          parseArgs(['--draft', '--cancel-pending', '--dry-run']),
          '/repo/.output/app-1.0.0-chrome.zip',
        ),
      ).toEqual([
        'submit',
        '--chrome-api-version=v2',
        '--chrome-zip=/repo/.output/app-1.0.0-chrome.zip',
        '--chrome-skip-submit-review=true',
        '--chrome-cancel-pending=true',
        '--dry-run=true',
      ]);
    });

    it('builds status subcommand args when --status is passed', () => {
      expect(buildWxtSubmitArgs(parseArgs(['--status']))).toEqual([
        'submit',
        'status',
        '--chrome-api-version=v2',
      ]);
    });
  });
});
