import { Calendar, CheckCircle2, Video } from 'lucide-react';
import { useState } from 'react';
import type { SubscriptionTier, Webinar } from '../types/ion.ts';

interface WebinarsAndPlansViewProps {
  webinars: Webinar[];
  currentPlan: SubscriptionTier;
  isAuthenticated: boolean;
  onUpgradePlan: (plan: SubscriptionTier) => Promise<{ ok: boolean; message: string }>;
  onSignIn: () => void;
}

const PLANS: {
  id: SubscriptionTier;
  audience: string;
  name: string;
  priceLabel: string;
  specs: string[];
}[] = [
  {
    id: 'free',
    audience: 'Cocok untuk pemula yang baru mencoba',
    name: 'Gratis Selamanya',
    priceLabel: 'Rp 0 / selamanya',
    specs: [
      'Akses penuh kelas Logika JavaScript & Python Pemula',
      'Misi harian, catatan streak belajar & papan peringkat',
      'Kode Tautan Orang Tua untuk pantauan keluarga',
    ],
  },
  {
    id: 'premium_b2c',
    audience: 'Untuk belajar mandiri lebih mendalam',
    name: 'Premium Individu',
    priceLabel: 'Rp 149.000 / tahun',
    specs: [
      'Akses kelas lanjutan Full-Stack Web Modern',
      'Latihan kuis tanpa batas dengan pembahasan lengkap',
      'Prioritas kursi workshop langsung bersama mentor',
    ],
  },
  {
    id: 'enterprise_b2b',
    audience: 'Untuk sekolah, kampus & mitra pelatihan',
    name: 'Sekolah & Mitra B2B',
    priceLabel: 'Rp 4.500.000 / tahun',
    specs: [
      'Hingga 500 akun siswa terdaftar dalam satu sekolah',
      'Alat buat kelas khusus guru & pantauan orang tua',
      'Pengelolaan NPSN sekolah & pendampingan kurikulum',
    ],
  },
];

export function WebinarsAndPlansView({
  webinars,
  currentPlan,
  isAuthenticated,
  onUpgradePlan,
  onSignIn,
}: WebinarsAndPlansViewProps) {
  const [reservedIds, setReservedIds] = useState<Set<string>>(new Set());
  const [upgradingPlan, setUpgradingPlan] = useState<SubscriptionTier | null>(null);
  const [planMessage, setPlanMessage] = useState<{ ok: boolean; message: string } | null>(null);

  const toggleReserve = (id: string) => {
    setReservedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handlePlanSelect = async (plan: SubscriptionTier) => {
    if (!isAuthenticated) {
      onSignIn();
      return;
    }
    setUpgradingPlan(plan);
    setPlanMessage(null);
    const res = await onUpgradePlan(plan);
    setPlanMessage(res);
    setUpgradingPlan(null);
  };

  return (
    <div className="space-y-12">
      {/* Live Webinars */}
      <section aria-labelledby="webinars-heading" className="space-y-6">
        <div className="bg-slate-950 text-white border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-md bg-[radial-gradient(ellipse_at_top_right,_rgba(14,165,233,0.16),_transparent_55%)]">
          <p className="text-xs font-semibold text-sky-400">Sesi Tanya Jawab &amp; Demo Langsung</p>
          <h1 id="webinars-heading" className="font-display text-2xl font-bold text-white mt-0.5">
            Jadwal Webinar &amp; Pendampingan
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Ikuti sesi belajar langsung dengan mentor agar Anda tidak bingung saat memulai.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {webinars.map((webinar) => {
            const isReserved = reservedIds.has(webinar.id);
            const dateText = new Date(webinar.scheduledAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });

            return (
              <article
                key={webinar.id}
                className="bg-slate-900/95 border border-slate-800 shadow-lg rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{webinar.isDemoProduct ? 'Demo Sekolah' : 'Workshop Pemula'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5" />
                      {dateText}
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-bold text-white leading-snug">
                    {webinar.title}
                  </h2>

                  <p className="text-sm text-slate-300">Pembicara: {webinar.speaker}</p>
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleReserve(webinar.id)}
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors ${
                      isReserved
                        ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700/70'
                        : 'bg-sky-600 text-white hover:bg-sky-500'
                    }`}
                  >
                    {isReserved ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Kursi Sudah Dipesan</span>
                      </>
                    ) : (
                      <>
                        <Video className="w-4 h-4" />
                        <span>Daftar Gratis</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* B2C / B2B Subscription Plans */}
      <section aria-labelledby="plans-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-sky-400">Pilihan Paket Belajar</p>
            <h2 id="plans-heading" className="font-display text-2xl font-bold text-white mt-0.5">
              Paket Individu &amp; Sekolah
            </h2>
          </div>
          {planMessage && (
            <p className={`text-xs font-medium ${planMessage.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
              {planMessage.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PLANS.map((plan) => {
            const isActive = currentPlan === plan.id;
            return (
              <div
                key={plan.id}
                className={`bg-slate-900/95 border rounded-xl p-6 flex flex-col justify-between gap-6 shadow-lg ${
                  isActive ? 'border-sky-500 ring-1 ring-sky-500/70' : 'border-slate-800'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-medium text-slate-400">{plan.audience}</p>
                    <h3 className="font-display text-xl font-bold text-white mt-1">
                      {plan.name}
                    </h3>
                    <p className="font-mono text-lg font-semibold text-sky-400 mt-2 tabular-nums">
                      {plan.priceLabel}
                    </p>
                  </div>

                  <ul className="space-y-2.5 pt-3 border-t border-slate-800 text-sm text-slate-300">
                    {plan.specs.map((spec) => (
                      <li key={spec} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isActive || upgradingPlan === plan.id}
                  onClick={() => handlePlanSelect(plan.id)}
                  className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors ${
                    isActive
                      ? 'bg-sky-950/70 text-sky-300 border border-sky-800 cursor-default'
                      : 'bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-60'
                  }`}
                >
                  {isActive
                    ? 'Paket Aktif Saat Ini'
                    : upgradingPlan === plan.id
                      ? 'Memproses...'
                      : isAuthenticated
                        ? `Pilih ${plan.name}`
                        : `Masuk untuk Pilih ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
