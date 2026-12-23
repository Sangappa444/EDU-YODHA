'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Mail, Users, CheckCircle2, Clock, XCircle, AlertTriangle,
  Eye, Send, Upload, Download, RefreshCw, Trash2, Search
} from 'lucide-react';
import { CAMPAIGN_STATUSES, CampaignStatus } from '@/lib/campaignConstants';

interface Recipient {
  _id: string;
  email: string;
  studentName: string;
  usn: string;
  status: CampaignStatus;
  emailStatus: 'pending' | 'sent' | 'failed';
  sentAt?: string;
  respondedAt?: string;
  lastError: string;
  notes: string;
}

interface CampaignStats {
  total: number;
  paymentCompleted: number;
  needsMoreTime: number;
  declined: number;
  noResponse: number;
  deliveryFailed: number;
  sentCount: number;
  pendingSendCount: number;
}

interface CampaignOption {
  key: string;
  label: string;
}

interface EmailPreview {
  from: string;
  replyTo: string;
  subject: string;
  whatsappUrl: string;
  html: string;
}

const STATUS_BADGE: Record<string, string> = {
  'Payment Completed': 'bg-green-100 text-green-700',
  'Interested – Needs More Time': 'bg-blue-100 text-blue-700',
  'Declined': 'bg-slate-200 text-slate-700',
  'No Response': 'bg-amber-100 text-amber-800',
  'Email Delivery Failed': 'bg-red-100 text-red-700',
};

const DELIVERY_BADGE: Record<string, string> = {
  sent: 'bg-emerald-100 text-emerald-700',
  pending: 'bg-slate-100 text-slate-600',
  failed: 'bg-red-100 text-red-700',
};

export default function AdminCampaignPanel() {
  const [campaignKey, setCampaignKey] = useState('vtu-eod-5pm-23dec2026');
  const [campaigns, setCampaigns] = useState<CampaignOption[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [stats, setStats] = useState<CampaignStats | null>(null);
  const [preview, setPreview] = useState<EmailPreview | null>(null);
  const [loading, setLoading] = useState(true);

  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showPreview, setShowPreview] = useState(true);
  const [testEmail, setTestEmail] = useState('eduyodha1@gmail.com');
  const [sendingTest, setSendingTest] = useState(false);
  const [sendingAll, setSendingAll] = useState(false);
  const [previewApproved, setPreviewApproved] = useState(false);

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const fetchCampaign = useCallback(async (overrideKey?: string) => {
    setLoading(true);
    try {
      const targetKey = overrideKey ?? campaignKey;
      const res = await fetch(`/api/admin/campaign?campaignKey=${encodeURIComponent(targetKey)}`);
      const data = (await res.json()) as {
        success: boolean;
        campaignKey?: string;
        campaigns?: CampaignOption[];
        recipients?: Recipient[];
        stats?: CampaignStats;
        preview?: EmailPreview;
      };
      if (data.success) {
        if (data.campaigns) setCampaigns(data.campaigns);
        setRecipients(data.recipients ?? []);
        setStats(data.stats ?? null);
        setPreview(data.preview ?? null);
      }
    } catch {
      setBanner({ type: 'err', text: 'Failed to load campaign data.' });
    } finally {
      setLoading(false);
    }
  }, [campaignKey]);

  useEffect(() => {
    fetchCampaign();
  }, [fetchCampaign]);

  async function handleImport() {
    if (!importText.trim()) return;
    setImporting(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/campaign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaignKey, rawText: importText }),
      });
      const data = (await res.json()) as {
        success: boolean;
        added?: number;
        skippedDuplicates?: number;
        invalid?: string[];
        error?: string;
      };
      if (data.success) {
        setImportText('');
        setBanner({
          type: 'ok',
          text: `Imported ${data.added ?? 0} students (${data.skippedDuplicates ?? 0} duplicates skipped${data.invalid?.length ? `, ${data.invalid.length} invalid ignored` : ''}).`,
        });
        await fetchCampaign();
      } else {
        setBanner({ type: 'err', text: data.error || 'Import failed.' });
      }
    } catch {
      setBanner({ type: 'err', text: 'Import request failed.' });
    } finally {
      setImporting(false);
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText((prev) => (prev ? `${prev}\n${reader.result}` : (reader.result as string)));
      }
    };
    reader.readAsText(file);
  }

  async function handleStatusChange(id: string, status: CampaignStatus) {
    setBanner(null);
    await fetch('/api/admin/campaign', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    await fetchCampaign();
  }

  async function handleDelete(id: string) {
    if (!confirm('Remove this student from the campaign list?')) return;
    await fetch(`/api/admin/campaign?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await fetchCampaign();
  }

  async function handleSendTest() {
    if (!testEmail.trim()) return;
    setSendingTest(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/campaign/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'test', campaignKey, testEmail: testEmail.trim() }),
      });
      const data = (await res.json()) as { success: boolean; sentTo?: string; error?: string };
      setBanner(
        data.success
          ? { type: 'ok', text: `Preview test email sent to ${data.sentTo}. Check your inbox!` }
          : { type: 'err', text: data.error || 'Failed to send test email.' }
      );
    } catch {
      setBanner({ type: 'err', text: 'Test send failed.' });
    } finally {
      setSendingTest(false);
    }
  }

  async function handleSendCampaign(mode: 'send-all' | 'retry-failed') {
    if (!previewApproved) {
      setBanner({ type: 'err', text: 'Please open and approve the Email Preview first.' });
      setShowPreview(true);
      return;
    }
    const count =
      mode === 'retry-failed'
        ? recipients.filter((r) => r.emailStatus === 'failed').length
        : recipients.filter((r) => r.emailStatus === 'pending').length;

    if (count === 0) {
      setBanner({ type: 'ok', text: 'No recipients pending in this queue.' });
      return;
    }
    if (!confirm(`Send individual emails (1-by-1) to ${count} student(s) from ${preview?.from}?`)) {
      return;
    }

    setSendingAll(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/campaign/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, campaignKey, approvedPreview: true }),
      });
      const data = (await res.json()) as {
        success: boolean;
        sent?: number;
        failed?: number;
        error?: string;
      };
      if (data.success) {
        setBanner({
          type: 'ok',
          text: `Campaign run finished: ${data.sent ?? 0} sent individually, ${data.failed ?? 0} failed.`,
        });
        await fetchCampaign();
      } else {
        setBanner({ type: 'err', text: data.error || 'Campaign send failed.' });
      }
    } catch {
      setBanner({ type: 'err', text: 'Campaign send request failed.' });
    } finally {
      setSendingAll(false);
    }
  }

  function handleExportCsv() {
    const header = ['Email', 'Name', 'Response Status', 'Delivery Status', 'Sent At', 'Responded At', 'Error'];
    const rows = recipients.map((r) => [
      r.email,
      r.studentName || '',
      r.status,
      r.emailStatus,
      r.sentAt ? new Date(r.sentAt).toISOString() : '',
      r.respondedAt ? new Date(r.respondedAt).toISOString() : '',
      (r.lastError || '').replace(/[\r\n,]+/g, ' '),
    ]);
    const csv = [header, ...rows].map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vtu-internship-campaign-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filtered = recipients.filter((r) => {
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || r.email.toLowerCase().includes(q) || (r.studentName || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-400">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading VTU Internship Campaign…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Campaign Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3">
        <div>
          <p className="text-xs font-bold text-[#0f172a]">Active VTU Internship Email Campaign</p>
          <p className="text-[11px] text-slate-600">
            Switch between today&apos;s 5:00 PM portal payment notice and previous campaigns.
          </p>
        </div>
        <select
          value={campaignKey}
          onChange={(e) => {
            const nextKey = e.target.value;
            setCampaignKey(nextKey);
            setPreviewApproved(false);
            void fetchCampaign(nextKey);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
        >
          {(campaigns.length > 0
            ? campaigns
            : [{ key: 'vtu-eod-5pm-23dec2026', label: 'VTU Portal Payment — 5:00 PM Today (23 Dec 2026)' }]
          ).map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {banner && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium border ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Campaign Dashboard Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Contacted', value: stats?.total ?? 0, icon: <Users className="w-4 h-4" />, cls: 'bg-slate-50 text-slate-700 border-slate-200' },
          { label: 'Payment Completed', value: stats?.paymentCompleted ?? 0, icon: <CheckCircle2 className="w-4 h-4" />, cls: 'bg-green-50 text-green-700 border-green-200' },
          { label: 'Needs More Time', value: stats?.needsMoreTime ?? 0, icon: <Clock className="w-4 h-4" />, cls: 'bg-blue-50 text-blue-700 border-blue-200' },
          { label: 'Declined', value: stats?.declined ?? 0, icon: <XCircle className="w-4 h-4" />, cls: 'bg-slate-100 text-slate-700 border-slate-300' },
          { label: 'No Response', value: stats?.noResponse ?? 0, icon: <Mail className="w-4 h-4" />, cls: 'bg-amber-50 text-amber-800 border-amber-200' },
          { label: 'Delivery Failed', value: stats?.deliveryFailed ?? 0, icon: <AlertTriangle className="w-4 h-4" />, cls: 'bg-red-50 text-red-700 border-red-200' },
        ].map((card) => (
          <div key={card.label} className={`rounded-xl border p-4 ${card.cls}`}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium opacity-80">{card.label}</span>
              {card.icon}
            </div>
            <p className="text-2xl font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Import + Actions Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Import Box */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0f172a]">1. Import Student Emails (Auto-Deduplicated)</h3>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1e40af] cursor-pointer hover:underline">
              <Upload className="w-3.5 h-3.5" /> Upload CSV/TXT
              <input type="file" accept=".csv,.txt" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste student emails (one per line, comma-separated, or Name,email CSV)…"
            className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30"
          />
          <button
            type="button"
            disabled={importing || !importText.trim()}
            onClick={handleImport}
            className="px-4 py-2 bg-[#1e40af] hover:bg-[#1e3a8a] disabled:opacity-50 text-white text-xs font-semibold rounded-lg"
          >
            {importing ? 'Importing…' : 'Import Unique Emails'}
          </button>
        </div>

        {/* Preview & Send Control */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#0f172a]">2. Preview &amp; Individual Send Control</h3>
          <p className="text-xs text-slate-600">
            Sender: <strong className="text-slate-900">{preview?.from}</strong> · Sent: <strong>{stats?.sentCount ?? 0}</strong> · Pending: <strong>{stats?.pendingSendCount ?? 0}</strong>
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              <Eye className="w-3.5 h-3.5" /> {showPreview ? 'Hide Email Preview' : 'Show Email Preview'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              <Download className="w-3.5 h-3.5" /> Export Tracking CSV
            </button>
          </div>

          <div className="flex gap-2 pt-1">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Test email address"
              className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
            />
            <button
              type="button"
              disabled={sendingTest}
              onClick={handleSendTest}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
            >
              {sendingTest ? 'Sending…' : 'Send Test Email'}
            </button>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
            <input
              type="checkbox"
              checked={previewApproved}
              onChange={(e) => setPreviewApproved(e.target.checked)}
              className="rounded border-slate-300"
            />
            I have reviewed the email preview above and approve sending individually.
          </label>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={sendingAll || !previewApproved || (stats?.pendingSendCount ?? 0) === 0}
              onClick={() => handleSendCampaign('send-all')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-xs font-bold"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingAll ? 'Sending Individually…' : `Send Individually (${recipients.filter((r) => r.emailStatus === 'pending').length} pending)`}
            </button>
            {recipients.some((r) => r.emailStatus === 'failed') && (
              <button
                type="button"
                disabled={sendingAll || !previewApproved}
                onClick={() => handleSendCampaign('retry-failed')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                Retry Failed
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Rendered Email Preview */}
      {showPreview && preview && (
        <div className="border border-blue-200 rounded-xl overflow-hidden bg-white">
          <div className="bg-blue-50 px-5 py-3 border-b border-blue-200 text-xs text-slate-700 space-y-1">
            <div><strong>From:</strong> {preview.from}</div>
            <div><strong>Reply-To:</strong> {preview.replyTo}</div>
            <div><strong>Subject:</strong> {preview.subject}</div>
          </div>
          <div className="p-4 bg-slate-100">
            <iframe
              title="Campaign Email Preview"
              srcDoc={preview.html}
              className="w-full h-[520px] bg-white rounded-lg border border-slate-200"
            />
          </div>
        </div>
      )}

      {/* Tracking Table */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-200 bg-slate-50">
          <div className="flex flex-wrap gap-1.5">
            {['all', ...CAMPAIGN_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  statusFilter === st ? 'bg-[#1e40af] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {st === 'all' ? `All (${recipients.length})` : st}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter email or name…"
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="text-left px-4 py-3">#</th>
                <th className="text-left px-4 py-3">Student Email</th>
                <th className="text-left px-4 py-3">Name</th>
                <th className="text-left px-4 py-3">Delivery</th>
                <th className="text-left px-4 py-3">Response Status</th>
                <th className="text-left px-4 py-3">Sent / Responded</th>
                <th className="text-left px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    No campaign recipients imported yet.
                  </td>
                </tr>
              ) : (
                filtered.map((r, idx) => (
                  <tr key={r._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-400">{idx + 1}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{r.email}</td>
                    <td className="px-4 py-3 text-slate-600">{r.studentName || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full font-semibold capitalize ${DELIVERY_BADGE[r.emailStatus] ?? ''}`}>
                        {r.emailStatus}
                      </span>
                      {r.lastError && <p className="text-[11px] text-red-600 mt-0.5 max-w-[200px] truncate" title={r.lastError}>{r.lastError}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={r.status}
                        onChange={(e) => handleStatusChange(r._id, e.target.value as CampaignStatus)}
                        className={`px-2.5 py-1 rounded-lg font-semibold border border-slate-200 ${STATUS_BADGE[r.status] ?? 'bg-white'}`}
                      >
                        {CAMPAIGN_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-white text-slate-800">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      <div>Sent: {r.sentAt ? new Date(r.sentAt).toLocaleString('en-IN') : '—'}</div>
                      {r.respondedAt && (
                        <div className="text-blue-600">Resp: {new Date(r.respondedAt).toLocaleString('en-IN')}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleDelete(r._id)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
