import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cleanSubjectDisplay,
  formatTimezoneLabel,
  parseSenderDisplay,
} from "../src/lib/display-format.ts";
import {
  getCompactDueLabel,
  getUrgencyBadgeClass,
  getUrgencyTier,
} from "../src/lib/urgency.ts";

describe("display-format helpers", () => {
  it("strips leading Fwd/Re prefixes and trailing -Reg noise without emptying valid strings", () => {
    assert.equal(
      cleanSubjectDisplay("Fwd: Re: Hackathon Registration -Reg"),
      "Hackathon Registration",
    );
    assert.equal(
      cleanSubjectDisplay("RE: Quiz 2 Schedule – Reg."),
      "Quiz 2 Schedule",
    );
    assert.equal(cleanSubjectDisplay("Lab Manual"), "Lab Manual");
    assert.equal(cleanSubjectDisplay("Fwd: "), "Fwd:");
  });

  it("parses verbose mailing-list From headers into clean sender names", () => {
    assert.deepEqual(
      parseSenderDisplay(
        "'Director Student Welfare' via B.Tech 2026 <26bbs@college.edu>",
      ),
      {
        displayName: "Director Student Welfare",
        raw: "'Director Student Welfare' via B.Tech 2026 <26bbs@college.edu>",
      },
    );
    assert.equal(
      parseSenderDisplay('"Placement Cell" <cdc@college.edu>').displayName,
      "Placement Cell",
    );
    assert.equal(
      parseSenderDisplay("<noreply@college.edu>").displayName,
      "noreply@college.edu",
    );
    assert.equal(parseSenderDisplay("").displayName, "Unknown sender");
  });

  it("formats legacy Asia/Calcutta and other IANA timezones cleanly", () => {
    assert.equal(formatTimezoneLabel("Asia/Calcutta", "short"), "IST");
    assert.equal(
      formatTimezoneLabel("Asia/Calcutta", "full"),
      "Asia/Kolkata (IST)",
    );
    assert.equal(formatTimezoneLabel("Asia/Kolkata", "short"), "IST");
    assert.equal(formatTimezoneLabel(null, "short"), "UTC");
    assert.match(formatTimezoneLabel("America/New_York", "full"), /America\/New_York/);
  });
});

describe("urgency tiering helpers", () => {
  it("maps days left to semantic Rose/Amber/Indigo/Neutral tiers", () => {
    assert.equal(getUrgencyTier(-2), "rose");
    assert.equal(getUrgencyTier(0), "rose");
    assert.equal(getUrgencyTier(1), "amber");
    assert.equal(getUrgencyTier(3), "amber");
    assert.equal(getUrgencyTier(4), "indigo");
    assert.equal(getUrgencyTier(7), "indigo");
    assert.equal(getUrgencyTier(8), "neutral");
    assert.equal(getUrgencyTier(null), "neutral");

    assert.match(getUrgencyBadgeClass(0), /rose/);
    assert.match(getUrgencyBadgeClass(1), /amber/);
    assert.match(getUrgencyBadgeClass(5), /indigo/);
    assert.match(getUrgencyBadgeClass(14), /zinc/);
  });

  it("formats compact due labels accurately", () => {
    assert.equal(getCompactDueLabel(-3), "3d overdue");
    assert.equal(getCompactDueLabel(-1), "1d overdue");
    assert.equal(getCompactDueLabel(0), "Today");
    assert.equal(getCompactDueLabel(1), "Tomorrow");
    assert.equal(getCompactDueLabel(5), "5d");
  });
});
