/** Lower-case, hyphenated, no surprises. "Summer Sale" and "summer-sale" must never be two rows in a report. */
export function slug(text: string): string {
  return text
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export function normaliseUrl(raw: string): URL | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) && !/^[^/]+:\d+/.test(text) ? text : `https://${text}`);
    if (!/^https?:$/.test(url.protocol) || !/\.[a-z\d-]{2,}$|^localhost$/i.test(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

export interface LinkParts {
  url: string;
  source: string;
  medium: string;
  campaign: string;
  content?: string;
}

export function trackedLink(parts: LinkParts): string | null {
  const url = normaliseUrl(parts.url);
  if (!url) return null;
  const set = (key: string, value?: string) => {
    const s = value && slug(value);
    if (s) url.searchParams.set(key, s);
  };
  set("utm_source", parts.source);
  url.searchParams.set("utm_medium", parts.medium.trim().toLowerCase().replace(/[^a-z\d_]+/g, "_"));
  set("utm_campaign", parts.campaign);
  set("utm_content", parts.content);
  return url.toString();
}
