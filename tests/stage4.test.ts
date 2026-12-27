import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sortMailsForTab } from "../src/features/mails/logic.ts";
import {
  getSafeGmailUrl,
  isOtpOrPasswordEmail,
  sanitizeEmailText,
} from "../src/features/mails/privacy.ts";
import {
  aiSortedMailSchema,
  incomingMailSyncSchema,
  mailFilterPromptSchema,
} from "../src/features/mails/schema.ts";
import type { MailItem } from "../src/features/mails/types.ts";

describe("email privacy scrubber", () => {
  it("skips OTP, verification code, and password reset emails", () => {
    assert.equal(
      isOtpOrPasswordEmail("Your OTP for login", "Code is 482910"),
      true,
    );
    assert.equal(
      isOtpOrPasswordEmail("Account notice", "Please click to reset your password"),
      true,
    );
    assert.equal(
      isOtpOrPasswordEmail("Assignment 2 deadline", "Submit before Friday"),
      false,
    );
  });

  it("removes phone numbers and roll numbers while keeping normal text", () => {
    const cleaned = sanitizeEmailText(
      "Contact +91 9876543210 or Roll No: 22CSB1045 (also 21BCS042) for Lab on 2026-12-30.",
    );
    assert.doesNotMatch(cleaned, /9876543210/);
    assert.doesNotMatch(cleaned, /22CSB1045/);
    assert.doesNotMatch(cleaned, /21BCS042/);
    assert.match(cleaned, /\[phone-removed\]/);
    assert.match(cleaned, /\[roll-removed\]/);
    assert.match(cleaned, /2026-12-30/);
  });

  it("allows only https://mail.google.com links", () => {
    assert.equal(
      getSafeGmailUrl("https://mail.google.com/mail/u/0/#all/abc123"),
      "https://mail.google.com/mail/u/0/#all/abc123",
    );
    assert.equal(getSafeGmailUrl("javascript:alert(1)"), null);
    assert.equal(getSafeGmailUrl("https://evil.example.com/phish"), null);
  });
});

describe("mail schemas and sorting", () => {
  it("validates sync batch, AI sorted JSON with ignore flag, and user filter prompt", () => {
    assert.equal(
      incomingMailSyncSchema.safeParse({
        emails: [
          {
            gmail_message_id: "msg-1",
            subject: "Club meetup",
            body: "Tomorrow at 5 PM",
          },
        ],
      }).success,
      true,
    );

    const parsed = aiSortedMailSchema.safeParse({
      ignore: false,
      category: "Campus & Clubs",
      course_code: null,
      summary: "Annual cultural meetup",
      event_date: "2027-01-10",
      deadline_date: "bad-date",
      needs_review: false,
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.event_date, "2027-01-10");
      assert.equal(parsed.data.deadline_date, null);
      assert.equal(parsed.data.ignore, false);
    }

    const ignored = aiSortedMailSchema.safeParse({
      ignore: true,
      category: "Other",
    });
    assert.equal(ignored.success, true);
    if (ignored.success) {
      assert.equal(ignored.data.ignore, true);
    }

    assert.equal(
      mailFilterPromptSchema.safeParse("Ignore ads and newsletters.").success,
      true,
    );
    assert.equal(
      mailFilterPromptSchema.safeParse("x".repeat(2001)).success,
      false,
    );
  });

  it("sorts Campus & Clubs tab by event_date ascending", () => {
    const sample: MailItem[] = [
      {
        id: "m1",
        gmail_message_id: "g1",
        subject: "Later Event",
        sender: null,
        summary: null,
        category: "Campus & Clubs",
        course_code: null,
        received_at: "2026-12-27T00:00:00Z",
        event_date: "2027-02-01",
        deadline_date: null,
        gmail_url: null,
        needs_review: false,
        status: "sorted",
        last_error: null,
      },
      {
        id: "m2",
        gmail_message_id: "g2",
        subject: "Sooner Event",
        sender: null,
        summary: null,
        category: "Campus & Clubs",
        course_code: null,
        received_at: "2026-12-20T00:00:00Z",
        event_date: "2027-01-05",
        deadline_date: null,
        gmail_url: null,
        needs_review: false,
        status: "sorted",
        last_error: null,
      },
    ];

    assert.deepEqual(
      sortMailsForTab("Campus & Clubs", sample).map((m) => m.id),
      ["m2", "m1"],
    );
  });
});
