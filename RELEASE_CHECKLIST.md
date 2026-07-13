# TrendCanvas Release Checklist

Use this before every public GitHub commit, tag, release, or push.

## Data Safety

- [ ] No real transcripts
- [ ] No real participant metadata
- [ ] No real observations
- [ ] No real tags or trends from a study
- [ ] No real memos
- [ ] No real canvas/project files
- [ ] No exported backups
- [ ] No `.env` files
- [ ] No API keys
- [ ] No private screenshots

## Checks

- [ ] `npm test` passes
- [ ] `npm run build` passes
- [ ] `git status` reviewed
- [ ] README updated if needed
- [ ] PRIVACY.md still accurate
- [ ] QUICKSTART.md still accurate
- [ ] CONTRIBUTING.md still accurate
- [ ] Only app code, docs, tests, and safe synthetic sample data are included

## Before Pushing

- [ ] Confirm Folder Mode project folders are not inside the repository
- [ ] Confirm `TrendCanvas_Projects/` is ignored
- [ ] Confirm `TrendCanvas_Backups/` is ignored
- [ ] Confirm `dist/` and `node_modules/` are ignored
- [ ] Confirm the final commit file list with the project owner
