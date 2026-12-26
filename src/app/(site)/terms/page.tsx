import type { Metadata } from "next";
import { Prose } from "../prose";
import { Owner } from "../owner";
export const metadata: Metadata = { title: "Terms", description: "The agreement for using Thresh.", alternates: { canonical: "/terms" } };
export default function Page() {
  return (
    <Prose title="Terms" date="26 December 2026">
      <p>By using Thresh you agree to this page. If you use it for a company, you agree on its behalf.</p>
      <h2>What it is, and is not</h2>
      <p>Thresh helps you think about marketing spend. Forecasts are ranges built from your figures and published averages. They are not promises, and they are not financial, legal or tax advice. You decide what to spend, and the result is yours.</p>
      <h2>Your part</h2>
      <ul>
        <li>Check drafts before you publish them. You are responsible for the claims in your ads, and for following the rules of each platform and the law where you advertise.</li>
        <li>Follow the law on email and text marketing, including consent and unsubscribing.</li>
        <li>Do not use it to mislead people, to break into anything, or to overload the service.</li>
        <li>Keep your password to yourself.</li>
      </ul>
      <h2>Your work</h2>
      <p>What you enter and what you write stays yours. You allow us to store and process it only to run the service for you.</p>
      <h2>If something goes wrong</h2>
      <p>The service is provided as it is. We work to keep it running and correct, but we cannot promise it will always be either. As far as the law allows, we are not liable for lost profit, lost ad spend or lost data, so keep a backup. Nothing here removes rights you have by law as a consumer.</p>
      <h2>Ending it</h2>
      <p>You can stop at any time and delete your account in Settings. We may suspend an account that breaks these terms. If we close the service, we will give notice and time to download your data.</p>
      <Owner />
      <h2>Changes</h2>
      <p>If we change these terms in a way that matters, we will say so here before it takes effect.</p>
    </Prose>
  );
}
