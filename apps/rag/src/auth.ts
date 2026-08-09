import type { IncomingMessage } from "node:http";

export function isAuthorized(
  req: Pick<IncomingMessage, "headers">,
  expectedToken: string,
): boolean {
  if (!expectedToken) return false;
  const header = req.headers.authorization ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  const alt = req.headers["x-rag-token"];
  const provided =
    bearer ||
    (typeof alt === "string" ? alt : Array.isArray(alt) ? alt[0] : "") ||
    "";
  return provided === expectedToken;
}
