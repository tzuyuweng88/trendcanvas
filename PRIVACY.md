# Privacy And Data Ownership

TrendCanvas is designed as local-first qualitative research software. The default architecture keeps project data under the researcher's control.

## Local-First Architecture

TrendCanvas runs in the browser through a local development server. The browser provides the interface; TrendCanvas does not upload research data to a TrendCanvas backend by default.

There is no remote database, login system, telemetry, analytics, or built-in AI service in the current release.

## Folder Mode

Folder Mode uses the browser File System Access API. The researcher selects a local project folder, and TrendCanvas saves project files there.

This is the recommended mode for research projects because transcripts, observations, memos, trends, and project metadata remain visible as files in a user-controlled folder.

Browsers may require the folder to be reselected after reload or restart. Reconnection is a browser permission step; it does not mean the project files have been removed.

## Browser Mode

Browser Mode stores project data in IndexedDB inside the current browser profile.

Browser Mode can persist across refreshes, browser restarts, app restarts, and computer restarts, provided browser site data is not cleared. It is useful for testing and lightweight exploration, but Folder Mode plus exported backups is recommended for research projects.

Browser Mode data may be lost if:

- browser or site data is cleared
- private/incognito browsing is used
- a different browser profile, hostname, or port is used
- browser storage is corrupted or removed by quota management

## Cloud-Synced Folders

TrendCanvas can save to folders that are also managed by Google Drive, OneDrive, Dropbox, iCloud Drive, or similar tools. Those services may sync, copy, retain, or share files according to their own settings.

That syncing behavior is independent of TrendCanvas. Researchers should choose storage locations that match their IRB, institutional, consent, and data-management requirements.

## GitHub And Public Repositories

GitHub should contain app code, documentation, tests, and synthetic sample data only.

Do not commit:

- real transcripts
- participant metadata
- observations from a study
- tags, trends, or memos from a study
- project folders
- exported backups
- screenshots containing private data
- `.env` files
- API keys

Review `git status` before every commit or push.

## Research Data Responsibilities

Researchers are responsible for following their own ethics, IRB, consent, and data-management requirements.

Recommended practices:

- de-identify transcripts before analysis whenever possible
- avoid storing direct identifiers in project files
- use Folder Mode for research projects
- export a project backup after each analysis session
- store backups in approved private locations
- avoid editing the same synced project folder from multiple computers at once
- review repository changes before sharing code publicly
