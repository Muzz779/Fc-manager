import "server-only";

export const say = (status: number, error: string, headers?: HeadersInit) =>
  Response.json({ error }, { status, headers: { "cache-control": "no-store", ...headers } });
export const give = (data: unknown, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

/** Another website must not be able to act as a signed-in visitor. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

/** Reads JSON up to a size limit, counting bytes as they arrive rather than trusting the header. */
export async function readJson(req: Request, maxBytes: number, tooBig = "That is too much to send at once."): Promise<{ ok: true; data: unknown } | { ok: false; res: Response }> {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return { ok: false, res: say(415, "Send JSON.") };
  if (!req.body) return { ok: false, res: say(400, "The request was empty.") };
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return { ok: false, res: say(413, tooBig) };
    }
    parts.push(value);
  }
  try {
    return { ok: true, data: JSON.parse(Buffer.concat(parts).toString("utf8")) };
  } catch {
    return { ok: false, res: say(400, "The request could not be read.") };
  }
}

/** Turns an unreachable database into an answer the app understands, instead of a crash page. */
export const safe = <A extends unknown[]>(handler: (req: Request, ...rest: A) => Promise<Response>) =>
  async (req: Request, ...rest: A): Promise<Response> => {
    try {
      return await handler(req, ...rest);
    } catch (e) {
      console.error(`${req.method} ${new URL(req.url).pathname} failed:`, (e as Error).name, (e as Error).message);
      return say(503, "The account server is not answering. Your work is still saved in this browser.");
    }
  };
