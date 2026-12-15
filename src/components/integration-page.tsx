import { Link } from '@tanstack/react-router';
import { ArrowDown, ArrowRight, ArrowUpRight, Plus } from 'iconoir-react';
import { MotionConfig } from 'motion/react';
import { Nav } from '@/components/landing/nav';
import { Footer } from '@/components/landing/footer';
import { SweepLink } from '@/components/sweep-link';
import { Button } from '@/components/ui/button';
import { CopyIconButton } from '@/components/ui/copy-button';
import { START_FREE_CTA } from '@/lib/platform-claims';
import { ACCESS_GUIDE, DEMO_NOTICE, INTEGRATIONS, type Integration } from '@/lib/integrations';

const textLink =
  'inline-flex items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline';

function Setup({ guide }: { guide: Integration }) {
  return (
    <section
      aria-labelledby="setup"
      className="min-w-0 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7"
    >
      <h2 id="setup" className="text-xl font-medium tracking-tight">
        {guide.setupTitle}
      </h2>
      <ol className="mt-6 space-y-5">
        {guide.steps.map(({ instruction, copy }, i) => (
          <li key={instruction} className="flex items-start gap-3 text-sm leading-relaxed">
            <span
              aria-hidden="true"
              className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-muted font-mono text-xs text-brand"
            >
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              {instruction}
              {copy && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-border bg-background py-2 pl-3 pr-2">
                  <code className="text-[13px] leading-5 [overflow-wrap:anywhere]">{copy}</code>
                  <CopyIconButton text={copy} label={copy} className="size-9" />
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      <a
        className={textLink + ' mt-6'}
        href={guide.reference.href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {guide.reference.label}
        <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
      </a>
    </section>
  );
}

function Walkthrough({ demo }: { demo: Integration['demo'] }) {
  return (
    <section
      id="demo"
      aria-labelledby="demo-title"
      className="scroll-mt-24 border-t border-border py-14 sm:py-20"
    >
      <div className="max-w-2xl">
        <p className="label-mono text-brand">Deployment walkthrough</p>
        <h2
          id="demo-title"
          className="mt-3 text-balance text-3xl font-medium tracking-tight sm:text-4xl"
        >
          {demo.title}
        </h2>
        <p className="mt-4 leading-relaxed text-muted-foreground">{demo.context}</p>
        <a className={textLink + ' mt-4'} href={demo.link.href}>
          {demo.link.label}
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </a>
      </div>
      <ol className="mt-10">
        {demo.stages.map(({ name, prompt, check, result }, i) => (
          <li
            key={name}
            className="relative ml-4 border-l border-border pb-10 pl-8 last:border-transparent last:pb-0 sm:pl-10"
          >
            <span
              aria-hidden="true"
              className="absolute -left-4 top-0 grid size-8 place-items-center rounded-full border border-brand/30 bg-background font-mono text-xs text-brand"
            >
              0{i + 1}
            </span>
            <h3 className="text-xl font-medium leading-8 tracking-tight">{name}</h3>
            <div className="mt-4 grid gap-5 md:grid-cols-[1.35fr_1fr] md:items-center md:gap-10">
              <div className="rounded-2xl rounded-tl-sm border border-border bg-card py-4 pl-5 pr-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="label-mono text-muted-foreground">Prompt</span>
                  <CopyIconButton text={prompt} label={name + ' prompt'} className="size-9" />
                </div>
                <p className="pr-2 text-sm leading-relaxed">{prompt}</p>
              </div>
              <div>
                <p className="label-mono text-muted-foreground">Observed response</p>
                <code className="mt-2 block text-sm font-medium text-brand">{check}</code>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{result}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function IntegrationPage({ guide }: { guide: Integration }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-background text-foreground">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Nav />
        <main id="main" className="mx-auto max-w-6xl px-5 pb-24 pt-32 sm:px-8 lg:pt-40">
          <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.12fr] lg:gap-16">
            <header>
              <p className="label-mono text-brand">
                Gregale integration{' '}
                <span className="mx-1 text-muted-foreground" aria-hidden="true">
                  /
                </span>{' '}
                {guide.status}
              </p>
              <h1 className="mt-5 text-balance text-5xl font-medium leading-[1.04] tracking-tight sm:text-6xl xl:text-[4rem]">
                {guide.title.slice(0, -guide.client.length)}
                <span className="block text-brand">{guide.client}</span>
              </h1>
              <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground">
                {guide.intro}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Button asChild variant="cta" className="h-11 rounded-full px-6">
                  <SweepLink to="/signup">
                    {START_FREE_CTA}
                    <ArrowRight aria-hidden="true" />
                  </SweepLink>
                </Button>
                <a href="#demo" className={textLink}>
                  See the demo <ArrowDown className="size-4" aria-hidden="true" />
                </a>
              </div>
            </header>
            <Setup guide={guide} />
          </div>
          <section
            aria-labelledby="access"
            className="my-14 grid gap-6 border-t border-border pt-10 sm:my-16 sm:grid-cols-2 lg:grid-cols-[0.85fr_1fr_1.2fr] lg:gap-10"
          >
            <div className="sm:col-span-2 lg:col-span-1">
              <h2 id="access" className="text-2xl font-medium tracking-tight">
                Choose permissions
              </h2>
              <Link
                to="/docs/$slug"
                params={{ slug: 'agent-approval-settings' }}
                className={textLink + ' mt-3'}
              >
                Approval rules <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            {ACCESS_GUIDE.map(({ title, body }) => (
              <div key={title}>
                <h3 className="font-medium">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
            ))}
            <p className="rounded-xl bg-muted px-5 py-4 text-sm leading-relaxed sm:col-span-full">
              {DEMO_NOTICE}
            </p>
          </section>
          <Walkthrough demo={guide.demo} />
          <section
            aria-labelledby="questions"
            id="faq"
            className="grid gap-8 border-t border-border py-14 md:grid-cols-[1fr_2fr]"
          >
            <h2 id="questions" className="text-3xl font-medium tracking-tight">
              Common questions
            </h2>
            <div className="divide-y divide-border">
              {guide.faq.map(({ question, answer }) => (
                <details key={question} className="group py-5 first:pt-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                    {question}
                    <Plus
                      aria-hidden="true"
                      className="size-5 shrink-0 text-brand group-open:rotate-45"
                    />
                  </summary>
                  <p className="mt-3 leading-relaxed text-muted-foreground">{answer}</p>
                </details>
              ))}
            </div>
          </section>
          <nav
            aria-label="More integration guides"
            className="flex flex-wrap gap-6 border-t border-border pt-8"
          >
            {INTEGRATIONS.filter((other) => other.path !== guide.path).map((other) => (
              <Link key={other.path} to={other.path} className={textLink}>
                {other.title}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            ))}
            <Link to="/docs/$slug" params={{ slug: 'agents' }} className={textLink}>
              All coding agents <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </nav>
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
