import { requireViewer, jsonHeaders } from "../../../lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  return Response.json(
    { name: identity.name, email: identity.email, simulated: identity.simulated === true },
    { headers: jsonHeaders() },
  );
}
