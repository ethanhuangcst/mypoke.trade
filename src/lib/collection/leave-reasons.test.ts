import { describe, expect, it } from "vitest";
import { parseLeaveReason } from "./leave-reasons";

describe("parseLeaveReason", () => {
  it("should_accept_sold_without_note", () => {
    expect(parseLeaveReason({ leaveReasonCode: "sold" })).toEqual({
      leaveReasonCode: "sold",
      leaveNote: null,
    });
  });

  it("should_require_note_when_other", () => {
    expect(() =>
      parseLeaveReason({ leaveReasonCode: "other", leaveNote: "  " }),
    ).toThrow("LEAVE_NOTE_REQUIRED");
  });

  it("should_trim_note_when_other", () => {
    expect(
      parseLeaveReason({ leaveReasonCode: "other", leaveNote: " gift " }),
    ).toEqual({ leaveReasonCode: "other", leaveNote: "gift" });
  });
});
