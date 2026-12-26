import type { Metadata } from "next";
import { Prose } from "../prose";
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
        <li>Your sign-in sessions, with the network address and browser type used, so that a stolen session can be spotted and ended.</li>
      </ul>
      <p>We use one cookie, to keep you signed in. Nothing else.</p>
      <h2>When you use the built-in writer or Ask</h2>
      <p>What you typed about the business, and for Ask a summary of its numbers and bets, is sent through Vercel AI Gateway to an AI company, Anthropic by default, to produce the answer. We do not keep the conversation. Leave out anything about your customers that you would not want to share, and never paste passwords or card numbers.</p>
      <p>To stop abuse we count how many requests come from each account. For visitors without one, we count against a one-way code made from the network address, which changes every day and is deleted within days.</p>
      <h2>Who else handles it</h2>
      <p>The companies that host the site, the database and, if password reset emails are on, the email service. They process it on our behalf.</p>
      <h2>Your choices</h2>
      <ul>
        <li>Download everything at any time in Settings, under Backups.</li>
        <li>Delete one business, or your whole account, in Settings. It is removed from the live database straight away and from backups as they expire.</li>
        <li>Depending on where you live, you may have more rights, including to complain to your data protection regulator.</li>
      </ul>
      <h2>Children</h2>
      <p>Thresh is for people running a business or a game. It is not meant for anyone under 16.</p>
    </Prose>
  );
}
