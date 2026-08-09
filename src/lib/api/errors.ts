import { NextResponse } from "next/server";

export type ApiErrorBody = {
  error_code: string;
  message_key: string;
  retryable?: boolean;
};

export function apiError(
  status: number,
  error_code: string,
  message_key: string,
  retryable = false,
) {
  const body: ApiErrorBody = { error_code, message_key, retryable };
  return NextResponse.json(body, { status });
}
