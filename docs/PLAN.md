# College Dashboard: Project Plan

A private web app for one user (me), used on an Android phone and a laptop.

## Stack
Next.js (TypeScript), Tailwind CSS, shadcn/ui, Supabase (database, login, storage),
Google Apps Script (college email), Gemini with Groq as backup, Open-Meteo,
GitHub API, installable web app (PWA). Code on GitHub, hosted on Render (free).

## Pages
**Home:** alerts, weather and rain warning, current and next class, upcoming
deadlines, and links to every section.

**Timetable:** the day's classes with time, subject, course code, room and teacher.
Current class highlighted. Labs as long blocks. I can mark a holiday, or set a
Saturday to follow any weekday. Filled by uploading documents, with a preview.

**Syllabus:** upload per course. Course > chapters > subtopics as a checklist,
with a progress bar.

**Mails:** tabs for Clubs, Subjects (one sub-tab per course), Events (by event date),
Placements & Internships, Exams & Assignments, Class Notices, Professors,
Admin & Fees, Opportunities, Campus Life, Other.
Every mail is listed with received date, plus event date and deadline if present.
Link to the original. I can move a mail; unsure ones are marked "Needs review".

**To-do:** my own tasks plus deadlines found in mails.

**Exams:** countdown with syllabus progress for each exam.

**GitHub:** repositories, recent commits, open issues and pull requests (read only).

## Rules for data
- Apps Script sends new mail to the app hourly. It marks a mail as sent only after
  the app confirms, so it retries while Render is waking up.
- If Gemini hits its limit, use Groq. If both fail, keep mails as "waiting".
- Login: email and password, public sign-up disabled.
- API for my other projects under `/api/v1`, protected by API keys, with JSON and
  CSV export.

## Alerts shown in the app
AI limit reached, mails waiting, mail sync stopped (show last success),
upload or database error, GitHub token expired.

## Stages
1. Setup, login, home page, alerts, first Render deployment
2. Timetable and weather
3. Syllabus tracker
4. Email sorting with backup AI
5. To-do list and exam countdown
6. GitHub page and API for other projects

## Later (do not build yet)
Attendance, placement tracker, Telegram alerts, subject notes, CGPA, expenses,
calendar reminders.

## Open items
- Does the college account allow Apps Script to read Gmail?
- Timetable and syllabus documents
