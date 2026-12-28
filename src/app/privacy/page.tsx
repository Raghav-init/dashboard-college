import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, LayoutGrid } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Privacy",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-md font-semibold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-solid text-white">
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm sm:text-base">College Dashboard</span>
          </Link>

          <div className="flex items-center gap-3">
            <ThemeToggle variant="icon" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <section className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Privacy policy
          </h1>
          <p className="text-sm text-ink-muted">
            How College Dashboard stores, processes, and deletes your data.
          </p>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>What data is stored</CardTitle>
            <CardDescription>
              Every record belongs only to your user ID and is isolated with
              Postgres Row Level Security (RLS).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-muted">
              <li>
                Your Google account&apos;s basic profile and email address
                (used only to sign you in—no Gmail access is requested during
                login).
              </li>
              <li>
                Dashboard alerts and preferences you save, such as your weather
                location.
              </li>
              <li>
                Your personal Gemini, Groq, and GitHub keys, encrypted on the
                server (AES-256-GCM) before storage. The browser only ever sees
                the last 4 characters.
              </li>
              <li>
                A one-way SHA-256 hash of your personal Gmail sync token (the
                raw token is shown only once and never stored).
              </li>
              <li>
                In later stages: timetable entries, syllabus checklists, synced
                email metadata/content (including direct Gmail links with{" "}
                <code translate="no" className="text-ink">
                  ?authuser=
                </code>{" "}
                so links open the right mailbox when multiple Google accounts
                are signed in), to-do items, exam dates, and files you choose
                to upload.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI providers and third-party services</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm leading-relaxed text-ink-muted">
            <p>
              When AI features are used (sorting emails or reading uploaded
              timetables/syllabi), the submitted content is sent to{" "}
              <strong className="text-ink">Google Gemini</strong> (or{" "}
              <strong className="text-ink">Groq</strong> as backup) using{" "}
              <strong className="text-ink">your own API key</strong>. The app
              never falls back to the site owner&apos;s keys.
            </p>
            <p>
              Before sending email text to an AI provider, phone numbers and
              roll numbers are removed, and OTP or password emails are skipped.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Who manages the database</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm leading-relaxed text-ink-muted">
            <p>
              If you use a hosted copy of this app, the{" "}
              <strong className="text-ink">site owner</strong> manages the
              hosting server and the Supabase database where accounts and
              encrypted keys live.
            </p>
            <p>
              Because this project is open source (MIT License), you can also
              fork the repository and host your own instance using your own
              Supabase project, Google OAuth client, and encryption key.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Deleting your account and data</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm leading-relaxed text-ink-muted">
            <p>
              You can replace or delete your API keys, revoke your Gmail sync
              token, or permanently delete your entire account and all stored
              data anytime from the{" "}
              <Link
                href="/settings"
                className="font-medium text-accent underline-offset-2 hover:underline"
              >
                Settings page
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
