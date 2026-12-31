import { requireIdentity } from "../cursor/identity";

export async function requireViewer(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return identity;
}

export function jsonHeaders(): HeadersInit {
  return { "cache-control": "private, no-store" };
}
