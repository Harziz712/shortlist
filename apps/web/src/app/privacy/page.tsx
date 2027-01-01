import type { Metadata } from "next";

export const metadata: Metadata = { title: "Your details" };

export default function Privacy() {
  const ai = Boolean(process.env.ANTHROPIC_API_KEY);
  return (
    <div className="wrap prose">
      <h1>What we do with your details.</h1>
      <h2>What we keep</h2>
      <p>Your email, and what you put in Setup: your contact details, work history, skills and the jobs you want. We also keep the jobs you’ve reviewed and the CV and letter for each one you approve.</p>
      <p>We read the PDF you upload and then discard it. We keep only the details you save.</p>
      <h2>Who else sees it</h2>
      <p>Employers see only what you send them. Supabase stores our database and Vercel runs the site.{ai ? " When you upload a CV or ask for a letter to be written again, the text goes to Anthropic’s AI." : ""} Job sites see the titles and country we search for, never your name.</p>
      <p>We don’t sell your details or show ads.</p>
      <h2>Deleting it</h2>
      <p>Open Setup and choose “Delete my account”. It removes everything above straight away. Backups held by our database host clear on their own schedule.</p>
    </div>
  );
}
