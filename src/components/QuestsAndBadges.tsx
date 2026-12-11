import { Award, CheckCircle2, Code2, Cpu, Flame, ShieldCheck, Trophy } from 'lucide-react';
import { calculateLevelProgress } from '../lib/gamification.ts';
import type { Badge, DailyQuest, EarnedBadge } from '../types/ion.ts';

interface QuestsAndBadgesProps {
  quests: DailyQuest[];
  badges: Badge[];
  earnedBadges: EarnedBadge[];
  xp: number;
  coins: number;
  currentStreak: number;
  longestStreak: number;
  streakFreezes: number;
  isAuthenticated: boolean;
  onGoToCourses: () => void;
}

function renderBadgeIcon(iconName: string, earned: boolean) {
  const colorClass = earned ? 'text-sky-400' : 'text-slate-500';
  switch (iconName) {
    case 'Flame':
      return <Flame className={`w-5 h-5 ${colorClass}`} />;
    case 'Trophy':
      return <Trophy className={`w-5 h-5 ${colorClass}`} />;
    case 'Cpu':
      return <Cpu className={`w-5 h-5 ${colorClass}`} />;
    default:
      return <Code2 className={`w-5 h-5 ${colorClass}`} />;
  }
}

export function QuestsAndBadges({
  quests,
  badges,
  earnedBadges,
  xp,
  coins,
  currentStreak,
  longestStreak,
  streakFreezes,
  isAuthenticated,
  onGoToCourses,
}: QuestsAndBadgesProps) {
  const levelInfo = calculateLevelProgress(xp);
  const earnedCodeSet = new Set(earnedBadges.map((b) => b.code));

  return (
    <div className="space-y-10">
      {/* Level & Streak Overview */}
      <section className="bg-slate-950 text-white border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-md bg-[radial-gradient(ellipse_at_top_right,_rgba(14,165,233,0.16),_transparent_55%)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-sky-400">Motivasi Belajar Harian</p>
            <h1 className="font-display text-2xl font-bold text-white mt-0.5">
              Misi Harian &amp; Lencana Pencapaian
            </h1>
          </div>
          <button
            type="button"
            onClick={onGoToCourses}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Mulai Belajar untuk Dapat XP
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-800">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Progres ke Level {levelInfo.level + 1}</span>
              <span className="font-mono tabular-nums text-sky-300">
                {levelInfo.xpIntoLevel} / 500 XP
              </span>
            </div>
            <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-transform origin-left"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <p className="text-xs text-slate-400 tabular-nums">
              Total {xp.toLocaleString()} XP · Naik level saat mencapai{' '}
              {levelInfo.nextLevelXp.toLocaleString()} XP
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-400">Kebiasaan Belajar</p>
            <p className="font-display text-xl font-bold text-white tabular-nums">
              {currentStreak} Hari Berturut-turut
            </p>
            <p className="text-xs text-slate-300 tabular-nums">
              Rekor terbaik: {longestStreak} hari · {streakFreezes} pelindung streak tersedia
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-400">Celengan Koin ION</p>
            <p className="font-display text-xl font-bold text-amber-300 tabular-nums">
              {coins.toLocaleString()} Koin
            </p>
            <p className="text-xs text-slate-300">
              {isAuthenticated
                ? 'Otomatis tersimpan setiap kali selesai materi dan kuis'
                : 'Masuk akun agar hadiah misi harian Anda tersimpan permanen'}
            </p>
          </div>
        </div>
      </section>

      {/* Daily Quests */}
      <section aria-labelledby="quests-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="quests-heading" className="font-display text-xl font-bold text-white">
            Target Ringan Hari Ini
          </h2>
          <span className="text-xs text-slate-400">Diperbarui otomatis setiap hari</span>
        </div>

        <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-900/95 shadow-lg overflow-hidden">
          {quests.map((quest) => {
            const progress = quest.progress ?? 0;
            const pct = Math.min(100, Math.round((progress / quest.targetCount) * 100));
            const completed = quest.isCompleted ?? progress >= quest.targetCount;

            return (
              <div
                key={quest.id}
                className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">{quest.title}</h3>
                    {completed && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Tercapai</span>
                      </span>
                    )}
                  </div>
                  <div className="max-w-md h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${completed ? 'bg-emerald-500' : 'bg-sky-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-400 tabular-nums">
                    Capaian: {progress} / {quest.targetCount} · Hadiah: +{quest.xpReward} XP · +
                    {quest.coinReward} Koin
                  </p>
                </div>

                {!completed && (
                  <button
                    type="button"
                    onClick={onGoToCourses}
                    className="px-4 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Kerjakan Sekarang
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges & Achievements */}
      <section aria-labelledby="badges-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="badges-heading" className="font-display text-xl font-bold text-white">
            Koleksi Lencana Pencapaian
          </h2>
          <span className="text-xs text-slate-300 tabular-nums">
            {earnedBadges.length} / {badges.length} terbuka
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {badges.map((badge) => {
            const isEarned = earnedCodeSet.has(badge.code);
            return (
              <div
                key={badge.id}
                className={`border rounded-xl p-5 space-y-3 ${
                  isEarned
                    ? 'bg-slate-900 border-sky-500/60 shadow-lg shadow-sky-950/30'
                    : 'bg-slate-900/75 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      isEarned ? 'bg-sky-950/90 border border-sky-800/70' : 'bg-slate-800'
                    }`}
                  >
                    {renderBadgeIcon(badge.iconName, isEarned)}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      isEarned ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {isEarned ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Diraih</span>
                      </>
                    ) : (
                      <>
                        <Award className="w-3.5 h-3.5" />
                        <span>Belum Terbuka</span>
                      </>
                    )}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-base font-bold text-white">{badge.name}</h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{badge.description}</p>
                </div>

                <p className="text-xs text-slate-400 tabular-nums pt-2 border-t border-slate-800">
                  Syarat: {badge.xpRequirement} XP · {badge.streakRequirement} hari aktif
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
