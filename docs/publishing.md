# Publishing to the Chrome Web Store

Packaging and uploading **Bookmarks Cards** to the Chrome Web Store uses `wxt zip` and `wxt submit` over the **Chrome Web Store API v2** (Service Account authentication), orchestrated by [`scripts/publish-chrome.mjs`](../scripts/publish-chrome.mjs).

- **Primary flow:** Local CLI via `pnpm publish:chrome`
- **Secondary flow:** Manual GitHub Actions run via `.github/workflows/publish-chrome.yml` (`workflow_dispatch` only — never triggered automatically)

> **Prerequisite:** The Chrome Web Store API only updates existing listings. The initial extension listing must already exist in the Chrome Web Store Developer Dashboard.

---

## One-Time Setup

### 1. Create a Google Cloud Service Account

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
2. Search for **Chrome Web Store API** in **APIs & Services → Library** and click **Enable**.
3. Go to **IAM & Admin → Service Accounts** and click **Create Service Account** (e.g., `bookmarks-cards-publisher`).
   - You do **not** need to assign any Google Cloud IAM roles — publishing permissions are granted in the Chrome Web Store Developer Dashboard instead.
4. Open the created service account → **Keys** tab → **Add Key → Create new key → JSON**.
5. Download the JSON file and store it securely (never commit it to git). You will need its `client_email` and `private_key` values.

### 2. Link the Service Account in the Chrome Web Store Developer Dashboard

1. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/).
2. Note your **Publisher ID** from the dashboard URL:

   ```text
   https://chrome.google.com/webstore/devconsole/<CHROME_PUBLISHER_ID>
   ```
3. Go to **Account** (publisher settings) → **Service Accounts** and add your service account's `client_email`.
4. Open the **Bookmarks Cards** item → **Package** tab and copy the 32-character **Item ID** (`CHROME_EXTENSION_ID`).

### 3. Configure Local Credentials (`.env.submit`)

Either run WXT's interactive setup wizard:

```bash
pnpm publish:chrome:init
```

_(Choose **Chrome Web Store** → **API v2** when prompted.)_

Or copy `.env.submit.example` to `.env.submit` and fill in the 4 variables:

```bash
cp .env.submit.example .env.submit
```

`.env.submit` is gitignored and loaded automatically by `pnpm publish:chrome` and `pnpm publish:chrome:status`. Both single-line `\n`-escaped JSON private keys and multiline PEM strings are supported.

### 4. Verify Credentials Without Uploading

Run a dry run and status check before your first real release:

```bash
pnpm publish:chrome:status
pnpm publish:chrome -- --dry-run
```

---

## Releasing Locally (Primary Flow)

1. Bump `"version"` in `package.json` using date-based versioning (`YY.M.N`: 2-digit year, non-zero-padded month `1`–`12`, and a 0-based monthly release counter — e.g. `26.12.0`, `26.12.1`, `27.1.0`; never zero-pad months as Chrome rejects leading zeros in MV3 manifest versions) and commit your changes.
2. Run:

   ```bash
   pnpm publish:chrome
   ```

By default, `pnpm publish:chrome` will:

1. Validate that all 4 required Chrome Web Store environment variables are set.
2. Verify that your git working tree is clean.
3. Run `pnpm check`, `pnpm typecheck`, `pnpm test:run`, and `pnpm zip`.
4. Upload `.output/bookmarks-cards-<version>-chrome.zip` and submit it for review (auto-publishing once approved). If another review is already in flight, the command fails instead of cancelling it.

### Useful Flags

| Command                                   | Behavior                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------- |
| `pnpm publish:chrome -- --dry-run`        | Run checks, build zip, and verify Chrome Web Store auth without uploading |
| `pnpm publish:chrome -- --draft`          | Upload the zip as a draft without submitting for review                   |
| `pnpm publish:chrome -- --cancel-pending` | Cancel any pending review before submitting the new version               |
| `pnpm publish:chrome -- --allow-dirty`    | Allow running with uncommitted local git changes                          |
| `pnpm publish:chrome:status`              | Display the current published and review status on the Chrome Web Store   |
| `pnpm publish:chrome -- --help`           | Print all supported flags                                                 |

---

## Releasing via GitHub Actions (Manual Trigger)

The `.github/workflows/publish-chrome.yml` workflow is strictly manual (`workflow_dispatch`).

### One-Time GitHub Secrets Setup

In your GitHub repository, open **Settings → Secrets and variables → Actions → Repository secrets** and add:

- `CHROME_EXTENSION_ID`
- `CHROME_PUBLISHER_ID`
- `CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL`
- `CHROME_SERVICE_ACCOUNT_PRIVATE_KEY`

### Triggering a Run

1. Make sure your bumped `package.json` version is pushed to the branch you want to release from.
2. Open the repository's **Actions** tab → **publish-chrome** → **Run workflow**.
3. Optionally toggle `dry_run`, `draft_only`, or `cancel_pending`, then click **Run workflow**.
4. The packaged `.zip` is also attached to the workflow run as a downloadable artifact (`bookmarks-cards-chrome-zip`).
