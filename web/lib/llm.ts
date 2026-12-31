export type LlmStatus = {
  available: boolean;
  provider: "none" | "openai" | "anthropic";
  model: string | null;
};

export function llmStatus(): LlmStatus {
  if (process.env.OPENAI_API_KEY?.trim()) {
    return {
      available: true,
      provider: "openai",
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
    };
  }
  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    return {
      available: true,
      provider: "anthropic",
      model: process.env.ANTHROPIC_MODEL?.trim() || "claude-3-5-haiku-latest",
    };
  }
  return { available: false, provider: "none", model: null };
}

export async function completeChat(
  system: string,
  messages: { role: "user" | "assistant"; content: string }[],
): Promise<string | null> {
  const status = llmStatus();
  if (!status.available) return null;
  if (status.provider === "openai") {
    const base = process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1";
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: status.model,
        temperature: 0.4,
        messages: [{ role: "system", content: system }, ...messages],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content ?? null;
  }
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY ?? "",
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: status.model,
      max_tokens: 800,
      system,
      messages,
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { content?: { text?: string }[] };
  return data.content?.map((c) => c.text ?? "").join("\n") ?? null;
}

export async function* streamChat(
  system: string,
  messages: { role: "user" | "assistant"; content: string }[],
): AsyncGenerator<string> {
  const text = await completeChat(system, messages);
  if (text == null) return;
  const parts = text.split(/(\s+)/);
  for (const part of parts) {
    yield part;
  }
}
