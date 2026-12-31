import { useState } from 'react';
import { createFileRoute, Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { SegmentGroup, segmentClassName } from '@/components/dashboard/tabs';
import { SettingsPanels } from '@/components/dashboard/settings-panels';
import { IntegrationSettings } from '@/components/dashboard/integration-settings';
import { SecuritySettings } from '@/components/dashboard/security-settings';
import { PersonalKeysBody } from '@/components/dashboard/personal-keys';
import { OrgKeysPanel, OrgPanel } from '@/components/dashboard/org-panels';
import { TeamMembersBody } from '@/components/dashboard/team-members';
import {
  ChooseOrganizationPlan,
  CreateOrganization,
  DeleteOrganization,
} from '@/components/dashboard/organization-settings';
import {
  SETTINGS_SECTIONS,
  validateSettingsSearch,
  type SettingsSearch,
} from '@/components/dashboard/settings-search';
import { useOrgMembers, useOrgs } from '@/lib/api/queries';
import { useAuth } from '@/lib/auth';
import { setActiveOrg, useActiveOrg } from '@/lib/workspace';
import { errorMessage } from '@/lib/api/errors';
import { Button } from '@/components/ui/button';
import { consoleHead } from '@/lib/seo';
import { PreviewsSettings } from '@/components/dashboard/previews-settings';
import { Select } from '@/components/ui/field';
import { InlinePhase } from '@/components/dashboard/primitives';

export const Route = createFileRoute('/dashboard/settings')({
  validateSearch: validateSettingsSearch,
  head: () => consoleHead('settings'),
  component: SettingsPage,
});

function OrganizationScope({
  search,
  onSelection,
}: {
  search: SettingsSearch;
  onSelection: (patch: Partial<SettingsSearch>) => void;
}) {
  const orgs = useOrgs();
  const { user } = useAuth();
  const available = (orgs.data?.orgs ?? [])
    .filter((org) => org.status !== 'deleted_pending')
    .sort((a, b) => a.slug.localeCompare(b.slug));
  // An explicit `?org=` link wins; otherwise the workspace chosen in the
  // switcher, then the personal organization.
  const activeOrg = useActiveOrg();
  const active =
    available.find((org) => org.slug === search.org) ??
    available.find((org) => org.slug === activeOrg) ??
    available.find((org) => org.personal) ??
    available[0];
  const members = useOrgMembers(active?.slug ?? '');
  const role = members.error
    ? undefined
    : members.data?.members.find((member) => member.email === user?.email)?.role;
  const organization = search.section === 'organization';
  const [created, setCreated] = useState<{ slug: string; name: string } | null>(null);
  return (
    <div className="flex flex-col gap-6">
      {organization && created && created.slug === active?.slug && (
        <ChooseOrganizationPlan slug={created.slug} name={created.name || created.slug} />
      )}
      <label className="flex max-w-sm flex-col gap-1.5">
        Active organization
        <Select
          className="h-9 surface rounded-[1.25rem] bg-card px-2.5 text-sm"
          value={active?.slug ?? ''}
          onChange={(event) => {
            const org = available.find((item) => item.slug === event.target.value);
            setActiveOrg(org && !org.personal ? org.slug : null);
            onSelection({ org: event.target.value });
          }}
        >
          {!available.length && <option value="">No organizations</option>}
          {available.map((org) => (
            <option key={org.slug} value={org.slug}>
              {org.slug}
            </option>
          ))}
        </Select>
      </label>
      {orgs.isPending ? (
        <InlinePhase phase="loading" loadingMessage="Loading organizations…" />
      ) : orgs.error ? (
        <div>
          <p role="alert">{errorMessage(orgs.error)}</p>
          <Button onClick={() => void orgs.refetch()}>Retry organizations</Button>
        </div>
      ) : !active ? (
        <p>No organizations on this account.</p>
      ) : (
        <>
          {organization ? (
            <>
              <OrgPanel key={active.slug} slug={active.slug} />
              {!active.personal && role === 'owner' && (
                <DeleteOrganization
                  key={`delete-${active.slug}`}
                  slug={active.slug}
                  onDeleted={() =>
                    onSelection({ org: available.find((org) => org.slug !== active.slug)?.slug })
                  }
                />
              )}
            </>
          ) : search.section === 'members' ? (
            <TeamMembersBody key={active.slug} active={active.slug} orgs={orgs} />
          ) : (
            <>
              {members.error && (
                <div>
                  <p role="alert">{errorMessage(members.error)}</p>
                  <Button onClick={() => void members.refetch()}>Retry permissions</Button>
                </div>
              )}
              {members.isPending ? (
                <InlinePhase phase="loading" loadingMessage="Loading key permissions…" />
              ) : (
                <OrgKeysPanel
                  key={`${active.slug}-${role ?? 'unknown'}`}
                  slug={active.slug}
                  canManage={!members.error && (role === 'owner' || role === 'admin')}
                />
              )}
            </>
          )}
        </>
      )}
      {organization && (
        <CreateOrganization
          onCreated={(org) => {
            setCreated(org);
            onSelection({ org: org.slug });
          }}
        />
      )}
    </div>
  );
}

function SettingsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: '/dashboard/settings' });
  const hash = useRouterState({ select: (state) => state.location.hash });
  const section = search.section ?? 'general';
  const scope = search.scope ?? 'personal';
  const onSelection = (patch: Partial<SettingsSearch>) => {
    void navigate({ search: (previous) => ({ ...previous, ...patch }), hash });
  };
  return (
    <div className="flex flex-col gap-6">
      {/* One visible heading per section: the tab names it and the section's
          own sentence leads. The page heading stays for screen readers. */}
      <h1 className="sr-only">
        Settings: {SETTINGS_SECTIONS.find(([value]) => value === section)?.[1]}
      </h1>
      <SettingsPanels section={section} />
      {(section === 'organization' || section === 'members') && (
        <OrganizationScope search={{ ...search, section }} onSelection={onSelection} />
      )}
      {section === 'integrations' && <IntegrationSettings search={search} />}
      {section === 'previews' && <PreviewsSettings />}
      {section === 'security' && <SecuritySettings />}
      {section === 'api-keys' && (
        <>
          <SegmentGroup as="nav" label="API key scopes">
            {(['personal', 'organization'] as const).map((value) => (
              <Link
                key={value}
                to="/dashboard/settings"
                search={(previous) => ({ ...previous, section: 'api-keys', scope: value })}
                hash={hash}
                aria-current={scope === value ? 'page' : undefined}
                className={segmentClassName(scope === value)}
              >
                {value === 'personal' ? 'Personal' : 'Organization'}
              </Link>
            ))}
          </SegmentGroup>
          {scope === 'personal' ? (
            <PersonalKeysBody
              selectedKeyId={search.key}
              onCloseKey={() => onSelection({ key: undefined })}
              onSelectKey={(key) => onSelection({ key })}
            />
          ) : (
            <OrganizationScope search={search} onSelection={onSelection} />
          )}
        </>
      )}
    </div>
  );
}
