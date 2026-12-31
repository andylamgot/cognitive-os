import { requireViewer, jsonHeaders } from "../../../lib/auth";
import { listCompanions } from "../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const companions = await listCompanions(identity.sub);
  return Response.json({ companions }, { headers: jsonHeaders() });
}
