import React, { useEffect, useRef, useState } from 'react';
import { Link } from '../../context/RouterContext';
import { useCookieConsent } from '../../context/CookieConsentContext';
import { LEGAL_DATES, LEGAL_VERSIONS } from '../../data/legal-config';
import { ShieldCheck, SlidersHorizontal, X } from 'lucide-react';

export const CookieConsentManager: React.FC = () => {
  const {
    consent,
    analyticsEnabled,
    isBannerVisible,
    isPreferencesOpen,
    openPreferences,
    closePreferences,
    acceptAll,
    rejectOptional,
    savePreferences,
  } = useCookieConsent();

  const [draftAnalytics, setDraftAnalytics] = useState(analyticsEnabled);
  const modalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isPreferencesOpen) {
      setDraftAnalytics(analyticsEnabled);
    }
  }, [isPreferencesOpen, analyticsEnabled]);

  useEffect(() => {
    if (!isPreferencesOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePreferences();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    modalRef.current?.focus();

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isPreferencesOpen, closePreferences]);

  return (
    <>
      {/* Non-intrusive Cookie Consent Banner */}
      {isBannerVisible && (
        <aside
          role="region"
          aria-label="Cookie and privacy preferences"
          data-testid="cookie-consent-banner"
          className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-5 pointer-events-none pb-safe"
        >
          <div className="pointer-events-auto max-w-4xl mx-auto bg-[#FAF8F5] border border-[#1F211D] shadow-2xl rounded-[2px] p-4 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
              <div className="space-y-1.5 max-w-xl">
                <div className="flex items-center gap-2 text-[#1F211D]">
                  <ShieldCheck className="w-4 h-4 text-[#F15B3B] shrink-0" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider">
                    Privacy &amp; Cookie Preferences
                  </h2>
                </div>
                <p className="text-xs sm:text-[13px] text-[#77766C] leading-relaxed">
                  SAWAH uses strictly necessary browser storage for sign-in, your cart, and custom
                  photo previews. With your permission, we also use optional Google Analytics 4 to
                  understand site performance. No marketing or advertising trackers are used.{' '}
                  <Link
                    href="/cookie-policy"
                    className="text-[#1F211D] underline underline-offset-2 hover:text-[#F15B3B] transition-colors"
                  >
                    Cookie Policy
                  </Link>{' '}
                  ·{' '}
                  <Link
                    href="/privacy-policy"
                    className="text-[#1F211D] underline underline-offset-2 hover:text-[#F15B3B] transition-colors"
                  >
                    Privacy Policy
                  </Link>
                </p>
              </div>

              {/* Equal-prominence Accept All & Reject Optional + Manage Preferences */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={rejectOptional}
                  data-testid="cookie-reject-optional"
                  className="min-h-[44px] px-4 py-2.5 border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#1F211D] hover:text-[#F4F0E8] transition-colors cursor-pointer"
                >
                  Reject Optional
                </button>
                <button
                  type="button"
                  onClick={acceptAll}
                  data-testid="cookie-accept-all"
                  className="min-h-[44px] px-4 py-2.5 border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#1F211D] hover:text-[#F4F0E8] transition-colors cursor-pointer"
                >
                  Accept All
                </button>
                <button
                  type="button"
                  onClick={openPreferences}
                  data-testid="cookie-manage-preferences"
                  className="min-h-[44px] px-3.5 py-2.5 border border-[#DED8CC] bg-white text-[#1F211D] text-xs font-medium rounded-[2px] hover:border-[#1F211D] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Manage Preferences</span>
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Cookie Preferences Modal */}
      {isPreferencesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-preferences-title"
          data-testid="cookie-preferences-modal"
          onClick={closePreferences}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1F211D]/60 backdrop-blur-xs"
        >
          <div
            ref={modalRef}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="cookie-dialog-panel relative w-full max-w-lg bg-[#FAF8F5] border border-[#DED8CC] shadow-2xl rounded-[2px] p-5 sm:p-7 max-h-[90dvh] overflow-y-auto focus:outline-none"
          >
            <button
              type="button"
              onClick={closePreferences}
              aria-label="Close cookie preferences"
              className="absolute top-3 right-3 w-11 h-11 flex items-center justify-center text-[#77766C] hover:text-[#1F211D] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="pr-8 mb-5">
              <p className="index-label text-[#F15B3B] mb-1">Privacy Controls</p>
              <h2
                id="cookie-preferences-title"
                className="font-serif text-2xl sm:text-3xl font-normal text-[#1F211D]"
              >
                Cookie Preferences
              </h2>
              <p className="text-xs text-[#77766C] mt-1.5 leading-relaxed">
                Choose whether to allow optional website analytics. You can change or withdraw your
                decision at any time from the footer. Read our{' '}
                <Link
                  href="/cookie-policy"
                  onClick={closePreferences}
                  className="text-[#1F211D] underline underline-offset-2"
                >
                  Cookie Policy
                </Link>
                .
              </p>
            </div>

            <div className="space-y-4">
              {/* Category 1: Strictly Necessary */}
              <div className="border border-[#DED8CC] bg-white p-4 rounded-[2px]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1F211D]">Strictly Necessary</h3>
                    <p className="text-xs text-[#77766C] mt-1 leading-relaxed">
                      Required for account sign-in, shopping cart persistence, light/dark display
                      preference, Custom Frame Studio photo previews, upload session security, and
                      saving this consent choice.
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] font-mono uppercase tracking-wider px-2 py-1 border border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] rounded-[2px]">
                    Always On
                  </span>
                </div>
              </div>

              {/* Category 2: Optional Analytics */}
              <div className="border border-[#DED8CC] bg-white p-4 rounded-[2px]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 id="analytics-toggle-label" className="text-sm font-semibold text-[#1F211D]">
                      Analytics (Google Analytics 4)
                    </h3>
                    <p className="text-xs text-[#77766C] mt-1 leading-relaxed">
                      Measures aggregated page views and site navigation to help us improve SAWAH.
                      Blocked completely unless enabled. We do not use advertising or marketing
                      pixels.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={draftAnalytics}
                    aria-labelledby="analytics-toggle-label"
                    data-testid="cookie-analytics-toggle"
                    onClick={() => setDraftAnalytics((prev) => !prev)}
                    className={`shrink-0 relative inline-flex h-6 w-11 items-center rounded-[2px] border transition-colors cursor-pointer ${
                      draftAnalytics
                        ? 'cookie-toggle-track-on bg-[#1F211D] border-[#1F211D]'
                        : 'cookie-toggle-track-off bg-[#EBE6DC] border-[#DED8CC]'
                    }`}
                  >
                    <span
                      className={`cookie-toggle-thumb inline-block h-4 w-4 transform rounded-[1px] bg-[#FAF8F5] shadow-xs transition-transform ${
                        draftAnalytics ? 'translate-x-5.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {consent && (
              <p className="mt-4 text-[11px] font-mono text-[#77766C]">
                Saved decision: {consent.categories.analytics ? 'Analytics On' : 'Optional Rejected'}{' '}
                · Policy {LEGAL_VERSIONS.cookie} ({LEGAL_DATES.lastUpdatedIso})
              </p>
            )}

            <div className="mt-6 pt-4 border-t border-[#DED8CC] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={rejectOptional}
                  data-testid="cookie-modal-reject"
                  className="min-h-[44px] px-4 py-2.5 border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#EBE6DC] transition-colors cursor-pointer"
                >
                  Reject Optional
                </button>
                <button
                  type="button"
                  onClick={acceptAll}
                  data-testid="cookie-modal-accept"
                  className="min-h-[44px] px-4 py-2.5 border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#EBE6DC] transition-colors cursor-pointer"
                >
                  Accept All
                </button>
              </div>
              <button
                type="button"
                onClick={() => savePreferences({ analytics: draftAnalytics })}
                data-testid="cookie-modal-save"
                className="min-h-[44px] px-5 py-2.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
