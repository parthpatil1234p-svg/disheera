import React, { useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, QrCode, Share2, X } from 'lucide-react';
import qrcode from 'qrcode-generator';

interface ShareSheetProps {
  url: string;
  title?: string;
  buttonLabel?: string;
}

export function ShareSheet({
  url,
  title = 'Share Verifiable Disheera Credential',
  buttonLabel = 'Share Credential & QR',
}: ShareSheetProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<'qr' | 'links'>('qr');
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const qrSvg = useMemo(() => {
    try {
      const qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      const cells = qr.getModuleCount();
      const margin = 4;
      const n = cells + margin * 2;
      let rects = '';
      for (let y = 0; y < cells; y++) {
        for (let x = 0; x < cells; x++) {
          if (qr.isDark(y, x)) {
            rects += `<rect x="${x + margin}" y="${y + margin}" width="1" height="1"/>`;
          }
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${n * 8}" height="${n * 8}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#FFFFFF" d="M0 0h${n}v${n}H0z"/><g fill="#0F172A">${rects}</g></svg>`;
    } catch {
      return '';
    }
  }, [url]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      /* fallback ignored in preview */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadQr = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml' });
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = 'disheera-passport-qr.svg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-[44px] px-4 py-2 rounded-[10px] border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
      >
        <Share2 className="w-4 h-4 text-[#2563EB]" />
        <span>{buttonLabel}</span>
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[1050] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
          >
            <div
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-[#0F172A]/25 backdrop-blur-[2px]"
            />
            <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_20px_45px_-12px_rgba(15,23,42,0.14)] overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0] bg-white">
                <div>
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#059669]">
                    Instant Verification QR
                  </div>
                  <h2 id={titleId} className="font-heading text-base font-bold text-[#0F172A] m-0">
                    {title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close share sheet"
                  className="w-10 h-10 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setTab('qr')}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      tab === 'qr' ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
                    }`}
                  >
                    <QrCode className="w-4 h-4" /> Scannable QR
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('links')}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      tab === 'links' ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
                    }`}
                  >
                    <Copy className="w-4 h-4" /> Share Link
                  </button>
                </div>

                {tab === 'qr' ? (
                  <div className="flex flex-col items-center gap-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    {qrSvg && (
                      <img
                        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`}
                        alt="Scannable Disheera Career Passport QR Code"
                        className="w-44 h-44 rounded-lg border border-[#E2E8F0] bg-white p-2"
                      />
                    )}
                    <div className="font-mono text-xs text-[#475569] text-center break-all">{url}</div>
                    <button
                      type="button"
                      onClick={handleDownloadQr}
                      className="min-h-[44px] w-full rounded-[10px] bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" /> Download Verification QR (.svg)
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-xs text-[#0F172A] break-all">
                      {url}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="min-h-[44px] w-full rounded-[10px] bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copied ? 'Verification Link Copied' : 'Copy Recruiter Verification URL'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export default ShareSheet;
