import { generateText, Output } from "ai";
import { z } from "zod";
import { buildPrompt, parseAnswer, SYSTEM_RULES } from "@/lib/studio/brief";
import { formatById } from "@/lib/studio/formats";
import { guardAi, MODEL } from "@/server/ai";
import { give, readJson, safe, say } from "@/server/http";

export const maxDuration = 90;

const text = (max: number) => z.string().max(max);
const bodySchema = z.object({
  format: text(40),
  brief: z.object({ name: text(80), offer: text(600), audience: text(600), proof: text(1000), customerWords: text(1000), avoid: text(400), goal: text(300) }),
});

export const POST = safe(async (req: Request) => {
  const no = await guardAi(req);
  if (no) return no;
  const body = await readJson(req, 30_000);
  if (!body.ok) return body.res;
  const parsed = bodySchema.safeParse(body.data);
  const format = parsed.success ? formatById(parsed.data.format) : undefined;
  if (!parsed.success || !format) return say(400, "That brief could not be read.");

  const schema = z.object(Object.fromEntries(format.fields.map((f) => [f.key, z.array(z.string()).describe(`${f.label}. ${f.count} item(s), ${f.max} characters each at most.`)])));
  try {
    const { output } = await generateText({
      model: process.env.AI_FAKE === "1" ? (await import("@/server/fake-model")).fakeModel(JSON.stringify(Object.fromEntries(format.fields.map((f) => [f.key, [`Draft ${f.key}`.slice(0, f.max)]])))) : MODEL.write,
      instructions: SYSTEM_RULES,
      prompt: buildPrompt(format, parsed.data.brief, false),
      output: Output.object({ schema }),
      maxOutputTokens: 6000,
      maxRetries: 1,
      timeout: 80_000,
      abortSignal: req.signal,
    });
    const fields = parseAnswer(JSON.stringify(output), format);
    return fields ? give({ fields }) : say(502, "The writer came back empty. Try again.");
  } catch (e) {
    if (req.signal.aborted) return say(499, "Stopped.");
    console.error("write failed:", (e as Error).name, (e as Error).message);
    return say(502, "The writer did not answer. Try again in a minute, or copy the prompt into any AI chat.");
  }
});
