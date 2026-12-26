import { streamText } from "ai";
import { z } from "zod";
import { ASK_RULES } from "@/lib/ask";
import { guardAi, MODEL } from "@/server/ai";
import { readJson, safe, say } from "@/server/http";

export const maxDuration = 90;

const bodySchema = z.object({
  facts: z.string().max(20_000),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(8000) })).min(1).max(20),
}).refine((b) => b.messages.at(-1)!.role === "user");

export const POST = safe(async (req: Request) => {
  const no = await guardAi(req);
  if (no) return no;
  const body = await readJson(req, 120_000);
  if (!body.ok) return body.res;
  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success) return say(400, "That question could not be read.");
  const { facts, messages } = parsed.data;

  let failure: unknown;
  const result = streamText({
    model: process.env.AI_FAKE === "1" ? (await import("@/server/fake-model")).fakeModel("Stop the refit ads first. They have brought **1 enquiry** for £195.\n\n- End the bet\n- Write down why") : MODEL.ask,
    instructions: `${ASK_RULES}\n\n<numbers>\n${facts}\n</numbers>`,
    messages,
    maxOutputTokens: 1500,
    maxRetries: 1,
    timeout: 80_000,
    abortSignal: req.signal,
    onError: ({ error }) => { failure = error; console.error("ask failed:", (error as Error)?.name, (error as Error)?.message); },
  });

  // Wait for the first words before promising success, so a refusal can still be a proper error.
  const reader = result.textStream.getReader();
  let first: string | undefined;
  try {
    while (!first) {
      const { done, value } = await reader.read();
      if (done) break;
      first = value;
    }
  } catch (e) {
    failure = e;
  }
  if (!first || failure) return say(502, "No answer came back. Try again in a minute.");

  const enc = new TextEncoder();
  return new Response(
    new ReadableStream({
      start: (c) => c.enqueue(enc.encode(first)),
      async pull(c) {
        try {
          const { done, value } = await reader.read();
          if (!done) return c.enqueue(enc.encode(value));
          // The text simply ends when the model fails halfway. Break the response so the reader is told.
          if (failure) c.error(new Error("cut short"));
          else c.close();
        } catch {
          c.error(new Error("cut short"));
        }
      },
      cancel: () => { void reader.cancel(); },
    }),
    { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } },
  );
});
