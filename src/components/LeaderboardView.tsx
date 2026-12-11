import { Trophy } from 'lucide-react';
import type { LeaderboardEntry } from '../types/ion.ts';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  currentUserId: string | null;
}

const ROLE_LABEL: Record<string, string> = {
  student: 'Pelajar',
  teacher: 'Pengajar',
  parent: 'Orang Tua',
  school_admin: 'Admin Sekolah',
  partner: 'Mitra',
  super_admin: 'Pengelola',
};

export function LeaderboardView({ entries, currentUserId }: LeaderboardViewProps) {
  return (
    <section aria-labelledby="leaderboard-heading" className="space-y-6">
      <div className="bg-slate-950 text-white border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-md flex flex-col sm:flex-row sm:items-end justify-between gap-4 bg-[radial-gradient(ellipse_at_top_right,_rgba(14,165,233,0.16),_transparent_55%)]">
        <div>
          <p className="text-xs font-semibold text-sky-400">Apresiasi Belajar Bersama</p>
          <h1 id="leaderboard-heading" className="font-display text-2xl font-bold text-white mt-0.5">
            Papan Peringkat Pelajar ION Edutech
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Daftar pelajar dan pengajar yang paling rajin mengumpulkan poin XP minggu ini.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-medium text-amber-300">
          <Trophy className="w-4 h-4 text-amber-400" />
          <span className="tabular-nums">{entries.length} peserta aktif</span>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center text-sm text-slate-300">
          Belum ada data peringkat. Selesaikan satu materi atau kuis untuk masuk ke daftar!
        </div>
      ) : (
        <div className="bg-slate-900/95 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/80 text-xs font-semibold text-slate-300">
                  <th scope="col" className="py-3.5 px-5 w-20">Peringkat</th>
                  <th scope="col" className="py-3.5 px-4">Nama Peserta</th>
                  <th scope="col" className="py-3.5 px-4">Sekolah / Asal</th>
                  <th scope="col" className="py-3.5 px-4">Peran</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Streak</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Level</th>
                  <th scope="col" className="py-3.5 px-5 text-right">Total XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-sm">
                {entries.map((entry, idx) => {
                  const isMe = currentUserId === entry.id;
                  return (
                    <tr
                      key={entry.id}
                      className={isMe ? 'bg-sky-950/60' : 'hover:bg-slate-800/50 transition-colors'}
                    >
                      <td className="py-3.5 px-5 font-mono font-semibold text-white tabular-nums">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">
                          {entry.fullName}
                          {isMe && (
                            <span className="ml-2 text-xs font-medium text-sky-400">
                              (Anda)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-300">
                        {entry.institutionName ?? 'Pelajar Mandiri'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-300">
                        {ROLE_LABEL[entry.role] ?? entry.role}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-200 tabular-nums">
                        {entry.currentStreak} hari
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-200 tabular-nums">
                        Lv. {entry.level}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-semibold text-sky-300 tabular-nums">
                        {entry.xp.toLocaleString()} XP
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
