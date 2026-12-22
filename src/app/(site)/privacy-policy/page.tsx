import { PageHero } from "@/components/layout/page-hero";
import { pageMetadata } from "@/lib/seo";
import { FULL_ADDRESS, SITE } from "@/lib/site";

export const metadata = pageMetadata({
  description: `Privacy Policy for ${SITE.name}.`,
  path: "/privacy-policy",
});

export default function PrivacyPolicyPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Privacy Policy"
        description={`How ${SITE.name} handles student registration and enquiry details.`}
        crumbs={[{ label: "Privacy Policy" }]}
      />
      <section className="section bg-white">
        <div className="container-page prose-content max-w-3xl text-slate-700">
          <p>
            {SITE.name} (&ldquo;we&rdquo;, &ldquo;the institute&rdquo;) respects the privacy of prospective learners,
            students, and visitors using our website ({SITE.displayUrl}).
          </p>
          <h2>1. Information We Collect</h2>
          <ul>
            <li>Contact details submitted through enquiry or registration forms (full name, mobile number, email address, and course interest).</li>
            <li>Course application details submitted through your student account.</li>
            <li>Technical security logs used to prevent spam, abuse, and unauthorised login attempts.</li>
          </ul>
          <h2>2. How We Use Information</h2>
          <p>
            Information collected is used strictly to respond to course enquiries, process student admission applications,
            maintain student accounts, and communicate important updates from the institute. We do not sell or rent
            personal information to third parties.
          </p>
          <h2>3. Account Security &amp; Cookies</h2>
          <p>
            Passwords are stored using cryptographic hashing, and authenticated sessions use HTTP-only cookies. You may
            update your profile details or password from your student dashboard at any time.
          </p>
          <h2>4. Contact</h2>
          <p>
            For questions regarding your information, contact {SITE.email} or visit {FULL_ADDRESS}.
          </p>
        </div>
      </section>
    </>
  );
}
