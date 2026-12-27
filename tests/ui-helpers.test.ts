import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getClassProgress,
  getCourseStripeClass,
} from "../src/features/timetable/colors.ts";

describe("UI helpers: course colors & live class progress", () => {
  it("assigns deterministic stripe classes without hardcoding subjects", () => {
    const first = getCourseStripeClass("CS101");
    const second = getCourseStripeClass("cs101 ");
    assert.equal(first, second);
    assert.match(first, /border-l-/);
    assert.match(getCourseStripeClass(""), /border-l-/);
  });

  it("computes accurate class elapsed and remaining minutes", () => {
    const mid = getClassProgress("09:00", "10:00", 9 * 60 + 15);
    assert.deepEqual(mid, {
      elapsedMinutes: 15,
      totalMinutes: 60,
      remainingMinutes: 45,
      percent: 25,
    });

    const before = getClassProgress("09:00", "10:00", 8 * 60 + 30);
    assert.equal(before?.percent, 0);
    assert.equal(before?.remainingMinutes, 90);

    const after = getClassProgress("09:00", "10:00", 10 * 60 + 15);
    assert.equal(after?.percent, 100);
    assert.equal(after?.remainingMinutes, 0);

    assert.equal(getClassProgress("10:00", "09:00", 9 * 60 + 30), null);
  });
});
