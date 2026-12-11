'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Clock, Loader2, MessageCircle, AlertCircle, XCircle } from 'lucide-react';

function ResponseContent() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const actionParam = params.get('action') ?? 'more-time';
  const action = actionParam === 'decline' ? 'decline' : 'more-time';

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [status, setStatus] = useState('');
  const [whatsappUrl, setWhatsappUrl] = useState('https://chat.whatsapp.com/JXJiVdT0pYmDVgfF4wXS4j');
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Invalid or missing response token.');
      setLoading(false);
      return;
    }
    fetch(`/api/internship-response?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d: { success: boolean; error?: string; maskedEmail?: string; status?: string; whatsappUrl?: string }) => {
        if (!d.success) {
          setError(d.error || 'This link is invalid or expired.');
        } else {
          setMaskedEmail(d.maskedEmail || '');
          setStatus(d.status || '');
          if (d.whatsappUrl) setWhatsappUrl(d.whatsappUrl);
        }
      })
      .catch(() => setError('Could not load your response link.'))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleConfirm() {
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/internship-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, action }),
      });
      const data = (await res.json()) as { success: boolean; status?: string; whatsappUrl?: string; error?: string };
      if (!data.success) {
        setError(data.error || 'Failed to save your response.');
      } else {
        setStatus(data.status || '');
        if (data.whatsappUrl) setWhatsappUrl(data.whatsappUrl);
        setConfirmed(true);
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="text-center py-12">
        <Loader2 className="w-10 h-10 text-[#1e40af] animate-spin mx-auto mb-3" />
        <p className="text-slate-600 text-sm">Loading your internship offer response…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center">
        <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-7 h-7 text-red-600" />
        </div>
        <h1 className="text-xl font-bold text-[#0f172a] mb-2">Link Unavailable</h1>
        <p className="text-slate-600 text-sm mb-6">{error}</p>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold px-5 py-2.5 rounded-xl text-sm"
        >
          <MessageCircle className="w-4 h-4" /> Join Official WhatsApp Group
        </a>
      </div>
    );
  }

  if (confirmed) {
    return action === 'more-time' ? (
      <div className="text-center">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-8 h-8 text-green-600" />
        </div>
        <h1 className="text-2xl font-bold text-[#0f172a] mb-2">Response Recorded: Needs More Time</h1>
        <p className="text-slate-600 text-sm mb-6">
          Thank you! Our team has recorded your interest for <strong>{maskedEmail}</strong>. Please join our official WhatsApp group below so we can assist you with your VTU payment &amp; next steps.
        </p>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold px-6 py-3.5 rounded-xl text-base shadow-md"
        >
          <MessageCircle className="w-5 h-5" /> Join Official WhatsApp Group →
        </a>
      </div>
    ) : (
      <div className="text-center">
        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <XCircle className="w-8 h-8 text-slate-600" />
        </div>
        <h1 className="text-2xl font-bold text-[#0f172a] mb-2">Decline Response Recorded</h1>
        <p className="text-slate-600 text-sm mb-4">
          Thank you for letting EDU YODHA LLP know for <strong>{maskedEmail}</strong>. If you change your mind before the 48-hour deadline, you can still complete payment on the official VTU Internship Portal or reach out via WhatsApp.
        </p>
        <p className="text-xs text-slate-400">Note: This records your preference with EDU YODHA LLP and does not automatically modify VTU portal records.</p>
      </div>
    );
  }

  return (
    <div className="text-center">
      <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4">
        {action === 'more-time' ? (
          <Clock className="w-7 h-7 text-[#1e40af]" />
        ) : (
          <XCircle className="w-7 h-7 text-slate-600" />
        )}
      </div>
      <h1 className="text-2xl font-bold text-[#0f172a] mb-2">
        {action === 'more-time'
          ? 'Confirm: Need More Time / Questions'
          : 'Confirm: Voluntarily Decline Offer'}
      </h1>
      <p className="text-slate-600 text-sm mb-2">
        Account: <span className="font-mono font-semibold text-slate-800">{maskedEmail}</span>
      </p>
      {status && status !== 'No Response' && (
        <p className="text-xs text-slate-500 mb-4">Current status: <strong>{status}</strong></p>
      )}
      <p className="text-slate-600 text-sm mb-6">
        {action === 'more-time'
          ? 'Click below to mark your status as "Interested – Needs More Time" and get the official WhatsApp group link.'
          : 'Click below to let EDU YODHA LLP know you do not wish to proceed with this internship offer so the slot can help another student.'}
      </p>

      <button
        type="button"
        disabled={submitting}
        onClick={handleConfirm}
        className={`w-full py-3.5 px-6 rounded-xl font-bold text-white text-sm transition-colors disabled:opacity-60 ${
          action === 'more-time'
            ? 'bg-[#1e40af] hover:bg-[#1e3a8a]'
            : 'bg-slate-700 hover:bg-slate-800'
        }`}
      >
        {submitting
          ? 'Saving…'
          : action === 'more-time'
          ? 'Confirm & Open WhatsApp Group'
          : 'Confirm: Decline Offer'}
      </button>

      <p className="text-xs text-slate-400 mt-4">
        EDU YODHA LLP · Official VTU Internship Campaign Response
      </p>
    </div>
  );
}

export default function InternshipResponsePage() {
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <div className="text-center mb-5">
          <img
            src="/eduyodha-logo.jpg"
            alt="EDU YODHA LLP"
            className="w-14 h-14 mx-auto rounded-xl object-contain border border-slate-200 p-1 bg-white"
          />
        </div>
        <Suspense fallback={<p className="text-center text-slate-500 text-sm">Loading…</p>}>
          <ResponseContent />
        </Suspense>
        <div className="text-center mt-8 pt-6 border-t border-slate-100">
          <Link href="/" className="text-xs text-[#1e40af] hover:underline">
            ← Visit eduyodha.com
          </Link>
        </div>
      </div>
    </main>
  );
}
