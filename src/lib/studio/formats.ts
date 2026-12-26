import type { ChannelId } from "../engine/channels";
import type { ModelId } from "../engine/models";

export interface FieldDef {
  key: string;
  label: string;
  /** Hard limits are refused by the platform. Soft limits are where text gets cut off on screen. */
  max: number;
  soft?: boolean;
  /** How many separate versions the format takes. */
  count: number;
  min?: number;
  multiline?: boolean;
  hint: string;
}

export interface FormatDef {
  id: FormatId;
  name: string;
  channel: ChannelId;
  models: ModelId[];
  preview: "search" | "feed" | "video" | "steam" | "store" | "message" | "profile";
  fields: FieldDef[];
  /** Rules given to the writer, human or AI. */
  rules: string[];
}

export type FormatId =
  | "google-rsa" | "meta-feed" | "video-hook" | "steam-page" | "app-store" | "google-play"
  | "email" | "outreach" | "press-pitch" | "review-ask";

export const FORMATS: FormatDef[] = [
  {
    id: "google-rsa", name: "Google search ad", channel: "google-search", models: ["leads", "store", "saas"], preview: "search",
    fields: [
      { key: "headline", label: "Headlines", max: 30, count: 8, min: 3, hint: "Google mixes these, so each must make sense alone. It accepts up to 15." },
      { key: "description", label: "Descriptions", max: 90, count: 4, min: 2, hint: "What they get, what it costs, what to do next." },
      { key: "path", label: "Link text", max: 15, count: 2, hint: "The words after your domain, like /emergency/durban." },
    ],
    rules: [
      "Put the exact thing being searched for in at least three headlines.",
      "One headline with a price or number, one with proof, one with the action.",
      "No exclamation marks in headlines. Google rejects them.",
    ],
  },
  {
    id: "meta-feed", name: "Facebook or Instagram ad", channel: "meta", models: ["leads", "store", "saas", "steam", "mobile"], preview: "feed",
    fields: [
      { key: "primary", label: "Main text", max: 125, soft: true, count: 3, min: 1, multiline: true, hint: "Longer is allowed, but the rest hides behind 'See more'." },
      { key: "headline", label: "Headline", max: 40, soft: true, count: 3, min: 1, hint: "Sits beside the button, under the image." },
      { key: "visual", label: "What the picture shows", max: 300, soft: true, count: 1, multiline: true, hint: "One subject. Clear on a phone with the sound off." },
    ],
    rules: [
      "Each main text must open on a different reason to care: a problem, a result, an objection.",
      "Do not say or imply you know something personal about the reader. Meta rejects it.",
    ],
  },
  {
    id: "video-hook", name: "Short video script", channel: "short-video", models: ["leads", "store", "saas", "steam", "mobile"], preview: "video",
    fields: [
      { key: "hook", label: "First line, said and shown", max: 70, soft: true, count: 5, min: 1, hint: "Five openings for the same video. Film them all, keep the winner." },
      { key: "script", label: "Shot by shot", max: 900, soft: true, count: 1, min: 1, multiline: true, hint: "15 to 30 seconds. One line per shot: what we see, what we hear." },
      { key: "caption", label: "Caption", max: 100, soft: true, count: 1, hint: "Adds something the video does not say." },
    ],
    rules: [
      "Start in the middle of the action. No greeting, no logo.",
      "The first shot must make sense with the sound off.",
    ],
  },
  {
    id: "steam-page", name: "Steam store page", channel: "store-listing", models: ["steam"], preview: "steam",
    fields: [
      { key: "short", label: "Short description", max: 300, count: 3, min: 1, multiline: true, hint: "Say what you do in the game, then what makes it different. Valve cuts it at about 300 characters." },
      { key: "trailer", label: "First ten seconds of the trailer", max: 400, soft: true, count: 1, multiline: true, hint: "Gameplay only. Name each shot." },
      { key: "tags", label: "Tags to put first", max: 160, soft: true, count: 1, hint: "Most specific genre first. Steam uses these to choose who sees you." },
    ],
    rules: [
      "Lead with a verb the player performs.",
      "No dates, 'out now' or 'available' in the short description. Valve asks for none.",
      "Name the genre plainly within the first sentence.",
    ],
  },
  {
    id: "app-store", name: "App Store listing", channel: "store-listing", models: ["mobile", "saas"], preview: "store",
    fields: [
      { key: "title", label: "App name", max: 30, count: 3, min: 1, hint: "Name first, then what it is, if it fits." },
      { key: "subtitle", label: "Subtitle", max: 30, count: 3, min: 1, hint: "Do not repeat words from the name." },
      { key: "promo", label: "Promotional text", max: 170, count: 2, multiline: true, hint: "You can change this without a new version." },
      { key: "keywords", label: "Keywords", max: 100, count: 1, hint: "Commas, no spaces. Leave out words already in the name." },
    ],
    rules: ["Do not name competitors.", "No prices or 'free' in the name or subtitle."],
  },
  {
    id: "google-play", name: "Google Play listing", channel: "store-listing", models: ["mobile"], preview: "store",
    fields: [
      { key: "title", label: "App name", max: 30, count: 3, min: 1, hint: "No emoji or all-caps." },
      { key: "short", label: "Short description", max: 80, count: 3, min: 1, hint: "Shown before anyone taps 'About'." },
      { key: "full", label: "Opening of the full description", max: 500, soft: true, count: 1, multiline: true, hint: "Google reads this for search. Use the words players use." },
    ],
    rules: ["No ranking claims such as 'best' or 'number one'. Google Play removes listings for them."],
  },
  {
    id: "email", name: "Email to your list", channel: "email", models: ["leads", "store", "saas", "steam", "mobile"], preview: "message",
    fields: [
      { key: "subject", label: "Subject line", max: 45, soft: true, count: 5, min: 1, hint: "Phones cut off at around 40 characters." },
      { key: "preview", label: "Preview line", max: 90, soft: true, count: 1, hint: "Finishes the thought the subject started." },
      { key: "body", label: "Email", max: 1400, soft: true, count: 1, min: 1, multiline: true, hint: "One idea, one link." },
    ],
    rules: ["Write as one person to one person.", "One request only. Put it on its own line.", "Include a way to unsubscribe."],
  },
  {
    id: "outreach", name: "First message to a prospect", channel: "outreach", models: ["leads", "saas"], preview: "message",
    fields: [
      { key: "subject", label: "Subject line", max: 45, soft: true, count: 3, min: 1, hint: "Looks like it came from a colleague." },
      { key: "body", label: "Message", max: 600, soft: true, count: 2, min: 1, multiline: true, hint: "Under 90 words. End on a question they can answer in five." },
      { key: "followup", label: "Follow-up, three days later", max: 300, soft: true, count: 1, multiline: true, hint: "Adds something new. Never 'just checking in'." },
    ],
    rules: ["Leave [brackets] where a true detail about them belongs.", "Ask for a reply, not a meeting."],
  },
  {
    id: "press-pitch", name: "Pitch to a creator", channel: "creators", models: ["steam", "mobile", "store"], preview: "message",
    fields: [
      { key: "subject", label: "Subject line", max: 60, soft: true, count: 3, min: 1, hint: "Name, genre, and 'key inside' or 'sample'." },
      { key: "body", label: "Message", max: 700, soft: true, count: 1, min: 1, multiline: true, hint: "One sentence, one clip, the key. They decide in seconds." },
    ],
    rules: ["Put the key or offer in the first message.", "Say why this creator, in one line, with a [bracket] for the detail.", "Remind them to disclose gifts or payment."],
  },
  {
    id: "review-ask", name: "Ask for a review", channel: "google-profile", models: ["leads"], preview: "message",
    fields: [
      { key: "message", label: "Message", max: 320, soft: true, count: 3, min: 1, multiline: true, hint: "Send it within a day of finishing the job." },
      { key: "reply", label: "Reply to a bad review", max: 500, soft: true, count: 1, multiline: true, hint: "Written for the next customer who reads it." },
    ],
    rules: ["Never offer a reward for a review. Google bans it.", "Ask everyone, not only the happy ones."],
  },
];

export const formatsFor = (model: ModelId) => FORMATS.filter((f) => f.models.includes(model));
export const formatById = (id: string) => FORMATS.find((f) => f.id === id);

/** Google counts wide characters (Chinese, Japanese, Korean) as two. */
export function textLength(text: string, wideCountsDouble: boolean): number {
  let n = 0;
  for (const ch of text) {
    n += wideCountsDouble && /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/.test(ch) ? 2 : 1;
  }
  return n;
}
