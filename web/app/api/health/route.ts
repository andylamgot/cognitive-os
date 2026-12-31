import { llmStatus } from "../../../lib/llm";
import { PRODUCT } from "../../../lib/brand";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    {
      product: PRODUCT,
      llm: llmStatus(),
      xTimelineIngest: "planned",
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
