# Java Debugging Challenge

An interactive Java debugging activity website with online code execution, automatic student progress tracking, and an Admin Dashboard.

- Students: register, fix 5 broken Java programs, run them online. A program is marked complete only when the output matches the expected output.
- Admin: open `/admin` and sign in with the admin password to see students, progress, times, submitted code, outputs and errors.

Tech: HTML, CSS, JavaScript, Node.js, Express, PostgreSQL, Judge0-compatible Java execution.

## Environment variables (set on Render, never commit them)
`DATABASE_URL`, `ADMIN_PASSWORD`, `JUDGE0_URL` (default `https://ce.judge0.com`), optional `JUDGE0_KEY`, `JUDGE0_HOST`.

## Run locally
```
npm install
DATABASE_URL=postgres://... ADMIN_PASSWORD=test npm start
```
