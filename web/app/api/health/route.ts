import { llmStatus } from "../../../lib/llm";
import { PRODUCT } from "../../../lib/brand";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    {
      product: PRODUCT,
      llm: llmStatus(),
      xApi: Boolean(process.env.X_BEARER_TOKEN?.trim()),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
