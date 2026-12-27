# Personal API Reference (`/api/v1`)

Each user can access **their own** College Dashboard data from scripts,
shortcuts, or other projects using a personal API key created on
**Settings → API keys for your other projects**.

## Authentication
Send your key in the `Authorization` header:

```text
Authorization: Bearer cdk_<your-key>
```

- Keys are shown **only once** when created. Only a SHA-256 hash is stored.
- Revoke any key anytime from **Settings**.
- A key can only ever read its owner's data.

## Endpoints
Base path: `/api/v1/<resource>`

| Resource | What it returns |
| --- | --- |
| `timetable` | Your saved weekly timetable slots |
| `syllabus` | Your courses, chapters, subtopics, and tick status |
| `todos` | Your personal to-do tasks |
| `exams` | Your exam dates, times, rooms, and linked course ID |
| `mails` | Your active (non-hidden) sorted emails |
| `alerts` | Your dashboard alerts |

## Output formats
- **JSON (default):** `GET /api/v1/todos` or `GET /api/v1/todos?format=json`
- **CSV download:** `GET /api/v1/todos?format=csv`

## Example (`curl`)
```bash
curl -H "Authorization: Bearer cdk_<your-key>" \
  "http://localhost:3000/api/v1/exams?format=json"
```

```bash
curl -H "Authorization: Bearer cdk_<your-key>" \
  "http://localhost:3000/api/v1/timetable?format=csv" -o timetable.csv
```

## Status codes
- `200 OK` — Success
- `401 Unauthorized` — Missing, invalid, or revoked API key
- `404 Not Found` — Unknown resource name
- `503 Service Unavailable` — Server is missing `SUPABASE_SERVICE_ROLE_KEY`
