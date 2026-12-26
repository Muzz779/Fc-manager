import { OWNER } from "@/lib/site";

/** Names whoever runs the site, from the settings in .env. Says nothing until they are filled in. */
export function Owner() {
  if (!OWNER.name && !OWNER.email) return null;
  return (
    <>
      <h2>Who runs this site</h2>
      <p>{[OWNER.name, OWNER.address].filter(Boolean).join(", ")}{OWNER.name || OWNER.address ? ". " : ""}{OWNER.email && <>Write to <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>.</>}</p>
    </>
  );
}
