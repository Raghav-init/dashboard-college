import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_HACKATHON_TRACK,
  HACKATHON_TRACKS,
  MAIL_TABS,
} from "../src/features/mails/config.ts";
import {
  applyRealtimeMailChange,
  getEffectiveHackathonTrack,
  getHiddenDaysLeft,
  mailBelongsToCategory,
  shouldAutoHideMail,
  shouldPermanentlyDeleteHidden,
  sortMailsForTab,
} from "../src/features/mails/logic.ts";
import {
  getSafeGmailUrl,
  isOtpOrPasswordEmail,
  sanitizeEmailText,
} from "../src/features/mails/privacy.ts";
import {
  aiSortedMailSchema,
  draftedRuleSchema,
  incomingMailSyncSchema,
  mailFilterPromptSchema,
} from "../src/features/mails/schema.ts";
import type { MailItem } from "../src/features/mails/types.ts";

function makeMail(overrides: Partial<MailItem> = {}): MailItem {
  return {
    id: "m-1",
    gmail_message_id: "g-1",
    subject: "Sample mail",
    sender: "club@example.edu",
    summary: "Short summary",
    category: "Other",
    categories: ["Other"],
    hackathon_track: null,
    course_code: null,
    received_at: "2026-12-27T06:00:00.000Z",
    event_date: null,
    deadline_date: null,
    gmail_url: null,
    needs_review: false,
    status: "sorted",
    is_read: false,
    read_at: null,
    is_hidden: false,
    hidden_at: null,
    hidden_reason: null,
    prevent_auto_hide: false,
    tabs_manually_set: false,
    last_error: null,
    ...overrides,
  };
}

describe("fixed mail tab config", () => {
  it("defines the exact tab order and Software-first Hackathon tracks", () => {
    assert.deepEqual(MAIL_TABS, [
      "All",
      "Subjects",
      "Academic",
      "Club Recruitment",
      "Club Events",
      "Hackathons",
      "Placements & Internships",
      "OD",
      "Workshops & Talks",
      "Admin & Fees",
      "Other",
    ]);
    assert.deepEqual(HACKATHON_TRACKS, ["Software", "Hardware"]);
    assert.equal(DEFAULT_HACKATHON_TRACK, "Software");
  });
});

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

describe("multi-tab sorting & AI schemas", () => {
  it("supports a club hackathon appearing in BOTH Club Events and Hackathons with default Software track", () => {
    const parsed = aiSortedMailSchema.safeParse({
      ignore: false,
      categories: ["Club Events", "Hackathons", "Club Events"],
      summary: "24-hour coding hackathon hosted by Coding Club",
      event_date: "2027-01-15",
      deadline_date: "bad-date",
      needs_review: false,
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.deepEqual(parsed.data.categories, ["Club Events", "Hackathons"]);
      assert.equal(parsed.data.category, "Club Events");
      assert.equal(parsed.data.hackathon_track, "Software");
      assert.equal(parsed.data.deadline_date, null);
    }

    const mail = makeMail({
      categories: ["Club Events", "Hackathons"],
      category: "Club Events",
      hackathon_track: null,
    });
    assert.equal(mailBelongsToCategory(mail, "Club Events"), true);
    assert.equal(mailBelongsToCategory(mail, "Hackathons"), true);
    assert.equal(mailBelongsToCategory(mail, "OD"), false);
    assert.equal(getEffectiveHackathonTrack(mail), "Software");
  });

  it("validates sync batch, filter prompt, and drafted rules", () => {
    assert.equal(
      incomingMailSyncSchema.safeParse({
        emails: [{ gmail_message_id: "msg-1", subject: "Hackathon" }],
      }).success,
      true,
    );
    assert.equal(
      mailFilterPromptSchema.safeParse("Hide spam newsletters.").success,
      true,
    );
    assert.equal(
      mailFilterPromptSchema.safeParse("x".repeat(2001)).success,
      false,
    );
    assert.equal(
      draftedRuleSchema.safeParse({ rule: "Hide promotional course ads." })
        .success,
      true,
    );
  });

  it("sorts Club Events and Hackathons by event_date ascending", () => {
    const later = makeMail({
      id: "m1",
      event_date: "2027-02-01",
      categories: ["Club Events"],
    });
    const sooner = makeMail({
      id: "m2",
      event_date: "2027-01-05",
      categories: ["Club Events"],
    });
    assert.deepEqual(
      sortMailsForTab("Club Events", [later, sooner]).map((m) => m.id),
      ["m2", "m1"],
    );
    assert.deepEqual(
      sortMailsForTab("Hackathons", [later, sooner]).map((m) => m.id),
      ["m2", "m1"],
    );
  });
});

describe("auto-cleanup, restored protection & 7-day deletion", () => {
  const now = new Date("2026-12-28T05:00:00.000Z"); // 10:30 AM IST on Dec 28

  it("hides after deadline or event passes, and keeps upcoming events/deadlines past 20 days", () => {
    assert.deepEqual(
      shouldAutoHideMail(
        makeMail({ deadline_date: "2026-12-27" }),
        now,
        "Asia/Kolkata",
      ),
      { hide: true, reason: "passed_deadline" },
    );

    assert.deepEqual(
      shouldAutoHideMail(
        makeMail({ event_date: "2026-12-27" }),
        now,
        "Asia/Kolkata",
      ),
      { hide: true, reason: "passed_event" },
    );

    // Keeps mail if event passed but a deadline is still upcoming
    assert.deepEqual(
      shouldAutoHideMail(
        makeMail({ event_date: "2026-12-27", deadline_date: "2026-12-30" }),
        now,
        "Asia/Kolkata",
      ),
      { hide: false, reason: null },
    );

    assert.deepEqual(
      shouldAutoHideMail(
        makeMail({
          received_at: "2026-11-01T00:00:00.000Z",
          event_date: "2027-01-05",
        }),
        now,
        "Asia/Kolkata",
      ),
      { hide: false, reason: null },
    );

    assert.deepEqual(
      shouldAutoHideMail(
        makeMail({ received_at: "2026-12-01T00:00:00.000Z" }),
        now,
        "Asia/Kolkata",
      ),
      { hide: true, reason: "older_than_20_days" },
    );
  });

  it("never auto-hides a restored mail", () => {
    assert.deepEqual(
      shouldAutoHideMail(
        makeMail({
          received_at: "2026-10-01T00:00:00.000Z",
          deadline_date: "2026-10-10",
          prevent_auto_hide: true,
        }),
        now,
        "Asia/Kolkata",
      ),
      { hide: false, reason: null },
    );
  });

  it("permanently deletes hidden mails after 7 days (both rule & cleanup)", () => {
    const eightDaysAgo = new Date(
      now.getTime() - 8 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const threeDaysAgo = new Date(
      now.getTime() - 3 * 24 * 60 * 60 * 1000,
    ).toISOString();

    assert.equal(
      shouldPermanentlyDeleteHidden(
        makeMail({
          is_hidden: true,
          hidden_at: eightDaysAgo,
          hidden_reason: "user_rule",
        }),
        now,
      ),
      true,
    );
    assert.equal(
      shouldPermanentlyDeleteHidden(
        makeMail({
          is_hidden: true,
          hidden_at: threeDaysAgo,
          hidden_reason: "cleanup",
        }),
        now,
      ),
      false,
    );
    assert.equal(getHiddenDaysLeft(threeDaysAgo, now), 4);
  });
});

describe("cross-device Realtime mail merging", () => {
  it("handles INSERT, UPDATE (read/hidden/tabs), and DELETE cleanly", () => {
    const base = [makeMail({ id: "m1", is_read: false })];

    const inserted = applyRealtimeMailChange(
      base,
      "INSERT",
      makeMail({ id: "m2", subject: "New mail", categories: ["OD"] }),
      null,
    );
    assert.equal(inserted.length, 2);

    const updated = applyRealtimeMailChange(
      inserted,
      "UPDATE",
      makeMail({
        id: "m1",
        is_read: true,
        is_hidden: true,
        categories: ["Academic"],
      }),
      null,
    );
    const m1 = updated.find((item) => item.id === "m1");
    assert.equal(m1?.is_read, true);
    assert.equal(m1?.is_hidden, true);
    assert.deepEqual(m1?.categories, ["Academic"]);

    const deleted = applyRealtimeMailChange(updated, "DELETE", null, {
      id: "m2",
    });
    assert.equal(deleted.length, 1);
    assert.equal(deleted[0]?.id, "m1");
  });
});
