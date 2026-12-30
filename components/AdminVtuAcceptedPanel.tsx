'use client';

import { useState, useEffect } from 'react';
import {
  FileText, Download, Eye, Mail, Search, RefreshCw,
  CheckCircle2, X, ShieldCheck, FileSpreadsheet
} from 'lucide-react';

interface VtuOfferRecord {
  index: number;
  offer_ref: string;
  application_id: string;
  full_name: string;
  domain: string;
  email: string;
  college: string;
  department_branch: string;
  location: string;
  application_status: string;
  applied_on: string;
  accepted_on: string;
  pdf_name: string;
  pdf_size_kb: number;
}

interface AdminVtuAcceptedPanelProps {
  onlySambhram?: boolean;
}

export function isSambhramOffer(s: VtuOfferRecord): boolean {
  const blob = `${s.college || ''} ${s.full_name || ''} ${s.email || ''}`.toLowerCase();
  if (blob.includes('sambhram') || blob.includes('sambharam')) return true;
  if (/(^|[.\-_])1st\d{2}[a-z]{2}\d{3}/.test((s.email || '').toLowerCase())) return true;
  return false;
}

export default function AdminVtuAcceptedPanel({ onlySambhram = false }: AdminVtuAcceptedPanelProps) {
  const [offers, setOffers] = useState<VtuOfferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('ALL');
  const [previewOffer, setPreviewOffer] = useState<VtuOfferRecord | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/vtu-offers', { cache: 'no-store' })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          setError('Session expired. Please sign in again.');
          return;
        }
        const data = (await res.json()) as { success?: boolean; offers?: VtuOfferRecord[]; error?: string };
        if (cancelled) return;
        if (data.success && Array.isArray(data.offers)) {
          setOffers(data.offers);
        } else {
          setError(data.error || 'Failed to load VTU offer letters.');
        }
      })
      .catch(() => {
        if (!cancelled) setError('Network error while loading offer letters.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const refToSlug = (ref: string) => ref.replace(/\//g, '-');

  const downloadUrl = (ref: string, preview = false) =>
    `/api/admin/vtu-offers/${encodeURIComponent(refToSlug(ref))}/download${preview ? '?preview=1' : ''}`;

  const mailtoUrl = (s: VtuOfferRecord) => {
    const subject = encodeURIComponent(`EDU YODHA LLP — Internship Offer Letter (${s.offer_ref})`);
    const body = encodeURIComponent(
      `Dear ${s.full_name},\n\n` +
      `Congratulations! Please find your official Internship Offer Letter from EDU YODHA LLP for the VTU Internship Programme 2027.\n\n` +
      `Reference No.: ${s.offer_ref}\n` +
      `Domain: ${s.domain}\n` +
      `Internship Mode: HYBRID (ONLINE + OFFLINE)\n` +
      `Duration: 4 Months (January 2027 – April 2027)\n` +
      `Type: Paid Internship\n\n` +
      `Please confirm your acceptance by replying to eduyodha1@gmail.com.\n\n` +
      `Regards,\nSangappa A Angadi\nCEO & Founder\nEDU YODHA LLP\neduyodha1@gmail.com | www.eduyodha.com`
    );
    return `mailto:${encodeURIComponent(s.email)}?subject=${subject}&body=${body}`;
  };

  const scopedOffers = onlySambhram ? offers.filter(isSambhramOffer) : offers;
  const sambhramCount = offers.filter(isSambhramOffer).length;

  const exportCsv = () => {
    const headers = [
      'RefNo', 'FullName', 'Email', 'Domain', 'College', 'Location',
      'Mode', 'Duration', 'StartMonth', 'EndMonth', 'Type', 'AcceptedOn', 'PDFFile', 'SambhramHold'
    ];
    const rows = scopedOffers.map((s) =>
      [
        s.offer_ref, s.full_name, s.email, s.domain, s.college, s.location,
        'HYBRID (ONLINE + OFFLINE)', '4 Months', 'January 2027', 'April 2027',
        'Paid Internship', s.accepted_on, s.pdf_name, isSambhramOffer(s) ? 'YES' : 'NO'
      ]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = onlySambhram
      ? `edu-yodha-vtu-sambhram-${scopedOffers.length}-offers.csv`
      : `edu-yodha-vtu-${scopedOffers.length}-accepted-offers.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const cloudCount = scopedOffers.filter((o) => o.domain.toLowerCase().includes('cloud')).length;
  const fsdCount = scopedOffers.filter((o) => o.domain.toLowerCase().includes('full stack')).length;

  const filtered = scopedOffers.filter((s) => {
    const matchesDomain =
      domainFilter === 'ALL' || s.domain.toLowerCase().includes(domainFilter.toLowerCase());
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      `${s.offer_ref} ${s.full_name} ${s.email} ${s.college} ${s.location} ${s.domain}`
        .toLowerCase()
        .includes(q);
    return matchesDomain && matchesSearch;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-500 text-sm">
        <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Loading VTU accepted offer letters…
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className={`rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 border border-l-4 ${onlySambhram ? 'bg-amber-50 border-amber-200 border-l-amber-600' : 'bg-blue-50 border-blue-200 border-l-[#1e40af]'}`}>
        <div className="flex items-start gap-3">
          <ShieldCheck className={`w-5 h-5 mt-0.5 shrink-0 ${onlySambhram ? 'text-amber-700' : 'text-[#1e40af]'}`} />
          <div className="text-xs sm:text-sm text-slate-700">
            <p className="font-bold text-[#0f172a]">
              {onlySambhram
                ? 'Sambhram Institute of Technology — Separate Section (Email Hold)'
                : 'Private Admin-Only Offer Letters — VTU Internship Programme 2027'}
            </p>
            <p className="mt-0.5">
              {onlySambhram ? (
                <>
                  Showing all <strong>{scopedOffers.length}</strong> Sambhram College students only. Their private PDFs are ready in Admin Dashboard and <strong>no automated offer-letter emails were sent</strong> to these students.
                </>
              ) : (
                <>
                  All {scopedOffers.length} PDFs are stored privately (not public URLs) and served exclusively behind your authenticated admin session ({sambhramCount} Sambhram on hold).{' '}
                  <span className="font-semibold text-[#1e40af]">Internship Mode: HYBRID (ONLINE + OFFLINE)</span> • 4 Months (January 2027 – April 2027) • Paid Internship.
                </>
              )}
            </p>
          </div>
        </div>
        <button
          onClick={exportCsv}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white text-xs font-semibold transition-colors ${onlySambhram ? 'border-amber-300 text-amber-800 hover:bg-amber-100/50' : 'border-blue-200 text-[#1e40af] hover:bg-blue-100/50'}`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      {/* Mini KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500 uppercase">{onlySambhram ? 'Sambhram Students' : 'Offer Accepted'}</p>
          <p className="text-2xl font-bold text-[#0f172a] mt-1">{scopedOffers.length}</p>
        </div>
        <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-4">
          <p className="text-xs font-semibold text-blue-700 uppercase">Cloud Computing</p>
          <p className="text-2xl font-bold text-[#1e40af] mt-1">{cloudCount}</p>
        </div>
        <div className="bg-violet-50/60 border border-violet-100 rounded-xl p-4">
          <p className="text-xs font-semibold text-violet-700 uppercase">Full Stack Web Dev</p>
          <p className="text-2xl font-bold text-violet-800 mt-1">{fsdCount}</p>
        </div>
        <div className="bg-green-50/60 border border-green-100 rounded-xl p-4">
          <p className="text-xs font-semibold text-green-700 uppercase">Private PDFs Ready</p>
          <p className="text-2xl font-bold text-green-700 mt-1">{scopedOffers.length} / {scopedOffers.length}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, college, ref…"
            className="w-full border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30"
          />
        </div>
        <select
          value={domainFilter}
          onChange={(e) => setDomainFilter(e.target.value)}
          className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e40af]/30"
        >
          <option value="ALL">All Domains ({scopedOffers.length})</option>
          <option value="Cloud Computing">Cloud Computing ({cloudCount})</option>
          <option value="Full Stack">Full Stack Web Development ({fsdCount})</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {['Ref No.', 'Student Name', 'Exact Domain (VTU Portal)', 'College & Location', 'Mode', 'Status', 'Actions'].map((h) => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filtered.map((s) => {
              const isCloud = s.domain.toLowerCase().includes('cloud');
              return (
                <tr key={s.offer_ref} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-[#1e40af] whitespace-nowrap">
                    {s.offer_ref}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800 whitespace-nowrap">{s.full_name}</p>
                    <p className="text-xs text-slate-500">{s.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${isCloud ? 'bg-blue-100 text-blue-800' : 'bg-violet-100 text-violet-800'}`}>
                      {s.domain}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 max-w-[210px]">
                    <p className="truncate font-medium text-slate-700" title={s.college}>{s.college}</p>
                    <p className="text-slate-400">{s.location}</p>
                  </td>
                  <td className="px-4 py-3 text-[11px] font-bold text-[#1e40af] whitespace-nowrap">
                    HYBRID<br />(ONLINE + OFFLINE)
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex flex-col gap-1 items-start">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-green-100 text-green-700">
                        <CheckCircle2 className="w-3 h-3" /> Accepted
                      </span>
                      {isSambhramOffer(s) && (
                        <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          Sambhram · Not Emailed
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                      <button
                        onClick={() => setPreviewOffer(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1e40af] text-white text-xs font-semibold hover:bg-blue-800 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </button>
                      <a
                        href={downloadUrl(s.offer_ref)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" /> PDF
                      </a>
                      <a
                        href={mailtoUrl(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" /> Email
                      </a>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Inline Authenticated PDF Preview Modal */}
      {previewOffer && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-[#1e40af]" />
                <div>
                  <p className="font-bold text-sm text-[#0f172a]">
                    {previewOffer.full_name} — {previewOffer.offer_ref}
                  </p>
                  <p className="text-xs text-slate-500">{previewOffer.domain}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={downloadUrl(previewOffer.offer_ref)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700"
                >
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </a>
                <button
                  onClick={() => setPreviewOffer(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 transition-colors"
                  aria-label="Close preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <iframe
              src={downloadUrl(previewOffer.offer_ref, true)}
              title={`Offer Letter ${previewOffer.offer_ref}`}
              className="flex-1 w-full bg-slate-200"
            />
          </div>
        </div>
      )}
    </div>
  );
}
