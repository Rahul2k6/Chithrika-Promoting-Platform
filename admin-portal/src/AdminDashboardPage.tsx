import { AlertTriangle, ExternalLink, Lock, LogOut, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  fetchAdminMetrics,
  fetchAdminStatus,
  formatBytes,
  loginAdmin,
  logoutAdmin,
  type AdminMetricsResponse,
} from './adminApi';

const PUBLIC_SITE_URL = 'https://chithrika.netlify.app';

export function AdminDashboardPage() {
  // Held strictly in React memory (never persisted in localStorage/sessionStorage)
  const [token, setToken] = useState('');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [metrics, setMetrics] = useState<AdminMetricsResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const clearSession = useCallback((message?: string) => {
    setToken('');
    setExpiresAt(null);
    setMetrics(null);
    setPasscode('');
    if (message) setError(message);
  }, []);

  const loadStatus = useCallback(async (currentToken?: string) => {
    try {
      const s = await fetchAdminStatus(currentToken);
      setConfigured(s.configured);
      if (currentToken && !s.authenticated) {
        clearSession('Your administrator session expired. Please sign in again.');
      }
    } catch {
      setConfigured(false);
      setError('Unable to reach the Chithrika Worker admin API. Verify VITE_PUBLISH_API_BASE and CORS.');
    }
  }, [clearSession]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Automatically clear the in-memory admin session when it expires
  useEffect(() => {
    if (!token || !expiresAt) return;
    const msRemaining = Date.parse(expiresAt) - Date.now();
    if (!Number.isFinite(msRemaining) || msRemaining <= 0) {
      clearSession('Your administrator session expired. Please sign in again.');
      return;
    }
    const timer = window.setTimeout(() => {
      clearSession('Your administrator session expired. Please sign in again.');
    }, msRemaining);
    return () => window.clearTimeout(timer);
  }, [token, expiresAt, clearSession]);

  const loadMetrics = useCallback(
    async (authToken: string) => {
      setBusy(true);
      setError('');
      try {
        const data = await fetchAdminMetrics(authToken);
        setMetrics(data);
      } catch (err) {
        const status = (err as { status?: number })?.status;
        if (status === 401) {
          clearSession('Your administrator session expired or was revoked. Please sign in again.');
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load metrics.');
      } finally {
        setBusy(false);
      }
    },
    [clearSession]
  );

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    if (!configured) return;
    setBusy(true);
    setError('');
    try {
      const session = await loginAdmin(passcode);
      setToken(session.token);
      setExpiresAt(session.expiresAt);
      setPasscode('');
      await loadMetrics(session.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await logoutAdmin(token).catch(() => {});
    }
    clearSession();
  };

  const formattedExpiry =
    expiresAt && !Number.isNaN(Date.parse(expiresAt))
      ? new Date(expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : null;

  return (
    <div className="min-h-screen bg-[#070605] text-[#F5F2EC]">
      {/* Standalone Admin Portal Header */}
      <header className="border-b border-[#25211C] bg-[#070605]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-5 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            <span className="font-serif text-xl font-medium tracking-[0.2em] text-[#FAF8F4] uppercase">
              Chithrika
            </span>
            <span className="font-mono text-[10.5px] tracking-[0.16em] text-[#C9AC77] uppercase">
              Admin Portal
            </span>
          </div>
          <a
            href={PUBLIC_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#C8C1B4] transition-colors hover:text-[#E5CFA0]"
          >
            Public Site
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      {configured === null ? (
        <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center text-[#C8C1B4]">
          Checking admin status...
        </div>
      ) : !token || !metrics ? (
        <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-5 py-16">
          <div className="w-full max-w-[460px] border border-[#25211C] bg-[#0C0B09] p-8 sm:p-10">
            <Lock className="h-6 w-6 text-[#C9AC77]" aria-hidden="true" />
            <p className="mt-4 font-mono text-[11px] tracking-[0.18em] text-[#C9AC77] uppercase">
              Internal Administration
            </p>
            <h1 className="mt-2 font-serif text-3xl font-medium text-[#FAF8F4]">
              Monitoring Sign-In
            </h1>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#9E978B]">
              {configured
                ? 'Sign in with your administrator passcode to view free-tier storage and upload metrics.'
                : 'Administrator authentication is not configured on the backend yet. Set the ADMIN_PASSCODE secret on your Cloudflare Worker and refresh this page.'}
            </p>

            {configured && (
              <form onSubmit={handleAuth} className="mt-6 space-y-4">
                <input
                  required
                  autoComplete="current-password"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter passcode"
                  className="h-12 w-full border border-[#2F2A23] bg-[#070605] px-4 text-[14px] text-[#FAF8F4] focus:border-[#C9AC77] focus:outline-none"
                />
                {error && <p className="text-[13px] text-red-300">{error}</p>}
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-12 w-full items-center justify-center bg-[#C9AC77] text-[13px] font-semibold text-[#070605] transition-colors hover:bg-[#E5CFA0] disabled:opacity-60"
                >
                  {busy ? 'Verifying...' : 'Open Monitoring Dashboard'}
                </button>
              </form>
            )}

            {!configured && error && (
              <p className="mt-5 text-[13px] text-red-300">{error}</p>
            )}

            <p className="mt-5 border-t border-[#201C17] pt-4 text-[11.5px] text-[#8A8377]">
              Verified exclusively on the Cloudflare Worker backend using{' '}
              <code className="font-mono text-[#C9AC77]">ADMIN_PASSCODE</code>.
              Sessions expire automatically and are never stored in browser storage.
            </p>
          </div>
        </main>
      ) : (
        <main className="mx-auto max-w-[1200px] px-5 pb-24 pt-14 sm:px-6 lg:px-10">
          <div className="flex flex-col justify-between gap-4 border-b border-[#25211C] pb-8 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[11.5px] tracking-[0.2em] text-[#C9AC77] uppercase">
                Free-Tier Monitoring
              </p>
              <h1 className="mt-3 font-serif text-4xl font-medium text-[#FAF8F4] sm:text-5xl">
                Platform Usage
              </h1>
              <p className="mt-1 font-mono text-[11px] text-[#9E978B]">
                Protected by ADMIN_PASSCODE backend secret
                {formattedExpiry ? ` · Session expires at ${formattedExpiry}` : ''}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => loadMetrics(token)}
                disabled={busy}
                className="inline-flex h-10 items-center gap-1.5 border border-[#2F2A23] px-4 text-[12px] text-[#FAF8F4] transition-colors hover:border-[#C9AC77] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 items-center gap-1.5 border border-[#2F2A23] px-4 text-[12px] text-[#C8C1B4] transition-colors hover:border-red-400 hover:text-red-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-6 border border-red-500/40 bg-red-950/25 p-4 text-[13px] text-red-200">
              {error}
            </div>
          )}

          {/* Storage quota threshold warning */}
          {metrics.storageStatus !== 'healthy' && (
            <div
              className={`mt-6 flex items-center gap-3 border p-4 text-[13.5px] ${
                metrics.storageStatus === 'critical'
                  ? 'border-red-500/50 bg-red-950/30 text-red-200'
                  : 'border-amber-500/50 bg-amber-950/25 text-amber-200'
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Storage usage is at <strong>{metrics.storageUsagePercent}%</strong> of the configured quota ({formatBytes(metrics.storageQuotaBytes)}).
              </span>
            </div>
          )}

          {/* Stats grid */}
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: 'Published Books', value: metrics.totalPublishedBooks },
              {
                label: 'Unpublished / Unlisted',
                value: `${metrics.totalUnpublishedBooks} / ${metrics.totalUnlistedBooks}`,
              },
              { label: 'Total Uploads', value: metrics.totalUploads },
              { label: 'Reader Requests', value: metrics.totalReadRequests },
              { label: 'Failed Uploads', value: metrics.failedUploads },
              { label: 'Encrypted Storage', value: formatBytes(metrics.totalEncryptedStorageBytes) },
              { label: 'Storage Quota', value: formatBytes(metrics.storageQuotaBytes) },
              { label: 'Max Package Cap', value: formatBytes(metrics.maxPackageBytes) },
            ].map((item) => (
              <div key={item.label} className="border border-[#25211C] bg-[#0C0B09] p-5">
                <p className="font-mono text-[10.5px] tracking-[0.12em] text-[#9E978B] uppercase">
                  {item.label}
                </p>
                <p className="mt-2 font-mono text-2xl tabular text-[#FAF8F4]">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          {/* Storage bar */}
          <div className="mt-8 border border-[#25211C] bg-[#0C0B09] p-6">
            <div className="flex items-center justify-between font-mono text-[12px]">
              <span className="text-[#C8C1B4]">Quota Utilization</span>
              <span className="tabular text-[#E5CFA0]">{metrics.storageUsagePercent}%</span>
            </div>
            <div className="mt-3 h-2 w-full bg-[#1C1915]">
              <div
                style={{ width: `${Math.max(metrics.storageUsagePercent, 1)}%` }}
                className={`h-full ${
                  metrics.storageStatus === 'critical'
                    ? 'bg-red-500'
                    : metrics.storageStatus === 'warning'
                    ? 'bg-amber-400'
                    : 'bg-[#C9AC77]'
                }`}
              />
            </div>
          </div>

          {/* Recent publications */}
          <div className="mt-10 overflow-x-auto border border-[#25211C] bg-[#0C0B09]">
            <table className="w-full min-w-[680px] border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[#25211C] font-mono text-[10.5px] tracking-[0.12em] text-[#9E978B] uppercase">
                  <th className="p-4">Title</th>
                  <th className="p-4">Author</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Size</th>
                  <th className="p-4">Reads</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#201C17]">
                {metrics.recentPublications.map((pub) => (
                  <tr key={pub.id}>
                    <td className="p-4 font-medium text-[#FAF8F4]">
                      {pub.title}{' '}
                      <span className="font-mono text-[10.5px] text-[#938C80]">
                        (Ed. {pub.edition})
                      </span>
                    </td>
                    <td className="p-4 text-[#C8C1B4]">{pub.authorName}</td>
                    <td className="p-4 font-mono text-[11px] capitalize text-[#E5CFA0]">
                      {pub.status} · {pub.visibility}
                    </td>
                    <td className="p-4 font-mono tabular text-[#B8B1A5]">
                      {formatBytes(pub.encryptedSizeBytes)}
                    </td>
                    <td className="p-4 font-mono tabular text-[#B8B1A5]">
                      {pub.readCount}
                    </td>
                  </tr>
                ))}
                {metrics.recentPublications.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-[#9E978B]">
                      No publications recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </main>
      )}
    </div>
  );
}
