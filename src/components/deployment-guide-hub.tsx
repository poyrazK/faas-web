import { Link } from '@tanstack/react-router';
import { ArrowRight, ArrowUpRight } from 'iconoir-react';
import {
  DEPLOYMENT_GUIDES_ANCHOR,
  DEPLOYMENT_GUIDE_GROUPS,
  deploymentGuideSource,
} from '@/lib/deployment-guide-hub';

export function DeploymentGuideHub() {
  return (
    <section
      aria-labelledby={DEPLOYMENT_GUIDES_ANCHOR}
      className="mt-14 border-t border-border pt-10"
    >
      <h2
        id={DEPLOYMENT_GUIDES_ANCHOR}
        className="scroll-mt-24 text-2xl font-semibold tracking-tight"
      >
        Deployment guides and runnable examples
      </h2>
      <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground">
        Move one part of your stack without replacing the rest. Start with the guide that matches
        your setup, then use the example code to try it. A source check is not a deployment test.
      </p>
      <div className="mt-9 space-y-9">
        {DEPLOYMENT_GUIDE_GROUPS.map((group) => (
          <div key={group.title}>
            <h3 className="label-mono text-brand">{group.title}</h3>
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {group.guides.map((guide) => (
                <li key={guide.repository} className="py-5">
                  <h4 className="text-base font-semibold">{guide.title}</h4>
                  <dl className="mt-3 grid gap-3 text-sm leading-relaxed sm:grid-cols-3 sm:gap-5">
                    <div>
                      <dt className="font-medium">Deploy on Gregale</dt>
                      <dd className="mt-0.5 text-muted-foreground">{guide.deploy}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Keep in place</dt>
                      <dd className="mt-0.5 text-muted-foreground">{guide.keep}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">What we tested</dt>
                      <dd className="mt-0.5 text-muted-foreground">{guide.verified}</dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                    <Link
                      to="/articles/$slug"
                      params={{ slug: guide.article }}
                      hash={guide.section}
                      aria-label={`Read guide: ${guide.title}`}
                      className="inline-flex items-center gap-1 font-medium text-brand underline-offset-4 hover:underline"
                    >
                      Read guide <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                    <a
                      href={deploymentGuideSource(guide)}
                      aria-label={`${guide.download ? 'Download example' : 'View source on GitHub'}: ${guide.title}`}
                      className="inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                      {guide.download ? 'Download example' : 'View source'}{' '}
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
