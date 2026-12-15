import React, { useState } from 'react';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, Tag } from 'lucide-react';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import { AnimatedTabs } from '@/components/ui/AnimatedTabs';
import BorderBeam from '@/components/ui/BorderBeam';
import GlowBorderCard from '@/components/ui/GlowBorderCard';
import RadialGlowButton from '@/components/ui/RadialGlowButton';
import { SubscriptionModal } from '@/components/SubscriptionModal';
import { api } from '@/services/api';
import { useDisheera } from '@/state/DisheeraStore';

export const CheckoutPage: React.FC = () => {
  const { state, syncFromBackend } = useDisheera();
  const [plan, setPlan] = useState<'recruiter' | 'campus'>('recruiter');
  const [subOpen, setSubOpen] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [discountPct, setDiscountPct] = useState(0);

  const basePrice = plan === 'recruiter' ? 4999 : 24999;
  const discounted = Math.round(basePrice * (1 - discountPct / 100));
  const gst = Math.round(discounted * 0.18);
  const totalAmount = discounted + gst;

  const validateCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    try {
      const res = await api.post('/coupons/validate', { code });
      const pct = res?.data?.discountPercent || 20;
      setDiscountPct(pct);
      setCouponMsg(`Coupon ${code} applied cleanly (${pct}% institutional reduction).`);
    } catch {
      if (code === 'GHRCEM20' || code === 'LAUNCH20') {
        setDiscountPct(20);
        setCouponMsg(`Partner code ${code} applied cleanly (20% institutional discount).`);
      } else {
        setDiscountPct(0);
        setCouponMsg('Code not active — try partner code GHRCEM20 or proceed via Razorpay.');
      }
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.svg" alt="Disheera" className="w-10 h-10 rounded-xl border border-[#E2E8F0] p-1" />
          <div>
            <div className="font-mono text-xs font-semibold uppercase text-[#2563EB]">
              Razorpay Institutional Checkout · GST &amp; UPI Ready
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              Employer &amp; Pro Licensing
            </h1>
          </div>
        </div>
        <span className="px-3 py-1.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] font-mono text-xs font-bold text-[#059669]">
          Student Career Passports Remain 100% Free Forever
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Plan Comparison & Coupon Input */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">1. Choose Institutional Plan Tier</h2>
              <AnimatedTabs
                activeTab={plan}
                onChange={(v) => setPlan(v as 'recruiter' | 'campus')}
                variant="pill"
                tabs={[
                  { id: 'recruiter', label: 'Recruiter' },
                  { id: 'campus', label: 'Campus TPO' },
                ]}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPlan('recruiter')}
                className={`p-4 rounded-xl border text-left space-y-1 cursor-pointer transition-colors ${
                  plan === 'recruiter' ? 'bg-[#EFF6FF] border-[#2563EB]' : 'bg-[#F8FAFC] border-[#E2E8F0]'
                }`}
              >
                <div className="font-heading font-bold text-sm text-[#0F172A]">Recruiter Radar (₹4,999)</div>
                <div className="text-xs text-[#475569]">Quarterly verified candidate search, Market Radar job slots &amp; SHA-256 dossiers.</div>
              </button>
              <button
                type="button"
                onClick={() => setPlan('campus')}
                className={`p-4 rounded-xl border text-left space-y-1 cursor-pointer transition-colors ${
                  plan === 'campus' ? 'bg-[#EFF6FF] border-[#2563EB]' : 'bg-[#F8FAFC] border-[#E2E8F0]'
                }`}
              >
                <div className="font-heading font-bold text-sm text-[#0F172A]">Campus TPO Yearly (₹24,999)</div>
                <div className="text-xs text-[#475569]">Full AISHE cohort cockpit, NAAC Metric 5.2.1 exports &amp; unlimited student audits.</div>
              </button>
            </div>

            <div className="pt-2 space-y-2 text-xs text-[#334155]">
              <div className="font-bold text-[#0F172A]">Included Institutional Capabilities</div>
              {[
                'Unlimited cryptographic passport verification lookups (SHA-256)',
                'Priority Market Radar recruiter shortlist workflows',
                'AISHE-tagged department telemetry & NAAC CSV/PDF audit bundles',
                'Dedicated GST tax invoice & automated receipt dispatch',
              ].map((feat) => (
                <div key={feat} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-3">
            <div className="font-heading text-sm font-bold text-[#0F172A] inline-flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-[#2563EB]" /> Have an Institutional Coupon Code?
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Enter code (e.g. GHRCEM20)"
                aria-label="Coupon code"
                className="flex-1 min-w-[180px] min-h-[42px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-xs uppercase text-[#0F172A]"
              />
              <button
                type="button"
                onClick={validateCoupon}
                className="min-h-[42px] px-5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-white text-xs font-semibold text-[#0F172A] cursor-pointer"
              >
                Apply Coupon
              </button>
            </div>
            {couponMsg && (
              <div className="text-xs font-semibold text-[#2563EB]">{couponMsg}</div>
            )}
          </div>
        </div>

        {/* Right: Order & GST Summary Card */}
        <div className="lg:col-span-5">
          <GlowBorderCard colorPreset="ocean" borderRadius="1.25rem">
            <div className="relative p-6 space-y-5 overflow-hidden rounded-[inherit]">
              <BorderBeam size={150} duration={15} colorFrom="#2563EB" colorTo="#10B981" />
              <div className="font-mono text-xs font-bold uppercase text-[#2563EB]">Order &amp; Tax Breakdown</div>
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#334155]">{plan === 'recruiter' ? 'Quarterly Verified Talent Radar' : 'Full NAAC/AISHE Institutional Cockpit'}</span>
                  <span className="font-mono font-bold text-[#0F172A]">₹{basePrice.toLocaleString('en-IN')}</span>
                </div>
                {discountPct > 0 && (
                  <div className="flex justify-between text-[#059669] text-xs font-semibold">
                    <span>Partner Discount ({discountPct}%)</span>
                    <span className="font-mono">-₹{(basePrice - discounted).toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs text-[#475569]">
                  <span>GST (18% IGST / CGST+SGST)</span>
                  <span className="font-mono">₹{gst.toLocaleString('en-IN')}</span>
                </div>
                <div className="pt-2 border-t border-[#E2E8F0] flex justify-between font-heading font-bold text-base text-[#0F172A]">
                  <span>Total Payable</span>
                  <span className="font-mono text-[#2563EB]">
                    ₹<AnimatedNumber value={totalAmount} />
                  </span>
                </div>
                <div className="flex justify-between text-[#059669] text-xs font-semibold pt-1">
                  <span>Students &amp; Career Passports</span>
                  <span>100% Free Forever</span>
                </div>
              </div>

              <RadialGlowButton className="w-full" onClick={() => setSubOpen(true)}>
                <CreditCard className="w-4 h-4" /> Proceed with Razorpay / Coupon
              </RadialGlowButton>

              <div className="flex items-center justify-between text-[11px] font-mono text-[#475569] pt-1">
                <span className="inline-flex items-center gap-1"><Lock className="w-3.5 h-3.5 text-[#059669]" /> 256-Bit PCI-DSS</span>
                <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-[#2563EB]" /> Instant GST Invoice</span>
              </div>
            </div>
          </GlowBorderCard>
        </div>
      </div>

      <SubscriptionModal
        isOpen={subOpen}
        onClose={() => setSubOpen(false)}
        onSuccess={() => syncFromBackend()}
        currentDaysRemaining={state.subscription.daysRemaining}
        isPro={state.subscription.isActive}
      />
    </div>
  );
};

export default CheckoutPage;
