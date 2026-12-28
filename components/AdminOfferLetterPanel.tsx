'use client';

import { useState, useCallback, useEffect } from 'react';
import { Eye, FileText, Send, RefreshCw, CheckCircle2, AlertTriangle, X } from 'lucide-react';

interface ParsedRecipient {
  studentName: string;
  email: string;
  domain?: string;
  usn?: string;
  college?: string;
}

function isSambhramClient(r: ParsedRecipient): boolean {
  const text = `${r.college || ''} ${r.email || ''} ${r.studentName || ''} ${r.usn || ''}`.toLowerCase();
  if (text.includes('sambhram')) return true;
  if (/^1st\d{2}[a-z]{2}\d{3}$/i.test((r.usn || '').trim())) return true;
  return false;
}

interface OfferLetterLogItem {
  _id: string;
  offerRef: string;
  studentName: string;
  studentEmail: string;
  usn: string;
  domain: string;
  offerDate: string;
  startDate: string;
  duration: string;
  mode: string;
  signatoryName: string;
  signatoryTitle: string;
  status: 'sent' | 'failed';
  error?: string;
  sentAt: string;
}

function parseRecipients(raw: string): ParsedRecipient[] {
  const seen = new Set<string>();
  const out: ParsedRecipient[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const emailMatch = trimmed.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    if (!emailMatch) continue;
    const email = emailMatch[0].toLowerCase();
    if (seen.has(email)) continue;
    seen.add(email);

    const parts = trimmed.split(/[,\t;|]+/).map((s) => s.trim()).filter(Boolean);
    const nonEmailParts = parts.filter((p) => !p.includes('@'));
    const studentName = nonEmailParts[0] || '';
    const domain = nonEmailParts[1] || '';
    const usn = nonEmailParts[2] || '';
    const college = nonEmailParts[3] || '';

    out.push({ studentName, email, domain, usn, college });
  }
  return out;
}

export default function AdminOfferLetterPanel() {
  const [rawRecipients, setRawRecipients] = useState('');
  const [domain, setDomain] = useState('Full Stack Web Development');
  const [offerDate, setOfferDate] = useState('23 December 2026');
  const [startDate, setStartDate] = useState('To Be Announced');
  const [duration, setDuration] = useState('3 Months');
  const [mode, setMode] = useState('Online / Remote');
  const [signatoryName, setSignatoryName] = useState('Sangappa Angadi');
  const [signatoryTitle, setSignatoryTitle] = useState('Founder & Managing Partner, EDU YODHA LLP');

  const [previewHtml, setPreviewHtml] = useState('');
  const [previewSubject, setPreviewSubject] = useState('');
  const [previewFrom, setPreviewFrom] = useState('');
  const [showPreview, setShowPreview] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [logs, setLogs] = useState<OfferLetterLogItem[]>([]);
  const [viewingLog, setViewingLog] = useState<{
    studentName: string;
    offerRef: string;
    html: string;
    subject: string;
  } | null>(null);

  const [testEmail, setTestEmail] = useState('eduyodha1@gmail.com');
  const [sendingTest, setSendingTest] = useState(false);
  const [sendingAll, setSendingAll] = useState(false);
  const [approved, setApproved] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const parsed = parseRecipients(rawRecipients);
  const blockedSambhram = parsed.filter(isSambhramClient);
  const eligibleRecipients = parsed.filter((r) => !isSambhramClient(r));

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/offer-letters');
      const d = (await res.json()) as { success?: boolean; logs?: OfferLetterLogItem[] };
      if (d.success && Array.isArray(d.logs)) {
        setLogs(d.logs);
      }
    } catch {
      // non-fatal
    }
  }, []);

  const refreshPreview = useCallback(async () => {
    setLoadingPreview(true);
    try {
      const res = await fetch('/api/admin/offer-letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'preview',
          recipients: parsed.slice(0, 1),
          defaults: { domain, offerDate, startDate, duration, mode, signatoryName, signatoryTitle },
        }),
      });
      const d = (await res.json()) as {
        success?: boolean;
        from?: string;
        subject?: string;
        html?: string;
      };
      if (d.success && d.html) {
        setPreviewHtml(d.html);
        setPreviewSubject(d.subject || '');
        setPreviewFrom(d.from || '');
      }
    } catch {
      // non-fatal
    } finally {
      setLoadingPreview(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain, offerDate, startDate, duration, mode, signatoryName, signatoryTitle]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/offer-letters')
      .then((res) => res.json())
      .then((d: { success?: boolean; logs?: OfferLetterLogItem[] }) => {
        if (!cancelled && d.success && Array.isArray(d.logs)) {
          setLogs(d.logs);
        }
      })
      .catch(() => {});

    fetch('/api/admin/offer-letters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'preview',
        defaults: { domain, offerDate, startDate, duration, mode, signatoryName, signatoryTitle },
      }),
    })
      .then((res) => res.json())
      .then((d: { success?: boolean; from?: string; subject?: string; html?: string }) => {
        if (!cancelled && d.success && d.html) {
          setPreviewHtml(d.html);
          setPreviewSubject(d.subject || '');
          setPreviewFrom(d.from || '');
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [domain, offerDate, startDate, duration, mode, signatoryName, signatoryTitle]);

  async function handleViewSentLetter(item: OfferLetterLogItem) {
    try {
      const res = await fetch('/api/admin/offer-letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'preview',
          offerRef: item.offerRef,
          recipients: [
            {
              studentName: item.studentName,
              email: item.studentEmail,
              domain: item.domain,
              usn: item.usn,
            },
          ],
          defaults: {
            domain: item.domain,
            offerDate: item.offerDate,
            startDate: item.startDate,
            duration: item.duration,
            mode: item.mode,
            signatoryName: item.signatoryName,
            signatoryTitle: item.signatoryTitle,
          },
        }),
      });
      const d = (await res.json()) as { success?: boolean; html?: string; subject?: string };
      if (d.success && d.html) {
        setViewingLog({
          studentName: item.studentName,
          offerRef: item.offerRef,
          html: d.html,
          subject: d.subject || '',
        });
      }
    } catch {
      setBanner({ type: 'err', text: 'Failed to load offer letter preview.' });
    }
  }

  async function handleSendTest() {
    if (!testEmail.trim()) return;
    setSendingTest(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/offer-letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'test',
          testEmail: testEmail.trim(),
          recipients: parsed.slice(0, 1),
          defaults: { domain, offerDate, startDate, duration, mode, signatoryName, signatoryTitle },
        }),
      });
      const d = (await res.json()) as { success?: boolean; sentTo?: string; error?: string };
      setBanner(
        d.success
          ? { type: 'ok', text: `Test Offer Letter sent to ${d.sentTo}.` }
          : { type: 'err', text: d.error || 'Failed to send test offer letter.' }
      );
    } catch {
      setBanner({ type: 'err', text: 'Failed to send test offer letter.' });
    } finally {
      setSendingTest(false);
    }
  }

  async function handleSendAll() {
    if (!approved) {
      setBanner({ type: 'err', text: 'Please review the preview and tick the approval checkbox first.' });
      return;
    }
    if (eligibleRecipients.length === 0) {
      setBanner({
        type: 'err',
        text:
          blockedSambhram.length > 0
            ? 'All pasted students belong to Sambhram College and were excluded.'
            : 'Paste at least one accepted student (Name, Email).',
      });
      return;
    }
    const skipConfirmNote =
      blockedSambhram.length > 0
        ? ` (${blockedSambhram.length} Sambhram College student(s) will be skipped.)`
        : '';
    if (!confirm(`Send official Internship Offer Letters to ${eligibleRecipients.length} non-Sambhram student(s)?${skipConfirmNote}`)) {
      return;
    }

    setSendingAll(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/offer-letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'send-all',
          recipients: parsed,
          defaults: { domain, offerDate, startDate, duration, mode, signatoryName, signatoryTitle },
        }),
      });
      const d = (await res.json()) as {
        success?: boolean;
        sent?: number;
        failed?: number;
        skippedSambhram?: string[];
        error?: string;
      };
      const skipNote =
        d.skippedSambhram && d.skippedSambhram.length > 0
          ? ` Skipped ${d.skippedSambhram.length} Sambhram College student(s).`
          : '';
      setBanner(
        d.success
          ? { type: 'ok', text: `Offer Letters sent: ${d.sent ?? 0} succeeded, ${d.failed ?? 0} failed.${skipNote}` }
          : { type: 'err', text: d.error || 'Failed to send offer letters.' }
      );
      if (d.success) {
        setRawRecipients('');
        await fetchLogs();
      }
    } catch {
      setBanner({ type: 'err', text: 'Network error while sending offer letters.' });
    } finally {
      setSendingAll(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-[#1e40af]" />
          <div>
            <h3 className="text-sm font-bold text-[#0f172a]">Official Internship Offer Letters</h3>
            <p className="text-xs text-slate-600">
              Generate, send, and view branded EDU YODHA LLP offer letters with sequential Ref Nos.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            void refreshPreview();
            void fetchLogs();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingPreview ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {banner && (
        <div
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium border ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {banner.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {banner.text}
        </div>
      )}

      {/* Sent Offer Letters History */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-sm font-bold text-[#0f172a]">
            Sent Offer Letters History ({logs.length})
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="text-left px-4 py-3">Ref No.</th>
                <th className="text-left px-4 py-3">Student</th>
                <th className="text-left px-4 py-3">USN</th>
                <th className="text-left px-4 py-3">Domain</th>
                <th className="text-left px-4 py-3">Duration</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Sent Date</th>
                <th className="text-left px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-400">
                    No offer letters logged yet.
                  </td>
                </tr>
              ) : (
                logs.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-[#1e40af] whitespace-nowrap">
                      {item.offerRef}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0f172a]">{item.studentName}</p>
                      <p className="text-slate-400">{item.studentEmail}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">{item.usn || '—'}</td>
                    <td className="px-4 py-3 text-slate-700">{item.domain}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{item.duration}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold capitalize ${
                          item.status === 'sent'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {new Date(item.sentAt).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void handleViewSentLetter(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1e40af] font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Form & Compose */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
          <h4 className="text-sm font-bold text-[#0f172a]">1. Offer Letter Details</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { label: 'Default Domain / Role', val: domain, set: setDomain },
              { label: 'Offer Date', val: offerDate, set: setOfferDate },
              { label: 'Start Date', val: startDate, set: setStartDate },
              { label: 'Duration', val: duration, set: setDuration },
              { label: 'Mode', val: mode, set: setMode },
              { label: 'Signatory Name', val: signatoryName, set: setSignatoryName },
            ].map((f) => (
              <div key={f.label}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">{f.label}</label>
                <input
                  type="text"
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
            ))}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Signatory Title</label>
            <input
              type="text"
              value={signatoryTitle}
              onChange={(e) => setSignatoryTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-sm font-bold text-[#0f172a]">
              2. Send New Offer Letters ({eligibleRecipients.length} ready)
            </h4>
            {blockedSambhram.length > 0 && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                Skipping {blockedSambhram.length} Sambhram
              </span>
            )}
          </div>
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
            Safeguard active: <strong>Sambhram College</strong> students (matching &ldquo;sambhram&rdquo; or USN prefix <span className="font-mono">1ST</span>) are automatically skipped.
          </p>
          <textarea
            rows={5}
            value={rawRecipients}
            onChange={(e) => setRawRecipients(e.target.value)}
            placeholder={'Paste one per line:\nName, email@gmail.com, Domain (optional), USN (optional), College (optional)\n\nExample:\nLikitha S, likithalucky2704@gmail.com, Full Stack Web Development, 1SJ24CS409'}
            className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-800 font-mono"
          />

          <div className="flex gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Test email address"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            />
            <button
              type="button"
              disabled={sendingTest}
              onClick={() => void handleSendTest()}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
            >
              {sendingTest ? 'Sending…' : 'Send Test'}
            </button>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={approved}
              onChange={(e) => setApproved(e.target.checked)}
              className="rounded border-slate-300"
            />
            I reviewed the offer letter preview and approve sending individually.
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              <Eye className="w-3.5 h-3.5" /> {showPreview ? 'Hide Template Preview' : 'Show Template Preview'}
            </button>
            <button
              type="button"
              disabled={sendingAll || !approved || eligibleRecipients.length === 0}
              onClick={() => void handleSendAll()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingAll ? 'Sending Offer Letters…' : `Send Offer Letters (${eligibleRecipients.length})`}
            </button>
          </div>
        </div>
      </div>

      {/* Live Template Preview */}
      {showPreview && previewHtml && (
        <div className="border border-blue-200 rounded-xl overflow-hidden bg-white">
          <div className="bg-blue-50 px-5 py-3 border-b border-blue-200 text-xs text-slate-700 space-y-1">
            <div><strong>From:</strong> {previewFrom}</div>
            <div><strong>Subject:</strong> {previewSubject}</div>
          </div>
          <div className="p-4 bg-slate-100">
            <iframe
              title="Offer Letter Preview"
              srcDoc={previewHtml}
              className="w-full h-[680px] bg-white rounded-lg border border-slate-200"
            />
          </div>
        </div>
      )}

      {/* Modal for viewing an exact sent student Offer Letter */}
      {viewingLog && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
          onClick={() => setViewingLog(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#0f172a] text-white">
              <div>
                <p className="text-sm font-bold">{viewingLog.studentName} — {viewingLog.offerRef}</p>
                <p className="text-[11px] text-slate-300">{viewingLog.subject}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingLog(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200"
                aria-label="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex-1 overflow-auto">
              <iframe
                title={`Offer Letter ${viewingLog.offerRef}`}
                srcDoc={viewingLog.html}
                className="w-full h-[760px] bg-white rounded-lg border border-slate-200"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
