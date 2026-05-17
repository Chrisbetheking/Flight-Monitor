import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Bell,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Database,
  LogOut,
  Plane,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AlertLog, CollectLog, DashboardData, PriceHistory, WatchInput, WatchItem } from './types';
import { api, clearAdminToken, getAdminToken, getDefaultApiBase, saveAdminToken, saveApiBase } from './lib/api';
import { formatDateTime, formatMoney, statusClass } from './lib/format';

type View = 'dashboard' | 'watchlist' | 'logs' | 'alerts' | 'settings';

const emptyWatch: WatchInput = {
  name: 'TFU to KUL Sichuan Airlines',
  origin: 'TFU',
  destination: 'KUL',
  start_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  end_date: new Date(Date.now() + 35 * 86400000).toISOString().slice(0, 10),
  airline_code: '3U',
  target_price: 1200,
  currency: 'CNY',
  adults: 1,
  enabled: 1,
  notes: '',
};

export default function App() {
  const [apiBase, setApiBase] = useState(getDefaultApiBase());
  const [token, setToken] = useState(getAdminToken());
  const [isAuthed, setIsAuthed] = useState(Boolean(getAdminToken()));
  const [view, setView] = useState<View>('dashboard');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [watchlist, setWatchlist] = useState<WatchItem[]>([]);
  const [history, setHistory] = useState<PriceHistory[]>([]);
  const [logs, setLogs] = useState<CollectLog[]>([]);
  const [alerts, setAlerts] = useState<AlertLog[]>([]);
  const [selectedWatchId, setSelectedWatchId] = useState<number | undefined>(undefined);
  const [editing, setEditing] = useState<WatchItem | null>(null);
  const [showForm, setShowForm] = useState(false);

  async function loadAll() {
    if (!isAuthed) return;
    setLoading(true);
    setError(null);
    try {
      const [dash, watches, h, logData, alertData] = await Promise.all([
        api.dashboard(),
        api.listWatchlist(),
        api.history(undefined, 500),
        api.logs(),
        api.alerts(),
      ]);
      setDashboard(dash);
      setWatchlist(watches);
      setHistory(h);
      setLogs(logData);
      setAlerts(alertData);
      if (!selectedWatchId && watches[0]) setSelectedWatchId(watches[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthed]);

  function login(event: FormEvent) {
    event.preventDefault();
    saveApiBase(apiBase);
    saveAdminToken(token);
    setIsAuthed(true);
    setMessage('Saved locally. Loading your dashboard...');
  }

  function logout() {
    clearAdminToken();
    setToken('');
    setIsAuthed(false);
  }

  async function runCollectAll() {
    setLoading(true);
    setError(null);
    try {
      await api.collectAll();
      setMessage('Collection started and completed. Data refreshed.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function runCollectOne(id: number) {
    setLoading(true);
    setError(null);
    try {
      await api.collectOne(id);
      setMessage('Manual check completed.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function removeWatch(id: number) {
    if (!confirm('Delete this watch and all related history?')) return;
    setLoading(true);
    setError(null);
    try {
      await api.deleteWatch(id);
      setMessage('Watch deleted.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const selectedWatch = watchlist.find((item) => item.id === selectedWatchId) || watchlist[0];
  const selectedHistory = useMemo(() => {
    const id = selectedWatch?.id;
    return history
      .filter((item) => !id || item.watch_id === id)
      .slice()
      .sort((a, b) => new Date(a.collected_at).getTime() - new Date(b.collected_at).getTime())
      .map((item) => ({
        ...item,
        label: `${item.departure_date}\n${new Date(item.collected_at.replace(' ', 'T') + 'Z').toLocaleDateString('zh-CN')}`,
      }));
  }, [history, selectedWatch?.id]);

  if (!isAuthed) {
    return (
      <main className="login-shell">
        <section className="login-card">
          <div className="brand-block">
            <div className="brand-icon"><Plane size={30} /></div>
            <div>
              <p className="eyebrow">Personal Flight Monitor</p>
              <h1>四川航空机票监控系统</h1>
              <p className="muted">输入你的 Worker 地址和后台管理密码。密码只保存在你的浏览器里，真正的校验在 Cloudflare Worker 后端完成。</p>
            </div>
          </div>
          <form onSubmit={login} className="login-form">
            <label>
              Worker API URL
              <input value={apiBase} onChange={(e) => setApiBase(e.target.value)} placeholder="https://xxx.workers.dev" />
            </label>
            <label>
              Admin Token / 登录密码
              <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Your ADMIN_TOKEN" type="password" />
            </label>
            <button className="primary-btn" type="submit"><Shield size={18} /> Enter Dashboard</button>
          </form>
          <p className="tip">安全提示：不要把 ADMIN_TOKEN 写进前端代码，也不要发给别人。</p>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="logo-row">
          <div className="logo"><Plane size={22} /></div>
          <div>
            <strong>Flight Monitor</strong>
            <span>Cloudflare System</span>
          </div>
        </div>
        <nav>
          <NavButton icon={<Activity size={18} />} label="Dashboard" active={view === 'dashboard'} onClick={() => setView('dashboard')} />
          <NavButton icon={<Plane size={18} />} label="Watchlist" active={view === 'watchlist'} onClick={() => setView('watchlist')} />
          <NavButton icon={<Database size={18} />} label="Logs" active={view === 'logs'} onClick={() => setView('logs')} />
          <NavButton icon={<Bell size={18} />} label="Alerts" active={view === 'alerts'} onClick={() => setView('alerts')} />
          <NavButton icon={<Settings size={18} />} label="Settings" active={view === 'settings'} onClick={() => setView('settings')} />
        </nav>
        <button className="ghost-btn logout" onClick={logout}><LogOut size={16} /> Logout</button>
      </aside>

      <main className="content">
        <header className="topbar">
          <div>
            <p className="eyebrow">Default airline: Sichuan Airlines 3U</p>
            <h1>{titleFor(view)}</h1>
          </div>
          <div className="actions">
            <button className="secondary-btn" onClick={loadAll} disabled={loading}><RefreshCw size={16} /> Refresh</button>
            <button className="primary-btn" onClick={runCollectAll} disabled={loading}><Activity size={16} /> Check All</button>
          </div>
        </header>

        {message && <div className="notice success" onClick={() => setMessage(null)}><CheckCircle2 size={18} /> {message}</div>}
        {error && <div className="notice danger" onClick={() => setError(null)}><AlertCircle size={18} /> {error}</div>}

        {view === 'dashboard' && (
          <Dashboard
            dashboard={dashboard}
            watchlist={watchlist}
            selectedWatch={selectedWatch}
            selectedWatchId={selectedWatchId}
            setSelectedWatchId={setSelectedWatchId}
            selectedHistory={selectedHistory}
          />
        )}

        {view === 'watchlist' && (
          <Watchlist
            watchlist={watchlist}
            history={history}
            onNew={() => { setEditing(null); setShowForm(true); }}
            onEdit={(item) => { setEditing(item); setShowForm(true); }}
            onDelete={removeWatch}
            onCollect={runCollectOne}
          />
        )}

        {view === 'logs' && <Logs logs={logs} />}
        {view === 'alerts' && <Alerts alerts={alerts} />}
        {view === 'settings' && <SettingsPanel apiBase={apiBase} token={token} setApiBase={setApiBase} setToken={setToken} save={() => { saveApiBase(apiBase); saveAdminToken(token); setMessage('Settings saved locally.'); }} />}

        {showForm && (
          <WatchForm
            initial={editing}
            onClose={() => setShowForm(false)}
            onSaved={async () => { setShowForm(false); await loadAll(); }}
          />
        )}
      </main>
    </div>
  );
}

function titleFor(view: View) {
  const map: Record<View, string> = {
    dashboard: 'Dashboard',
    watchlist: 'Watchlist',
    logs: 'Collection Logs',
    alerts: 'Alert History',
    settings: 'Settings',
  };
  return map[view];
}

function NavButton({ icon, label, active, onClick }: { icon: ReactNode; label: string; active: boolean; onClick: () => void }) {
  return <button className={`nav-btn ${active ? 'active' : ''}`} onClick={onClick}>{icon}<span>{label}</span></button>;
}

function Dashboard({ dashboard, watchlist, selectedWatch, selectedWatchId, setSelectedWatchId, selectedHistory }: {
  dashboard: DashboardData | null;
  watchlist: WatchItem[];
  selectedWatch?: WatchItem;
  selectedWatchId?: number;
  setSelectedWatchId: (id: number) => void;
  selectedHistory: Array<PriceHistory & { label: string }>;
}) {
  const latestPrice = selectedHistory[selectedHistory.length - 1];
  const minPrice = selectedHistory.length ? Math.min(...selectedHistory.map((item) => item.price)) : undefined;
  const target = selectedWatch?.target_price;
  const recommendation = latestPrice && target && latestPrice.price <= target ? '建议尽快核实购买' : '继续观察价格';

  return (
    <div className="grid-page">
      <section className="stats-grid">
        <StatCard icon={<Plane />} label="Total Watches" value={dashboard?.counts.total_watches ?? 0} />
        <StatCard icon={<CheckCircle2 />} label="Enabled" value={dashboard?.counts.enabled_watches ?? 0} />
        <StatCard icon={<CircleDollarSign />} label="Best Price" value={minPrice ? formatMoney(minPrice, selectedWatch?.currency) : '-'} />
        <StatCard icon={<Bell />} label="Alerts Sent" value={dashboard?.alert_count ?? 0} />
      </section>

      <section className="panel hero-panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Selected Route</p>
            <h2>{selectedWatch ? `${selectedWatch.origin} → ${selectedWatch.destination}` : 'No watch selected'}</h2>
          </div>
          <select value={selectedWatchId} onChange={(e) => setSelectedWatchId(Number(e.target.value))}>
            {watchlist.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <div className="recommendation">
          <div>
            <span>Latest price</span>
            <strong>{latestPrice ? formatMoney(latestPrice.price, latestPrice.currency) : '-'}</strong>
          </div>
          <div>
            <span>Target</span>
            <strong>{target ? formatMoney(target, selectedWatch?.currency) : '-'}</strong>
          </div>
          <div>
            <span>Decision</span>
            <strong>{recommendation}</strong>
          </div>
        </div>
        <PriceChart data={selectedHistory} />
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Latest Snapshots</h2></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Route</th><th>Date</th><th>Airline</th><th>Price</th><th>Collected</th></tr></thead>
            <tbody>
              {(dashboard?.latest || []).map((item) => (
                <tr key={item.id}>
                  <td>{item.origin} → {item.destination}</td>
                  <td>{item.departure_date}</td>
                  <td>{item.airline_code} {item.flight_number || ''}</td>
                  <td>{formatMoney(item.price, item.currency)}</td>
                  <td>{formatDateTime(item.collected_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: ReactNode; label: string; value: string | number }) {
  return <div className="stat-card"><div className="stat-icon">{icon}</div><span>{label}</span><strong>{value}</strong></div>;
}

function PriceChart({ data }: { data: Array<PriceHistory & { label: string }> }) {
  if (!data.length) return <div className="empty-chart">No price data yet. Click “Check All” or wait for the Cron Trigger.</div>;
  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={data} margin={{ top: 10, right: 18, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="currentColor" stopOpacity={0.22} />
              <stop offset="95%" stopColor="currentColor" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="departure_date" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={(value) => [formatMoney(Number(value)), 'Price']} labelFormatter={(label) => `Departure: ${label}`} />
          <Area type="monotone" dataKey="price" stroke="currentColor" fill="url(#priceFill)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function Watchlist({ watchlist, history, onNew, onEdit, onDelete, onCollect }: {
  watchlist: WatchItem[];
  history: PriceHistory[];
  onNew: () => void;
  onEdit: (item: WatchItem) => void;
  onDelete: (id: number) => void;
  onCollect: (id: number) => void;
}) {
  function latestFor(id: number) {
    return history.filter((item) => item.watch_id === id).sort((a, b) => new Date(b.collected_at).getTime() - new Date(a.collected_at).getTime())[0];
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div><p className="eyebrow">Custom route monitoring</p><h2>Watchlist</h2></div>
        <button className="primary-btn" onClick={onNew}><Plus size={16} /> New Watch</button>
      </div>
      <div className="watch-grid">
        {watchlist.map((item) => {
          const latest = latestFor(item.id);
          const isGood = latest && latest.price <= item.target_price;
          return (
            <article className="watch-card" key={item.id}>
              <div className="watch-top">
                <div>
                  <h3>{item.name}</h3>
                  <p>{item.origin} → {item.destination} · {item.airline_code} · {item.start_date} to {item.end_date}</p>
                </div>
                <span className={`badge ${item.enabled ? 'success' : 'muted'}`}>{item.enabled ? 'Enabled' : 'Paused'}</span>
              </div>
              <div className="watch-metrics">
                <div><span>Target</span><strong>{formatMoney(item.target_price, item.currency)}</strong></div>
                <div><span>Latest</span><strong>{latest ? formatMoney(latest.price, latest.currency) : '-'}</strong></div>
                <div><span>Status</span><strong>{isGood ? 'Below target' : 'Watching'}</strong></div>
              </div>
              {item.notes && <p className="notes">{item.notes}</p>}
              <div className="card-actions">
                <button className="secondary-btn" onClick={() => onCollect(item.id)}><RefreshCw size={15} /> Check</button>
                <button className="secondary-btn" onClick={() => onEdit(item)}>Edit</button>
                <button className="danger-btn" onClick={() => onDelete(item.id)}><Trash2 size={15} /> Delete</button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function WatchForm({ initial, onClose, onSaved }: { initial: WatchItem | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<WatchInput>(() => initial ? {
    name: initial.name,
    origin: initial.origin,
    destination: initial.destination,
    start_date: initial.start_date,
    end_date: initial.end_date,
    airline_code: initial.airline_code,
    target_price: initial.target_price,
    currency: initial.currency,
    adults: initial.adults,
    enabled: initial.enabled,
    notes: initial.notes || '',
  } : emptyWatch);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof WatchInput>(key: K, value: WatchInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (initial) await api.updateWatch(initial.id, form);
      else await api.createWatch(form);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <form className="modal-card" onSubmit={submit}>
        <div className="panel-head"><h2>{initial ? 'Edit Watch' : 'New Watch'}</h2><button type="button" className="secondary-btn" onClick={onClose}>Close</button></div>
        {error && <div className="notice danger"><AlertCircle size={16} /> {error}</div>}
        <div className="form-grid">
          <label>Name<input value={form.name} onChange={(e) => set('name', e.target.value)} /></label>
          <label>Airline Code<input value={form.airline_code} onChange={(e) => set('airline_code', e.target.value.toUpperCase())} placeholder="3U" /></label>
          <label>Origin<input value={form.origin} onChange={(e) => set('origin', e.target.value.toUpperCase())} placeholder="TFU" /></label>
          <label>Destination<input value={form.destination} onChange={(e) => set('destination', e.target.value.toUpperCase())} placeholder="KUL" /></label>
          <label>Start Date<input type="date" value={form.start_date} onChange={(e) => set('start_date', e.target.value)} /></label>
          <label>End Date<input type="date" value={form.end_date} onChange={(e) => set('end_date', e.target.value)} /></label>
          <label>Target Price<input type="number" value={form.target_price} onChange={(e) => set('target_price', Number(e.target.value))} /></label>
          <label>Currency<input value={form.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></label>
          <label>Adults<input type="number" min={1} value={form.adults} onChange={(e) => set('adults', Number(e.target.value))} /></label>
          <label>Enabled<select value={form.enabled} onChange={(e) => set('enabled', Number(e.target.value))}><option value={1}>Enabled</option><option value={0}>Paused</option></select></label>
          <label className="full">Notes<textarea value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} /></label>
        </div>
        <button className="primary-btn" disabled={saving} type="submit">{saving ? 'Saving...' : 'Save Watch'}</button>
      </form>
    </div>
  );
}

function Logs({ logs }: { logs: CollectLog[] }) {
  return (
    <section className="panel">
      <div className="panel-head"><h2>Collection Logs</h2></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Status</th><th>Watch</th><th>Message</th><th>Started</th><th>Finished</th></tr></thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td><span className={`badge ${statusClass(log.status)}`}>{log.status}</span></td>
                <td>{log.watch_id || '-'}</td>
                <td>{log.message}</td>
                <td>{formatDateTime(log.started_at)}</td>
                <td>{formatDateTime(log.finished_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Alerts({ alerts }: { alerts: AlertLog[] }) {
  return (
    <section className="panel">
      <div className="panel-head"><h2>Alert History</h2></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Route</th><th>Date</th><th>Price</th><th>Reason</th><th>Channel</th><th>Sent</th></tr></thead>
          <tbody>
            {alerts.map((alert) => (
              <tr key={alert.id}>
                <td>{alert.origin} → {alert.destination}</td>
                <td>{alert.departure_date}</td>
                <td>{formatMoney(alert.price, alert.currency)}</td>
                <td>{alert.reason}</td>
                <td>{alert.channel}</td>
                <td>{formatDateTime(alert.sent_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SettingsPanel({ apiBase, token, setApiBase, setToken, save }: {
  apiBase: string;
  token: string;
  setApiBase: (value: string) => void;
  setToken: (value: string) => void;
  save: () => void;
}) {
  return (
    <section className="panel settings-panel">
      <div className="panel-head"><h2>Settings</h2></div>
      <div className="settings-grid">
        <label>Worker API URL<input value={apiBase} onChange={(e) => setApiBase(e.target.value)} /></label>
        <label>Admin Token<input type="password" value={token} onChange={(e) => setToken(e.target.value)} /></label>
      </div>
      <button className="primary-btn" onClick={save}>Save Locally</button>
      <div className="info-box">
        <h3>Where should the login password live?</h3>
        <p>真正的登录密码应该放在 Cloudflare Worker 的 Secret 里，名字是 <code>ADMIN_TOKEN</code>。前端不内置密码，只是在你的浏览器里临时保存一份，发送请求时带到后端校验。</p>
      </div>
      <div className="info-box">
        <h3>Recommended secrets</h3>
        <p><code>ADMIN_TOKEN</code>, <code>NTFY_TOPIC</code>, <code>AMADEUS_CLIENT_ID</code>, <code>AMADEUS_CLIENT_SECRET</code></p>
      </div>
    </section>
  );
}
