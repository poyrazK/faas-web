import { noteVerificationMail } from './verification-mail';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  isCancelledError,
  useQuery,
  useQueryClient,
  type Query,
  type QueryClient,
} from '@tanstack/react-query';
import { api, setUnauthorizedHandler, unwrap } from './api/client';
import { ApiError } from './api/errors';
import { endServerSessionBestEffort } from './api/logout';
import type { components } from './api/schema';
import { safeInternalPath } from './redirect';
import { clearOrganicVisit, organicAccount, organicSignupAttempt } from './organic-analytics';
import { identify, resetIdentity } from './telemetry';

/**
 * The real session layer, against `apid`'s cookie auth.
 *
 * **The session itself is not readable from JavaScript.** `POST /login` sets
 * `faas_sid` as `HttpOnly; Secure; SameSite=Lax`, which is the right call — it
 * means an XSS cannot exfiltrate the session — but it also means this module
 * cannot answer "is the user signed in?" without asking the server.
 *
 * Route guards run in `beforeLoad`, which is synchronous and must decide
 * instantly. So we keep a *hint* in localStorage: the email, written on a
 * successful sign-in and cleared on sign-out or on any 401. The hint is not a
 * credential and forging it grants nothing — every actual request is authorised
 * by the cookie, server-side. It exists purely so the guard can route without a
 * round-trip, and so a reload does not flash the sign-in screen at someone who
 * is signed in.
 *
 * The hint is then verified: `AuthProvider` calls `GET /v1/account` on mount,
 * and a 401 anywhere in the app clears it (see `setUnauthorizedHandler`).
 */

const SESSION_KEY = 'gregale.session';
const ONBOARDED_KEY = 'gregale.onboarded';
const WORKSPACE_KEY = 'gregale.workspace';
const OAUTH_PENDING_KEY = 'gregale.oauth-pending';
const OAUTH_RETURN_KEY = 'gregale.oauth-return';
const ONBOARDING_GITHUB_RETURN_KEY = 'gregale.onboarding-github-return';

/** The server's floor: NIST-style length rule, no complexity theatre. */
export const MIN_PASSWORD_LENGTH = 12;

export type Account = components['schemas']['AccountResponse'];
export type Plan = Account['plan'];

export interface User {
  email: string;
  name: string;
  initials: string;
}

function initialsFor(email: string): string {
  const handle = email.split('@')[0] ?? '';
  const parts = handle.split(/[._-]+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : handle.slice(0, 2);
  return letters.toUpperCase() || 'GG';
}

function nameFor(email: string): string {
  const handle = email.split('@')[0] ?? '';
  return handle
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join(' ');
}

/** The API knows an email, not a display name; derive the rest for the shell. */
function userFor(email: string): User {
  const trimmed = email.trim();
  return {
    email: trimmed,
    name: nameFor(trimmed) || 'Gregale User',
    initials: initialsFor(trimmed),
  };
}

/**
 * The synchronous half of the guard — see the note at the top of this file.
 * A stale hint costs one redirect; it never grants access to data.
 */
export function readSession(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<User>;
    return typeof parsed?.email === 'string' ? userFor(parsed.email) : null;
  } catch {
    return null;
  }
}

/**
 * OAuth returns through a full-page provider redirect. The server can restore
 * the HttpOnly session cookie, but it cannot write the client-only session
 * hint used by the synchronous route guards. Keep a marker in sessionStorage
 * so the first page after the callback knows to hydrate `/v1/account`.
 */
export function markOAuthPending(returnTo?: string) {
  if (typeof window === 'undefined') return;
  try {
    organicSignupAttempt();
    window.sessionStorage.setItem(OAUTH_PENDING_KEY, 'true');
    const next = safeInternalPath(returnTo);
    if (next) window.sessionStorage.setItem(OAUTH_RETURN_KEY, next);
    else window.sessionStorage.removeItem(OAUTH_RETURN_KEY);
  } catch {
    // Private browsing modes may deny storage; the OAuth flow still proceeds.
  }
}

export function readOAuthReturnTo(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return safeInternalPath(window.sessionStorage.getItem(OAUTH_RETURN_KEY));
  } catch {
    return undefined;
  }
}

export function hasOAuthPending(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(OAUTH_PENDING_KEY) === 'true';
  } catch {
    return false;
  }
}

export function clearOAuthPending() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(OAUTH_PENDING_KEY);
    window.sessionStorage.removeItem(OAUTH_RETURN_KEY);
  } catch {
    // Best effort only; a denied storage area cannot affect the session.
  }
}

function writeSession(user: User | null) {
  if (typeof window === 'undefined') return;
  if (user) window.localStorage.setItem(SESSION_KEY, JSON.stringify({ email: user.email }));
  else window.localStorage.removeItem(SESSION_KEY);
}

export function hasOnboarded(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(ONBOARDED_KEY) === 'true';
}

export function markOnboarded() {
  window.localStorage.setItem(ONBOARDED_KEY, 'true');
}

/**
 * The GitHub installation callback lands on `/dashboard/account`, whose parent
 * route normally requires onboarding to be complete. Remember this deliberate
 * hand-off so the guard can admit that one route and the account page can send
 * the customer back to their first deployment.
 */
export function beginOnboardingGitHubConnect() {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(ONBOARDING_GITHUB_RETURN_KEY, 'true');
}

export function hasOnboardingGitHubReturn(): boolean {
  if (typeof window === 'undefined') return false;
  return window.sessionStorage.getItem(ONBOARDING_GITHUB_RETURN_KEY) === 'true';
}

export function consumeOnboardingGitHubReturn(): boolean {
  if (typeof window === 'undefined') return false;
  const pending = hasOnboardingGitHubReturn();
  if (pending) window.sessionStorage.removeItem(ONBOARDING_GITHUB_RETURN_KEY);
  return pending;
}

/**
 * Clear console state kept in this browser: the onboarding hint, and the free-text
 * workspace label older versions stored (the workspace is a real organization now).
 */
export function clearWorkspace() {
  window.localStorage.removeItem(WORKSPACE_KEY);
  window.localStorage.removeItem(ONBOARDED_KEY);
}

/* --- Dev bypass ------------------------------------------------------------
   Lets the console be opened without a backend, so its design can be worked
   on while `apid` is down. Writes the same session hint and onboarding flag a
   real sign-in would, plus a marker that tells the 401 handler below to leave
   them alone. Every branch is behind `import.meta.env.DEV`, which Vite
   replaces with `false` in production, so none of this survives a build.
   ------------------------------------------------------------------------- */

const DEV_BYPASS_KEY = 'gregale.dev-bypass';
export const DEV_BYPASS_EMAIL = 'design@gregale.dev';

export function isDevBypass(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return window.localStorage.getItem(DEV_BYPASS_KEY) === 'true';
}

export function enterDevBypass() {
  if (!import.meta.env.DEV) return;
  window.localStorage.setItem(DEV_BYPASS_KEY, 'true');
  writeSession(userFor(DEV_BYPASS_EMAIL));
  markOnboarded();
}

export function exitDevBypass() {
  if (!import.meta.env.DEV) return;
  window.localStorage.removeItem(DEV_BYPASS_KEY);
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

interface AuthValue {
  user: User | null;
  /** Plan, quota limits, and usage. Null until `GET /v1/account` resolves. */
  account: Account | null;
  /** True while the initial session check is in flight. */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (email: string, password: string) => Promise<User>;
  signOut: () => Promise<void>;
  /** Always resolves — the server answers identically whether or not the address exists. */
  requestPasswordReset: (email: string) => Promise<void>;
  refreshAccount: () => Promise<void>;
  /**
   * False once `GET /v1/account` has failed with something other than a 401 —
   * the box is down, or a proxy answered for it. The shell says so once,
   * rather than leaving every panel to report the same outage separately.
   */
  apiReachable: boolean;
  /**
   * True once the API has rejected a session this browser believed was signed
   * in. Lets the console say why it is sending the user to sign in, which a
   * deliberate sign-out never sets.
   */
  sessionExpired: boolean;
  /** The boot verification failed; an OAuth handoff can offer recovery. */
  sessionError: unknown;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Everything but the account record itself, which each sign-in replaces. */
function dropAccountData(queryClient: QueryClient) {
  const predicate = (query: Query) =>
    !(query.queryKey.length === 1 && query.queryKey[0] === 'account');
  queryClient.removeQueries({ type: 'inactive', predicate });
  // A panel already on screen loses its old data and reads again.
  void queryClient.resetQueries({ type: 'active', predicate });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(() => readSession());
  const sessionGeneration = useRef(0);
  // Whose data the query cache holds; null once their session ends.
  const cacheOwner = useRef(user?.email.toLowerCase() ?? null);
  const [apiReachable, setReachable] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [sessionError, setSessionError] = useState<unknown>(null);
  // Only the boot check blocks; later refreshes happen behind the current UI.
  const [loading, setLoading] = useState<boolean>(
    () => readSession() !== null || hasOAuthPending()
  );
  // App mutations already invalidate this family. Keeping a separate auth
  // snapshot left quota and connection state stale until a full page reload.
  const accountQuery = useQuery({
    queryKey: ['account'],
    queryFn: ({ signal }) => unwrap(api.GET('/v1/account', { signal })),
    enabled: Boolean(user) && !loading,
    staleTime: 30_000,
    retry: false,
  });
  const account = user ? (accountQuery.data ?? null) : null;
  // Product analytics follows the account by its opaque id, never the email.
  const accountId = account?.id;
  const accountPlan = account?.plan;
  useEffect(() => {
    if (accountId) identify(accountId, { plan: accountPlan ?? undefined });
  }, [accountId, accountPlan]);

  const setSession = useCallback(
    (next: User | null) => {
      writeSession(next);
      setUser(next);
      if (next) {
        setSessionExpired(false);
        // Most query keys do not name the account, and signing in does not reload
        // the page: drop what the last person here was shown. Doing it now rather
        // than at sign-out keeps panels still on screen from refetching signed out.
        const owner = next.email.toLowerCase();
        if (cacheOwner.current !== owner) {
          cacheOwner.current = owner;
          dropAccountData(queryClient);
        }
      }
      if (!next) {
        cacheOwner.current = null;
        resetIdentity();
        sessionGeneration.current++;
        void queryClient.cancelQueries({ queryKey: ['account'] });
        queryClient.removeQueries({ queryKey: ['account'] });
      }
    },
    [queryClient]
  );

  const refreshAccount = useCallback(async () => {
    const generation = sessionGeneration.current;
    const fetchAccount = () =>
      queryClient.fetchQuery({
        queryKey: ['account'],
        queryFn: ({ signal }) => unwrap(api.GET('/v1/account', { signal })),
        staleTime: 0,
      });
    // A newer fetch of the same key cancels this one. That is not the API
    // being down: wait for the fetch that replaced it instead.
    const next = await fetchAccount().catch((err: unknown) => {
      if (isCancelledError(err)) return fetchAccount();
      throw err;
    });
    if (generation !== sessionGeneration.current) return;
    setReachable(true);
    setSessionError(null);
    // The server is authoritative on the address; a hint written from a typo'd
    // or since-changed email gets corrected here.
    if (next.email) {
      setSession(userFor(next.email));
      organicAccount(next);
    }
  }, [queryClient, setSession]);

  /**
   * Any 401 from anywhere means the cookie is gone or expired. Drop the hint so
   * the guards send the user to sign in, rather than leaving every panel
   * showing an error it cannot explain.
   */
  useEffect(() => {
    setUnauthorizedHandler(() => {
      // With no backend there is no cookie, so every call is a 401; under the
      // dev bypass that must not bounce the designer back to sign-in.
      if (isDevBypass()) return;
      if (readSession()) {
        setSessionExpired(true);
        clearOrganicVisit();
      }
      sessionGeneration.current++;
      cacheOwner.current = null;
      resetIdentity();
      writeSession(null);
      setUser(null);
      // Preserve the rejecting request's ApiError so OAuth recovery can
      // distinguish an expired session from a transport failure.
      queryClient.setQueryData(['account'], null);
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  // Each effect lifetime owns its verification. StrictMode detaches the query
  // observer and cancels the first read: the remount must start a replacement,
  // including a fresh OAuth return that has no client-side user hint yet.
  useEffect(() => {
    let active = true;
    if (!readSession() && !hasOAuthPending()) {
      return;
    }
    async function verify() {
      while (active) {
        try {
          await refreshAccount();
          break;
        } catch (err: unknown) {
          if (!active) return;
          if (isCancelledError(err)) continue;
          setSessionError(err);
          if (!(err instanceof ApiError && err.isAuth)) setReachable(false);
          if (hasOAuthPending() && err instanceof ApiError && err.isAuth) clearOAuthPending();
          break;
        }
      }
      if (active) setLoading(false);
    }
    void verify();
    return () => {
      active = false;
    };
  }, [refreshAccount]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await unwrap(api.POST('/login', { body: { email: email.trim(), password } }));
      // An unverified account is mailed a link here too.
      noteVerificationMail(email);
      const next = userFor(email);
      setSession(next);
      // Fire and forget: the plan and quota banner can arrive a beat later
      // rather than holding up the redirect into the console.
      void refreshAccount().catch(() => {});
      return next;
    },
    [refreshAccount, setSession]
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      organicSignupAttempt();
      await unwrap(
        api.POST('/signup', {
          body: { email: email.trim(), password },
        })
      );
      noteVerificationMail(email);
      const next = userFor(email);
      setSession(next);
      void refreshAccount().catch(() => {});
      return next;
    },
    [refreshAccount, setSession]
  );

  /**
   * Clears locally *first*, then tells the server.
   *
   * Order matters: callers sign out and navigate to `/login` in the same tick,
   * and the route guard reads the hint synchronously. Awaiting the round-trip
   * before clearing would let the guard still see a session and bounce the user
   * straight back into the console.
   *
   * The server call is best-effort for the same reason — a failed logout leaves
   * a cookie the server expires on its own, and refusing to sign someone out
   * because the network blipped is the worse failure.
   */
  const signOut = useCallback(async () => {
    exitDevBypass();
    clearOrganicVisit();
    setSession(null);
    await endServerSessionBestEffort();
  }, [setSession]);

  const requestPasswordReset = useCallback(async (email: string) => {
    await unwrap(api.POST('/login/forgot', { body: { email: email.trim() } }));
  }, []);

  const value = useMemo(
    () => ({
      user,
      account,
      loading,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      refreshAccount,
      apiReachable,
      sessionExpired,
      sessionError,
    }),
    [
      user,
      account,
      loading,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      refreshAccount,
      apiReachable,
      sessionExpired,
      sessionError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
