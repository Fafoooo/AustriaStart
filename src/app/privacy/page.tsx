import type { Metadata } from "next";
import { Container, Notice } from "@/components/ui";
import { aiProcessor } from "@/lib/config";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <Container className="max-w-3xl py-12">
      <h1 className="text-4xl font-semibold">Privacy notice</h1>
      <div className="mt-6"><Notice tone="info">Hackathon prototype. Before a public launch this notice must be reviewed by a data protection professional and completed with the controller’s identity and contact details.</Notice></div>
      <div className="prose-text mt-8 space-y-6 text-[0.95rem]">
        <section><h2 className="text-xl font-semibold">What we collect</h2><p className="mt-2">Account data (name, university email, password hash), the profile details you choose to provide (citizenship group, residence status, optional permit expiry date, programme, employment situation), academic records you enter or import, checklist notes, assistant conversations, and uploaded transcripts.</p></section>
        <section><h2 className="text-xl font-semibold">What we never collect</h2><p className="mt-2">University portal passwords or other credentials. We do not access university or government systems on your behalf. Please don’t enter passport, residence permit or social insurance numbers.</p></section>
        <section><h2 className="text-xl font-semibold">Why</h2><p className="mt-2">Only to personalise guidance (checklist, benefit suggestions, assistant answers). Your data is not sold or shared with universities or authorities.</p></section>
        <section><h2 className="text-xl font-semibold">AI processing</h2><p className="mt-2">If the AI assistant is enabled, your question, relevant knowledge-base entries and a minimised profile summary are sent to the AI provider{aiProcessor() ? ` (${aiProcessor()})` : ""} to generate the answer. Transcript extraction sends the uploaded PDF only when you click “Extract courses with AI”.</p></section>
        <section><h2 className="text-xl font-semibold">Storage and security</h2><p className="mt-2">Passwords are hashed with bcrypt. Sessions use random tokens stored as hashes. Transcripts are stored outside the public web folder and are only accessible to your account. Logs do not contain personal data.</p></section>
        <section><h2 className="text-xl font-semibold">Your rights</h2><p className="mt-2">You can download all your data (Profile &amp; privacy → Download my data) and delete your account, which removes your data and uploaded files permanently.</p></section>
      </div>
    </Container>
  );
}
