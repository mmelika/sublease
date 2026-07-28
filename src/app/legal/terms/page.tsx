export const metadata = { title: "Terms of Service" };

const UPDATED = "April 24, 2026";

export default function TermsPage() {
  return (
    <>
      <h1>Terms of Service</h1>
      <p className="text-sm text-muted-foreground">Last updated: {UPDATED}</p>

      <p>
        <strong>Important:</strong> Sublease.slo (&quot;we&quot;, the &quot;Service&quot;) is an
        early-stage marketplace that connects Cal Poly San Luis Obispo students who
        want to sublease their housing with students looking for short-term rentals.
        We are <em>not</em> a landlord, broker, property manager, or party to any
        agreement between users. These are plain-language draft terms for the MVP —
        please review with counsel before public launch.
      </p>

      <h2>1. Eligibility</h2>
      <p>
        You must be a verified <code>@calpoly.edu</code> student to sign up, or
        otherwise be on our approved school email list. You agree to be truthful in
        your profile and listings.
      </p>

      <h2>2. The Service is a neutral venue</h2>
      <p>
        We do not verify the accuracy of listings, photos, identities beyond school
        email, or the enforceability of any sublease agreement. Arrangements users
        make are between them; we are not a party to those arrangements and take no
        fees, commissions, or escrow payments.
      </p>

      <h2>3. Your lease comes first</h2>
      <p>
        Most California residential leases prohibit subletting without written
        landlord consent. You represent that you have read your lease and will
        obtain any required consent before finalizing a sublease. A checkbox at
        listing creation records that acknowledgement.
      </p>

      <h2>4. Acceptable use</h2>
      <ul>
        <li>Don&apos;t post fraudulent, misleading, or illegal listings.</li>
        <li>Don&apos;t harass, dox, or discriminate against other users.</li>
        <li>Keep conversations on-platform until mutual agreement.</li>
        <li>Don&apos;t scrape, spam, or automate the Service.</li>
      </ul>

      <h2>5. Content you post</h2>
      <p>
        You own your content and grant us a non-exclusive license to display it on
        the Service. You&apos;re responsible for having the right to post photos and
        descriptions.
      </p>

      <h2>6. Takedown + reports</h2>
      <p>
        Anyone can report a listing, user, or message via the in-app Report button.
        Landlords may request takedown of listings for their properties by emailing
        the operator. We respond to clear requests within a reasonable window.
      </p>

      <h2>7. No warranties, no liability</h2>
      <p>
        The Service is provided as-is. To the maximum extent permitted by law, we
        disclaim all warranties and aren&apos;t liable for any damages arising from
        your use of the Service or from arrangements made through it.
      </p>

      <h2>8. Changes</h2>
      <p>
        We may update these terms. We&apos;ll post the updated date at the top. Your
        continued use after changes means you accept them.
      </p>

      <h2>9. Contact</h2>
      <p>
        Questions or takedown requests: contact the operator via the email on your
        school&apos;s approval record.
      </p>
    </>
  );
}
