import { createFileRoute, Link } from '@tanstack/react-router';
import { MotionConfig } from 'motion/react';
import { Nav } from '@/components/landing/nav';
import { Footer } from '@/components/landing/footer';
import { ABOUT_DESCRIPTION, ABOUT_TITLE, FOUNDERS, HOW_WE_TEST_ANCHOR } from '@/lib/founders';
import { IDLE_BILLING_CLAIM, PLATFORM_AVAILABILITY, RESTORE_DOC_SLUG } from '@/lib/platform-claims';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/about')({
  head: () => pageHead({ title: ABOUT_TITLE, description: ABOUT_DESCRIPTION }),
  component: AboutPage,
});

const linkClass = 'text-brand underline underline-offset-4';

function AboutPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-background text-foreground">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Nav />
        <main id="main" className="mx-auto max-w-3xl px-4 pb-24 pt-32 sm:px-6 lg:pt-40">
          <h1 className="text-balance text-4xl font-medium leading-tight tracking-tight sm:text-5xl">
            {ABOUT_TITLE}
          </h1>
          <p className="mt-6 text-pretty text-lg leading-relaxed text-muted-foreground">
            Gregale hosts web apps, APIs and MCP servers on Firecracker microVMs that scale to zero.
            An idle app is parked as a snapshot on disk and restored when the next request arrives.{' '}
            {IDLE_BILLING_CLAIM} {PLATFORM_AVAILABILITY}{' '}
            <Link to="/docs/$slug" params={{ slug: RESTORE_DOC_SLUG }} className={linkClass}>
              How scale to zero works
            </Link>
          </p>

          <section aria-labelledby="founders" className="mt-14 border-t border-border pt-10">
            <h2 id="founders" className="text-3xl font-medium tracking-tight">
              Who we are
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Gregale is built by two co-founders based in Turkey.
            </p>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {FOUNDERS.map((founder) => (
                <article
                  key={founder.slug}
                  id={founder.slug}
                  className="scroll-mt-32 rounded-2xl border border-border bg-card p-6"
                >
                  <h3 className="text-xl font-medium">{founder.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{founder.role}, Gregale</p>
                  <p className="mt-4 text-sm leading-relaxed">{founder.bio}</p>
                  {founder.links.length > 0 && (
                    <ul className="mt-4 space-y-1 text-sm">
                      {founder.links.map((link) => (
                        <li key={link.href}>
                          <a href={link.href} rel="noopener noreferrer" className={linkClass}>
                            {link.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="where" className="mt-14 border-t border-border pt-10">
            <h2 id="where" className="text-3xl font-medium tracking-tight">
              Where Gregale runs
            </h2>
            <p className="mt-4 leading-relaxed">
              The platform runs on dedicated bare-metal servers from OVHcloud in Beauharnois,
              Quebec, Canada. The{' '}
              <Link to="/docs/$slug" params={{ slug: 'subprocessors' }} className={linkClass}>
                subprocessors page
              </Link>{' '}
              lists every provider that handles customer data, and{' '}
              <Link to="/docs/$slug" params={{ slug: 'security' }} className={linkClass}>
                security
              </Link>{' '}
              explains how apps are isolated from each other.
            </p>
          </section>

          <section
            aria-labelledby={HOW_WE_TEST_ANCHOR}
            className="mt-14 border-t border-border pt-10"
          >
            <h2
              id={HOW_WE_TEST_ANCHOR}
              className="scroll-mt-32 text-3xl font-medium tracking-tight"
            >
              How we write and test guides
            </h2>
            <p className="mt-4 leading-relaxed">
              The founders publish every guide on this site and are responsible for what it says.
            </p>
            <ul className="mt-6 space-y-4 leading-relaxed">
              <li>
                <strong>Tested where it says.</strong> A guide that was tested says how: on a
                production Gregale account, with a local test, or both, and what the test did not
                cover.
              </li>
              <li>
                <strong>Runnable examples.</strong> Many guides link a starter on{' '}
                <a href="https://github.com/gregale-dev" className={linkClass}>
                  GitHub
                </a>{' '}
                so you can run the same check yourself.
              </li>
              <li>
                <strong>Other platforms checked at the source.</strong> Comparison tables are
                checked against each vendor's public documentation on the date shown under the
                table, with links to the pages we read.
              </li>
              <li>
                <strong>Dated.</strong> Each guide shows when it last changed. When we find that
                Gregale or another platform changed, we update the guide and its date.
              </li>
              <li>
                <strong>Corrections.</strong> If something is wrong or out of date,{' '}
                <Link to="/contact" className={linkClass}>
                  tell a founder
                </Link>{' '}
                and we will fix it.
              </li>
            </ul>
          </section>

          <section aria-labelledby="contact" className="mt-14 border-t border-border pt-10">
            <h2 id="contact" className="text-3xl font-medium tracking-tight">
              Contact
            </h2>
            <ul className="mt-4 space-y-2">
              <li>
                <Link to="/contact" className={linkClass}>
                  Talk to a founder
                </Link>
              </li>
              <li>
                <Link to="/status" className={linkClass}>
                  Platform status
                </Link>
              </li>
              <li>
                <a href="https://github.com/gregale-dev" className={linkClass}>
                  Gregale on GitHub
                </a>
              </li>
            </ul>
          </section>
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
