import Link from "next/link";

/** What someone sees before they have an account. The two slips show what the product does, with a made-up person. */
export function Landing({ start, signIn }: { start: string; signIn: boolean }) {
  return (
    <div className="wrap landing">
      <section>
        <h1>It applies.<br />You decide.</h1>
        <p className="lead">Landoro finds remote jobs that will really hire from where you live, writes a CV and letter for each one, and waits for your yes.</p>
        <div className="row">
          <Link className="button primary big" href={start}>Start with your CV</Link>
          {signIn && <Link className="button big" href="/login">Sign in</Link>}
        </div>
      </section>
      <div className="proof" aria-hidden="true">
        <div className="sheet note">
          <p className="soft small">They ask for</p>
          <p><mark data-lit="true">Customer support</mark></p>
          <p><mark data-lit="true">Zendesk</mark></p>
          <p><mark data-lit="true">Clear writing</mark></p>
        </div>
        <div className="sheet note second">
          <p className="soft small">Your CV says</p>
          <p>Ran <mark data-lit="true">customer support</mark> for 4,000 shoppers, moved the team to <mark data-lit="true">Zendesk</mark>, and rewrote the help pages in <mark data-lit="true">clear</mark>, friendly English.</p>
        </div>
      </div>
      <section className="promises">
        <p><strong>Only what’s true.</strong> <span className="soft">Every line on your CV comes from you. We pick and reorder, and never invent.</span></p>
        <p><strong>Only where you can work.</strong> <span className="soft">“Remote, US only” gets left out if you’re in Lagos or Lima.</span></p>
        <p><strong>Only when you agree.</strong> <span className="soft">Nothing is sent without you.</span></p>
        <p className="small"><Link href="/privacy">What we do with your details</Link></p>
      </section>
    </div>
  );
}
