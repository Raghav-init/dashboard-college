# Gmail Sync Setup (Per User)

Each user connects **their own** Gmail account to College Dashboard using
Google Apps Script—no Gmail permission is requested when you sign in.

## Steps
1. Open your College Dashboard → **Settings** → **Gmail sync token**.
2. Click **Generate sync token** and copy it immediately (it is shown only once;
   only a SHA-256 hash is stored in the database).
3. Go to [script.google.com](https://script.google.com/) and create a **New project**.
4. Delete the sample code and paste everything from [`Code.gs`](./Code.gs).
5. Open **Project Settings** (gear icon) → **Script properties** → add two properties:
   - `DASHBOARD_URL`: your hosted app URL (e.g., `https://your-app.onrender.com`, no trailing slash)
   - `SYNC_TOKEN`: the token you copied from Settings
6. Save, select `syncNewEmails`, and click **Run** once to grant permission to
   your own Gmail.
7. Open **Triggers** (clock icon) → **Add Trigger**:
   - Function: `syncNewEmails`
   - Event source: `Time-driven`
   - Type: `Hour timer` → `Every hour`
   - Save.

## Safety notes
- OTP, verification code, and password-reset emails are skipped inside Gmail
  *and* checked again on the server before anything touches AI.
- Phone numbers and roll numbers are stripped before calling your Gemini/Groq key.
- A message is labeled `DashboardSynced` only after the dashboard confirms
  receipt, so it retries safely if your free Render server is waking up.
- To disconnect immediately, open **Settings** and click **Revoke token**.
