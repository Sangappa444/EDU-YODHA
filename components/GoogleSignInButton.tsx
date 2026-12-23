'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
              logo_alignment?: 'left' | 'center';
            }
          ) => void;
          disableAutoSelect?: () => void;
        };
      };
    };
  }
}

const DEFAULT_CLIENT_ID =
  '713345187824-eivr9lt95h49hgaod3557hmuhndrdq17.apps.googleusercontent.com';

interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void | Promise<void>;
  onError?: (message: string) => void;
  loading?: boolean;
  text?: 'signin_with' | 'continue_with';
}

export default function GoogleSignInButton({
  onCredential,
  onError,
  loading = false,
  text = 'continue_with',
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const callbackRef = useRef(onCredential);
  const errorRef = useRef(onError);
  const [ready, setReady] = useState(false);
  const [scriptError, setScriptError] = useState(false);

  useEffect(() => {
    callbackRef.current = onCredential;
    errorRef.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    const clientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || DEFAULT_CLIENT_ID).trim();
    let cancelled = false;

    const renderGoogleButton = () => {
      if (cancelled || !containerRef.current || !window.google?.accounts?.id) return false;
      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response.credential) {
              void callbackRef.current(response.credential);
            } else {
              errorRef.current?.('Google sign-in was cancelled or returned no credential.');
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        containerRef.current.innerHTML = '';
        const parentWidth = containerRef.current.parentElement?.clientWidth ?? 320;
        const btnWidth = Math.max(240, Math.min(340, parentWidth));

        window.google.accounts.id.renderButton(containerRef.current, {
          theme: 'outline',
          size: 'large',
          text,
          shape: 'rectangular',
          width: btnWidth,
          logo_alignment: 'left',
        });
        setReady(true);
        return true;
      } catch {
        setScriptError(true);
        return false;
      }
    };

    if (renderGoogleButton()) {
      return () => {
        cancelled = true;
      };
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );

    const handleLoad = () => {
      if (!renderGoogleButton() && !cancelled) {
        setScriptError(true);
      }
    };

    const handleErr = () => {
      if (!cancelled) {
        setScriptError(true);
        errorRef.current?.('Could not load Google Sign-In. Please check your connection.');
      }
    };

    if (existingScript) {
      existingScript.addEventListener('load', handleLoad);
      existingScript.addEventListener('error', handleErr);
      const poll = setInterval(() => {
        if (renderGoogleButton()) clearInterval(poll);
      }, 200);
      return () => {
        cancelled = true;
        clearInterval(poll);
        existingScript.removeEventListener('load', handleLoad);
        existingScript.removeEventListener('error', handleErr);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = handleLoad;
    script.onerror = handleErr;
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [text]);

  return (
    <div className="relative w-full flex flex-col items-center">
      {!ready && !scriptError && (
        <div className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#1e40af]" />
          Loading Google Sign-In…
        </div>
      )}

      {scriptError && (
        <p className="text-xs text-red-600 text-center py-2">
          Google Sign-In failed to load. Please refresh the page.
        </p>
      )}

      <div
        ref={containerRef}
        className={`w-full flex justify-center transition-opacity ${
          ready ? 'opacity-100 min-h-[44px]' : 'opacity-0 h-0 overflow-hidden'
        } ${loading ? 'pointer-events-none opacity-60' : ''}`}
      />

      {loading && (
        <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#1e40af]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Signing you in…
        </div>
      )}
    </div>
  );
}
