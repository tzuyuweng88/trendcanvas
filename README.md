# TrendCanvas

TrendCanvas is a private, local-first workspace for qualitative HCI research. It supports the path from transcript evidence to observations, patterns, trends, theoretical insights, and research contributions.

All research data stays in your browser or a folder you choose. TrendCanvas has no backend, login, analytics, API key, or embedded AI service.

## Start TrendCanvas

You need Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the address shown in the terminal, usually `http://localhost:5173/`.

For a production preview:

```bash
npm run build
npm run preview
```

## Research Workflow

1. Import Markdown or text transcripts with the folder button in the top toolbar.
2. Select a document in the left workspace.
3. Highlight an excerpt in the transcript and choose **Create observation**.
4. Assign a highlight meaning, add tags, and write an analytic observation.
5. Use the research notebook to organize observations into patterns and trends and to write memos.
6. Use the Thinking Canvas to compare participants and develop trends into theoretical insights and contributions.
7. Export an AI analysis packet, codebook, or CHI findings outline as Markdown.

## Browser Project

The default project is saved privately in **IndexedDB** in the current browser profile. It is not saved in React state only, and it is not uploaded to a backend. Existing TrendCanvas version-2 `localStorage` projects are migrated automatically the first time this version opens. The previous `localStorage` value is retained as a recovery source.

Browser project data includes transcripts, participant metadata, highlights, observations, tags, patterns, trends, theoretical insights, contributions, memos, canvas positions, and links.

Use **Export Project** in the top toolbar regularly to create a complete readable JSON backup. Use **Import Project** to restore a version-3 backup.

Clearing browser site data removes the browser project, so keep backups for real studies. Browser mode should be treated like a private notebook with an explicit backup habit.

## Folder Project

Click the project name or **Open project folder** control and choose a local folder. Chromium-based browsers provide the most reliable folder access. Desktop-synced OneDrive and Google Drive folders are supported, but simultaneous editing on multiple computers can produce sync conflicts.

TrendCanvas creates and maintains:

```text
TrendCanvas_Project/
  project.json
  transcripts/
  annotations/
  observations/
  tags/
  patterns/
  trends/
  memos/
  insights/
  contributions/
  canvas/
  exports/
```

Research prose is stored as Markdown. Structured links, source ranges, and canvas positions are stored as JSON. Old TrendCanvas folders with `/observations/TY` are read and migrated in memory before the new structure is written.

Folder projects are the recommended storage mode for real qualitative analysis because the data is visible as normal files. You can store the project folder on your local disk, Desktop, Microsoft OneDrive, or Google Drive desktop sync. Avoid editing the same project from two computers at once.

## What Persists

In browser mode, work should remain after:

- refreshing the browser
- closing and reopening the browser
- stopping `npm run dev` and restarting it
- restarting the computer

In folder mode, work is written to the chosen folder and should remain as long as those files remain available.

## What Can Cause Data Loss

- Clearing browser/site data for `localhost` or the hosted TrendCanvas URL.
- Using a different browser, browser profile, hostname, or port and assuming it has the same browser project.
- Browser private/incognito windows, which can discard storage.
- Browser storage quota or IndexedDB corruption.
- Folder permission being revoked before changes are saved.
- Sync conflicts in OneDrive or Google Drive if the same project is edited in more than one place.
- Deleting or overwriting files inside a folder project.

For private interview work, use folder mode when possible and export a complete JSON backup after each analysis session.

## Install as an App

The production build is a PWA. When served over HTTPS, supported browsers can install TrendCanvas from the browser's install command. The app shell remains available offline after the first successful visit.

The Vite configuration uses relative asset paths, so the generated `dist/` folder can be published to GitHub Pages.

## Privacy and Data Safety

- No project content is sent to a server.
- No telemetry or analytics are included.
- Folder permission is requested only after you choose a folder.
- Browser saves show `Auto-saved`, `Saving`, `Unsaved changes`, `Save failed`, or `Export backup recommended` in the toolbar.
- Transcript annotations retain exact text, character offsets, and surrounding context.
- If an excerpt can no longer be matched after an external transcript edit, its annotation is retained as unresolved instead of silently moving.

## Verification

```bash
npm test
npm run build
```

## Simple Manual Test Checklist

- Open Folder Mode.
- Create a fake transcript.
- Save the transcript and add a little metadata.
- Reload the page.
- Reconnect the folder if the browser asks.
- Confirm the transcript still exists.
- Export Backup.

## Current Limitations

- File System Access API support is strongest in Chromium browsers.
- TrendCanvas is single-researcher software; it does not merge concurrent edits.
- Browser and synced-folder quota, permission, and conflict behavior depend on the browser and sync provider.
- Transcript editing inside the app is intentionally limited; external edits can require annotation re-anchoring.
- The theory canvas stores node positions but does not yet provide free-form drawing or edge-label editing.
- Markdown and plain text are supported. PDF, OCR, audio, backend collaboration, and automatic AI analysis are outside this release.
