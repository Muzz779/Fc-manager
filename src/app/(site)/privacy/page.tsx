import type { Metadata } from "next";
import { Prose } from "../prose";
import { Owner } from "../owner";
export const metadata: Metadata = { title: "Privacy", description: "What Thresh stores, where it goes, and how to delete it.", alternates: { canonical: "/privacy" } };
export default function Page() {
  return (
    <Prose title="Privacy" date="26 December 2026">
      <p>In short: without an account, what you type stays in your browser. With one, we store it so your devices stay in step. We run no advertising or tracking scripts and we do not sell anything about you.</p>
      <h2>Without an account</h2>
      <p>Your businesses, numbers, bets and copy are saved in your browser&apos;s storage on your device. Files you import are read on your device and are not uploaded. Clearing your browser data deletes all of it.</p>
      <h2>With an account</h2>
      <ul>
        <li>Your email address, and your password in a scrambled form that cannot be turned back.</li>
        <li>The businesses you create. Made-up examples are not uploaded.</li>
        <li>Your sign-in sessions, with the network address and browser used. Settings shows where you are signed in and lets you end the rest. A session is deleted when you sign out, or cleared after it runs out, 30 days after you last opened the site.</li>
      </ul>
      <p>We use one cookie, to keep you signed in. Nothing else.</p>
      <h2>When you use the built-in writer or Ask</h2>
      <p>What you typed about the business, and for Ask a summary of its numbers and bets, is sent through Vercel AI Gateway to an AI company, Anthropic by default, to produce the answer. We do not keep the conversation. Leave out anything about your customers that you would not want to share, and never paste passwords or card numbers.</p>
      <p>To stop abuse we count how many requests come from each account. For visitors without one, we count against a one-way code made from the network address, which changes every day.</p>
      <h2>Short-lived records</h2>
      <p>To slow down password guessing, we note the network address behind each sign-in attempt. Those notes, and the counts above, are cleared once they are a day or two old, the next time somebody uses the site. The company hosting the site may keep its own request logs.</p>
      <h2>Who else handles it</h2>
      <p>The companies that host the site, the database and, if password reset emails are on, the email service. They process it on our behalf. They may keep it on servers outside your country, under contracts that require them to protect it. That includes the AI company, if you use those tools.</p>
      <Owner />
      <h2>Your choices</h2>
      <ul>
        <li>Download everything at any time in Settings, under Backups.</li>
        <li>Delete one business, or your whole account, in Settings. Everything linked to it, including the counts, is removed from the live database straight away and from backups as they expire.</li>
        <li>Ask what we hold about you, or have it corrected or removed.</li>
        <li>Complain to your data protection regulator. In South Africa that is the Information Regulator.</li>
      </ul>
      <h2>Children</h2>
      <p>Thresh is for people running a business or a game. Anyone under 18 needs a parent or guardian to agree before making an account.</p>
    </Prose>
  );
}
