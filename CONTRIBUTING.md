# Contributing To TrendCanvas

TrendCanvas is a local-first qualitative research workspace. Contributions are welcome from researchers, designers, and technical contributors who want to improve privacy-forward tools for qualitative analysis.

## For Contributors

The project values:

- local-first storage
- clear research workflows
- careful evidence traceability
- explicit researcher control
- accessible but professional interfaces
- synthetic examples and privacy-preserving tests

## Privacy-First Contribution Rules

Use synthetic data only in issues, tests, screenshots, documentation, demos, and pull requests.

Do not submit:

- real transcripts
- participant metadata
- observations from a real study
- tags, trends, or memos from a real study
- exported project backups
- screenshots containing private research data
- `.env` files
- API keys

If an example needs qualitative content, make it clearly fictional.

## Development Setup

```bash
npm install
npm run dev
```

## Before Opening A Pull Request

Run:

```bash
npm test
npm run build
git status
```

Confirm that the pull request contains only app code, documentation, tests, and synthetic sample data.

## Design Principles

- Keep the app local-first by default.
- Do not introduce a backend, telemetry, analytics, or remote data transfer without explicit design review.
- Make storage behavior visible and understandable.
- Preserve researcher authorship and control over interpretation.
- Keep transcript evidence traceable from observations, trends, insights, and exports.
- Prefer workflows that help researchers reason across evidence rather than simply manage labels.

## Testing Expectations

Add or update tests when changing:

- persistence
- migrations
- folder storage
- browser storage
- import or export behavior
- observation, tag, trend, memo, insight, or contribution relationships
- backup and recovery behavior
- privacy-sensitive workflows

## Review Checklist

Before merging, reviewers should confirm:

- No real research data is included.
- Examples are synthetic.
- Tests pass with `npm test`.
- The production build passes with `npm run build`.
- Storage and privacy behavior remain accurate in the documentation.
- The change does not upload project data or introduce remote services by default.
