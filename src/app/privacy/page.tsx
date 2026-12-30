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
    <div className="relative min-h-dvh bg-[var(--bg-canvas)]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
      >
        <div className="canvas-ambient absolute inset-0" />
        <div className="canvas-dots absolute inset-0" />
      </div>

      <header className="pt-safe sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-md font-semibold tracking-tight text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--cta-primary-bg)] text-[var(--cta-primary-text)]">
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-sm sm:text-[15px]">College Dashboard</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeToggle variant="icon" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-elevated)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
        <section className="space-y-1">
          <h1 className="type-t2">Privacy policy</h1>
          <p className="type-t4">
            How your data is stored, processed, and deleted.
          </p>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>What data is stored</CardTitle>
            <CardDescription>
              Every record is scoped to your user ID with Postgres Row Level
              Security (RLS).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-2 pl-5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              <li>
                Your Google basic profile and email address (no Gmail access is
                requested during sign-in).
              </li>
              <li>
                Dashboard alerts and saved preferences such as weather location
                and timezone.
              </li>
              <li>
                Personal Gemini, Groq, and GitHub keys, encrypted server-side
                with AES-256-GCM. Only the last 4 characters are shown in the
                browser.
              </li>
              <li>
                A one-way SHA-256 hash of your Gmail sync token and project API
                keys (raw tokens are shown once on creation).
              </li>
              <li>
                Timetable entries, syllabus checklists, synced email metadata
                and summaries (including direct Gmail links with{" "}
                <code translate="no" className="font-mono text-[var(--text-primary)]">
                  ?authuser=
                </code>
                ), to-do items, exam dates, and uploaded documents processed
                for extraction.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI providers and third-party services</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            <p>
              AI features send submitted content to{" "}
              <strong className="text-[var(--text-primary)]">Google Gemini</strong>{" "}
              (or <strong className="text-[var(--text-primary)]">Groq</strong> as
              backup) using <strong className="text-[var(--text-primary)]">your own API key</strong>.
              The app never falls back to the site owner&apos;s keys.
            </p>
            <p>
              Phone numbers and roll numbers are scrubbed before email text is
              sent to AI, and OTP or password emails are skipped.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Who manages the database</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            <p>
              On a hosted instance, the{" "}
              <strong className="text-[var(--text-primary)]">site owner</strong>{" "}
              manages the hosting server and Supabase database. Because this
              project is MIT open source, you can fork and self-host with your
              own Supabase project and encryption key.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Deleting your account and data</CardTitle>
          </CardHeader>
          <CardContent className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
            <p>
              Replace or delete keys, revoke sync tokens, or permanently delete
              your entire account and all stored data inside{" "}
              <Link
                href="/settings?tab=account"
                className="font-medium text-[var(--accent)] underline-offset-2 hover:underline"
              >
                Settings → Account
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
