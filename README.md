# Strathmore Virtual Oral Interview Prototype

This is a Vercel-ready front-end prototype for replacing a physical oral interview with a structured virtual interview flow.

## What the prototype does

- Administrator creates an applicant session before the interview.
- Applicant confirms pre-entered details.
- Applicant gets one unsaved practice question.
- Main questions appear one by one.
- The applicant cannot go back after saving an answer.
- Video and audio are recorded through the browser MediaRecorder API.
- Reviewers can listen to responses and complete a scoring sheet.
- Light mode and dark mode are supported.

## Important prototype limitation

This version stores applicant metadata in `localStorage` and recordings in browser `IndexedDB`. That means the prototype works well for demos on one browser, but it is not yet a production cloud submission system.

For a real admissions workflow, connect the same screens to:

- Supabase, Firebase, Vercel Postgres, Neon, or another database for applicant records and reviewer decisions.
- Supabase Storage, S3, Cloudflare R2, or Vercel Blob for recorded media files.
- Authentication for administrators and reviewers.
- Signed upload URLs for applicant recordings.

## How to run locally

Open `index.html` directly in a modern browser, or run a simple local server:

```bash
python -m http.server 3000
```

Then open:

```text
http://localhost:3000
```

## How to deploy on Vercel

1. Create a new GitHub repository.
2. Upload these files to the repository root.
3. Go to Vercel and import the repository.
4. Use the default static deployment settings.
5. Deploy.

The `vercel.json` file rewrites all paths to `index.html`, which keeps the single-page prototype working when links are opened directly.

## Main files

- `index.html`, app shell.
- `styles.css`, Apple/OpenAI-inspired minimal UI, with light and dark theme variables.
- `app.js`, admin workflow, applicant workflow, recording, local storage, reviewer scoring.
- `vercel.json`, Vercel SPA rewrite configuration.

## Suggested production next step

The fastest production path is to keep this UI and add a Supabase backend:

- `applicants` table for applicant details and status.
- `responses` table for response metadata.
- `reviews` table for interviewer decisions.
- `interview-recordings` storage bucket for WebM files.
- Admin sign-in through Supabase Auth.
