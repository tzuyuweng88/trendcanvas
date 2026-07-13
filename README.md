# TrendCanvas

TrendCanvas is a local-first qualitative analysis workspace for researchers working with interviews, field notes, and other qualitative data. It helps researchers move from transcript excerpts to observations, trends, memos, evidence boards, and theory-building, while keeping project data in user-controlled local folders.

## What Is TrendCanvas?

TrendCanvas is designed around the interpretive workflow of qualitative research:

```text
Transcript -> Highlight -> Observation -> Trend -> Memo -> Evidence Board -> Finding/Contribution
```

Rather than treating analysis as only a code-management task, TrendCanvas keeps evidence, interpretation, and paper-writing structure close together. Researchers can read transcripts, highlight excerpts, write analytic observations, connect observations to trends, develop memos, and export project backups for review or writing.

## Why TrendCanvas?

Many qualitative tools are strong at managing codes. Researchers also need a space to reason across evidence: to compare excerpts, notice repeated patterns, preserve exact quotes, refine trend names, and prepare findings for papers.

TrendCanvas explores that middle space between transcript annotation, research notebook, and theory-building workspace. It is especially oriented toward HCI, health informatics, CSCW, design research, and other qualitative workflows where findings emerge through close reading, memoing, and careful evidence organization.

## Key Features

- Local-first project folders
- Editable Markdown and text transcripts
- Participant and document metadata
- Highlight-to-observation workflow
- Tags and trends
- Trend suggestions and merge
- Transcript, observation, and trend memos
- Evidence Board / Thinking Canvas for organizing analysis
- Quote review for paper writing
- Complete project export backup
- Markdown exports for analysis and writing workflows

## How It Works

TrendCanvas runs locally in the browser through a local development server. The browser is the interface; project data is stored locally.

- In **Folder Mode**, TrendCanvas saves project files to a folder the user chooses.
- In **Browser Mode**, TrendCanvas stores project data in IndexedDB inside the current browser profile.
- By default, there is no backend server, remote database, login system, telemetry, analytics, or built-in AI service.

Folder Mode creates a project structure like this:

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

Folder Mode is the recommended workflow for research projects because the project remains visible as ordinary files that can be backed up, inspected, and archived.

## Recommended Workflow

### Start

1. Run the app locally.
2. Open the local URL shown in the terminal.
3. Choose Folder Mode.
4. Select or create a private project folder.

### During Analysis

1. Import or create a transcript.
2. Edit transcript text if needed.
3. Highlight an excerpt.
4. Create an observation connected to that quote.
5. Add tags and link the observation to a trend.
6. Write transcript, observation, or trend memos.
7. Review evidence in the Thinking Canvas and notebook views.

### End

1. Confirm the save status says `Saved at [time]`.
2. Export a project backup.
3. Store the backup in an approved private location.
4. Stop the local development server when finished.

## Privacy And Data Ownership

TrendCanvas does not upload research data by default. In Folder Mode, project data is saved to the local folder selected by the user. In Browser Mode, project data is stored in the current browser profile.

If a project folder is placed in Google Drive, OneDrive, Dropbox, iCloud Drive, or another synced location, that service may sync the files independently of TrendCanvas. Researchers should choose storage locations that match their IRB, consent, institutional, and data-management requirements.

Real transcripts, participant metadata, project folders, exported backups, observations, tags, trends, memos, and screenshots containing private research data should not be committed to GitHub.

See [PRIVACY.md](PRIVACY.md) for a more detailed privacy and storage note.

## Installation

### 1. Install Node.js

Install the LTS version of Node.js.

### 2. Clone Or Download The Repository

Use Git:

```bash
git clone <repository-url>
cd TrendCanvas
```

Or download the repository as a ZIP file and open a terminal in the extracted folder.

### 3. Install Dependencies

```bash
npm install
```

### 4. Run TrendCanvas

```bash
npm run dev
```

Open the local URL shown in the terminal, usually:

```text
http://localhost:5173/
```

If another port is shown, use the exact URL from the terminal.

### 5. Use Folder Mode For Research Projects

Create a private project folder outside the app source-code folder, for example:

```text
Documents/TrendCanvas_Projects/My_Study
```

## Current Status

TrendCanvas is an early local-first research tool and active MVP. It is best suited for individual qualitative analysis on a local machine.

Current limitations:

- Collaboration and cloud-hosted project sync are not included by default.
- Folder Mode works best in Chromium-based browsers because it uses the File System Access API.
- Browser Mode depends on the current browser profile and should be backed up regularly.
- Synced folders can create conflict copies if the same project is edited from multiple computers.
- Markdown and plain text transcripts are supported.
- PDF, OCR, audio transcription, backend collaboration, automatic AI analysis, and packaged desktop installation are not part of the current release.

Use Folder Mode for research projects and export backups regularly.

## Roadmap

Possible future directions include:

- Richer evidence board workflows
- Stronger quote bank search and export
- More structured finding and contribution support
- Optional local AI support
- Collaboration workflows
- Packaged desktop app distribution

These are future directions, not current features.

## Troubleshooting

### The local URL does not open

Check that `npm run dev` is still running. If the terminal process stopped, run it again.

### `npm` is not found

Install Node.js LTS, then reopen the terminal and try again.

### The port changed from 5173 to 5174

This is normal if another process is already using port 5173. Open the exact URL shown in the terminal.

### TrendCanvas asks to reconnect the project folder

Browsers control folder permissions. Choose the same project folder again. The project files remain in the folder even when reconnect is required.

### Data is not visible after reload

Check the current mode in the top bar.

- In Folder Mode, reconnect the same project folder.
- In Browser Mode, confirm you are using the same browser, browser profile, hostname, and port.
- Use `Check Project Storage` from the app utilities menu.

## GitHub Safety

GitHub should contain app source code, documentation, tests, and synthetic sample data only.

Before every public commit or push:

```bash
npm test
npm run build
git status
```

Review the changed files and use [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

## Verification

```bash
npm test
npm run build
```

## License

No open-source license has been chosen yet. MIT is a good default if broad reuse is the goal, but the project owner should approve the license before adding it.
