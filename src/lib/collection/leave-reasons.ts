import { z } from "zod";

export const LEAVE_REASON_CODES = ["sold", "lost", "other"] as const;
export type LeaveReasonCode = (typeof LEAVE_REASON_CODES)[number];

export const leaveReasonCodeSchema = z.enum(LEAVE_REASON_CODES);

/** Validate leave reason + note (`other` requires non-empty note). */
export function parseLeaveReason(input: {
  leaveReasonCode: string;
  leaveNote?: string | null;
}): { leaveReasonCode: LeaveReasonCode; leaveNote: string | null } {
  const leaveReasonCode = leaveReasonCodeSchema.parse(input.leaveReasonCode);
  const rawNote = (input.leaveNote ?? "").trim();
  if (leaveReasonCode === "other") {
    if (!rawNote) {
      throw new Error("LEAVE_NOTE_REQUIRED");
    }
    return { leaveReasonCode, leaveNote: rawNote };
  }
  return { leaveReasonCode, leaveNote: rawNote || null };
}
