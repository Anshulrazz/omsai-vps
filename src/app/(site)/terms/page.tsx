import { PageHero } from "@/components/layout/page-hero";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  description: `Terms and Conditions for ${SITE.name}.`,
  path: "/terms",
});

export default function TermsPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Terms & Conditions"
        description={`Terms governing use of the ${SITE.name} website and student portal.`}
        crumbs={[{ label: "Terms & Conditions" }]}
      />
      <section className="section bg-white">
        <div className="container-page prose-content max-w-3xl text-slate-700">
          <p>
            By accessing {SITE.displayUrl} or creating a student account with {SITE.name}, you agree to the following
            terms.
          </p>
          <h2>1. Institute Nature &amp; Programmes</h2>
          <p>
            {SITE.name} is a private computer training institute established in {SITE.founded}. The institute offers
            practical certificate and diploma computer training programmes and does not offer university degrees.
          </p>
          <h2>2. Online Registration &amp; Admission Confirmation</h2>
          <p>
            Creating an online student account or submitting a course application records your request for admission. A
            student is officially enrolled only after the institute administration reviews and confirms the admission.
          </p>
          <h2>3. Course Fees &amp; Schedules</h2>
          <p>
            Published course fees and durations are maintained on our course pages and may be updated by the institute
            administration for upcoming batches.
          </p>
          <h2>4. Acceptable Use</h2>
          <p>
            Users must provide accurate contact details and must not attempt to disrupt, automate spam against, or gain
            unauthorised access to student or administrative portals.
          </p>
        </div>
      </section>
    </>
  );
}
