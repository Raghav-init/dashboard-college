# Gmail Sync Setup (Per User)

Each user connects **their own** Gmail account to College Dashboard using
Google Apps Script—no Gmail permission is requested when you sign in.

> **Important:** You **must** create and run this Apps Script inside the exact
> Gmail account whose emails you want to sync (usually your **college Gmail**).
> Your College Dashboard website login itself can be **any** Google account.
> If you have multiple Google accounts signed in, open [script.google.com](https://script.google.com/)
> while switched to your college account before creating the project.

## Steps
1. Open your College Dashboard → **Settings** → **Gmail sync token**.
2. Click **Generate sync token** and copy it immediately (it is shown only once;
   only a SHA-256 hash is stored in the database).
3. Go to [script.google.com](https://script.google.com/) and create a **New project**.
4. Delete the sample code and paste everything from [`Code.gs`](./Code.gs).
5. Open **Project Settings** (gear icon) → **Script properties** → add two properties:
   - `DASHBOARD_URL`: your hosted app URL (e.g., `https://your-app.onrender.com`, no trailing slash)
   - `SYNC_TOKEN`: the token you copied from Settings
6. Open **Editor (`< >`)**, click **Save (`Ctrl + S`)**, select
   `syncNewEmails`, and click **Run** once to grant permission to your own Gmail.
7. Open **Triggers** (clock icon) → **Add Trigger**:
   - Function: `syncNewEmails`
   - Event source: `Time-driven`
   - Type: `Hour timer` → `Every hour` *(or `Minutes timer` → `Every 30 minutes` if you get lots of mail)*
   - Save.

## How it works
- Fetches mail newer than **20 days** without the `DashboardSynced` label,
  whether **read or unread**, in **small batches of 10** to avoid timeouts and
  AI rate limits.
- OTP, verification code, and password-reset emails are skipped inside Gmail
  *and* checked again on the server before anything touches AI.
- Phone numbers and roll numbers are stripped before calling your Gemini/Groq key.
- A message is labeled `DashboardSynced` **only** after the server confirms
  receipt in `acknowledged_ids`. Deferred/unprocessed emails stay unlabeled and
  retry on the next run—never lost.
- Never deletes anything in your Gmail.
- Uses `?authuser=<your-mailbox-email>` on synced Gmail links so clicking
  **Gmail** opens the exact right mailbox on every laptop and phone, even if
  you are signed into multiple Google accounts.
- To disconnect immediately, open **Settings** and click **Revoke token**.
