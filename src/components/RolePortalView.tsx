import { Building2, CheckCircle2, Plus, UserCheck, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Institution, LinkedStudentReport, UserAccountSnapshot, UserRole } from '../types/ion.ts';

interface RolePortalViewProps {
  account: UserAccountSnapshot | null;
  institutions: Institution[];
  sampleStudent: LinkedStudentReport | null;
  onSignIn: () => void;
  onUpdateProfile: (payload: { fullName: string; role: UserRole; institutionId: string | null }) => Promise<void>;
  onLinkStudent: (code: string) => Promise<{ ok: boolean; message: string }>;
  onCreateCourse: (payload: {
    title: string;
    description: string;
    category: string;
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    isPremium: boolean;
    lessonTitle: string;
    lessonSummary: string;
    estimatedMinutes: number;
    xpReward: number;
  }) => Promise<{ ok: boolean; message: string }>;
}

type PortalSubView = 'student' | 'parent' | 'school';

const ROLE_TEXT: Record<string, string> = {
  student: 'Pelajar',
  parent: 'Orang Tua',
  teacher: 'Guru / Pengajar',
  school_admin: 'Admin Sekolah',
  partner: 'Mitra Lembaga',
  super_admin: 'Pengelola',
};

export function RolePortalView({
  account,
  institutions,
  sampleStudent,
  onSignIn,
  onUpdateProfile,
  onLinkStudent,
  onCreateCourse,
}: RolePortalViewProps) {
  const [subView, setSubView] = useState<PortalSubView>('student');

  const [editName, setEditName] = useState(account?.profile.fullName ?? '');
  const [editRole, setEditRole] = useState<UserRole>(account?.profile.role ?? 'student');
  const [editInstitutionId, setEditInstitutionId] = useState<string>(
    account?.profile.institutionId ?? '',
  );
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  const [linkCodeInput, setLinkCodeInput] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkStatus, setLinkStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const [courseTitle, setCourseTitle] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseCategory, setCourseCategory] = useState('Pemrograman');
  const [courseDifficulty, setCourseDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [courseBusy, setCourseBusy] = useState(false);
  const [courseFeedback, setCourseFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMessage(null);
    try {
      await onUpdateProfile({
        fullName: editName.trim() || account?.profile.fullName || 'Pengguna ION',
        role: editRole,
        institutionId: editInstitutionId || null,
      });
      setProfileMessage('Pengaturan akun berhasil disimpan.');
    } catch (err) {
      setProfileMessage(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleLinkSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!linkCodeInput.trim()) return;
    setLinkBusy(true);
    setLinkStatus(null);
    const res = await onLinkStudent(linkCodeInput.trim());
    setLinkStatus(res);
    if (res.ok) setLinkCodeInput('');
    setLinkBusy(false);
  };

  const handleCourseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCourseBusy(true);
    setCourseFeedback(null);
    const res = await onCreateCourse({
      title: courseTitle,
      description: courseDesc,
      category: courseCategory,
      difficulty: courseDifficulty,
      isPremium: false,
      lessonTitle,
      lessonSummary,
      estimatedMinutes: 15,
      xpReward: 40,
    });
    setCourseFeedback(res);
    if (res.ok) {
      setCourseTitle('');
      setCourseDesc('');
      setLessonTitle('');
      setLessonSummary('');
    }
    setCourseBusy(false);
  };

  const displayedStudents =
    account && account.linkedStudents.length > 0
      ? account.linkedStudents
      : sampleStudent
        ? [sampleStudent]
        : [];

  return (
    <div className="space-y-8">
      <div className="bg-slate-950 text-white border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-md flex flex-col lg:flex-row lg:items-end justify-between gap-5 bg-[radial-gradient(ellipse_at_top_right,_rgba(14,165,233,0.16),_transparent_55%)]">
        <div>
          <p className="text-xs font-semibold text-sky-400">Ruang Keluarga, Guru &amp; Sekolah</p>
          <h1 className="font-display text-2xl font-bold text-white mt-0.5">
            Portal Akun, Orang Tua &amp; Sekolah
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Atur profil Anda, pantau perkembangan belajar anak, atau kelola kelas sekolah dengan mudah.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-900 rounded-lg border border-slate-800 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setSubView('student')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subView === 'student' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            Profil &amp; Peran
          </button>
          <button
            type="button"
            onClick={() => setSubView('parent')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subView === 'parent' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            Pantauan Orang Tua
          </button>
          <button
            type="button"
            onClick={() => setSubView('school')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subView === 'school' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            Guru &amp; Sekolah Mitra
          </button>
        </div>
      </div>

      {/* Subview 1: Account & Role Settings */}
      {subView === 'student' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-slate-900/95 border border-slate-800 shadow-lg rounded-xl p-6 sm:p-8 space-y-6">
            {!account ? (
              <div className="space-y-4">
                <h2 className="font-display text-lg font-bold text-white">
                  Masuk atau Daftar Akun ION Anda
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Gunakan email dan kata sandi Anda untuk masuk. Profil pelajar dan kode pantauan
                  orang tua langsung dibuat otomatis.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors"
                >
                  Masuk / Daftar Akun
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">Pengaturan Profil</h2>
                    <p className="text-xs text-slate-400 mt-0.5">{account.profile.email}</p>
                  </div>
                  <span className="text-xs font-medium text-sky-400">
                    Paket: {account.profile.subscription}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="profile-fullname" className="block text-xs font-medium text-slate-200">
                      Nama Lengkap
                    </label>
                    <input
                      id="profile-fullname"
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder={account.profile.fullName}
                      className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="profile-role" className="block text-xs font-medium text-slate-200">
                      Saya Menggunakan ION Sebagai
                    </label>
                    <select
                      id="profile-role"
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as UserRole)}
                      className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="student">Pelajar</option>
                      <option value="parent">Orang Tua</option>
                      <option value="teacher">Guru / Pengajar</option>
                      <option value="school_admin">Admin Sekolah</option>
                      <option value="partner">Mitra Lembaga</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-inst" className="block text-xs font-medium text-slate-200">
                    Asal Sekolah / Kampus (Opsional)
                  </label>
                  <select
                    id="profile-inst"
                    value={editInstitutionId}
                    onChange={(e) => setEditInstitutionId(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="">Belajar Mandiri (Umum)</option>
                    {institutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name} ({inst.npsnOrCode})
                      </option>
                    ))}
                  </select>
                </div>

                {profileMessage && (
                  <p className="text-xs font-medium text-emerald-400">{profileMessage}</p>
                )}

                <button
                  type="submit"
                  disabled={profileSaving}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {profileSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-5 bg-slate-900/95 border border-slate-800 shadow-lg rounded-xl p-6 sm:p-8 space-y-6">
            <h2 className="font-display text-lg font-bold text-white">
              Kode Keluarga &amp; Riwayat Kuis
            </h2>

            {account ? (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4 pb-5 border-b border-slate-800">
                  <div>
                    <p className="text-xs text-slate-400">Kode Tautan Orang Tua</p>
                    <p className="font-mono text-base font-semibold text-sky-300 mt-1">
                      {account.profile.parentLinkCode ?? '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Kode Ajak Teman</p>
                    <p className="font-mono text-base font-semibold text-white mt-1">
                      {account.profile.referralCode ?? '—'}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-slate-300">Kuis Terakhir Anda</h3>
                  {account.quizAttempts.length === 0 ? (
                    <p className="text-xs text-slate-400">Belum ada kuis yang dikerjakan.</p>
                  ) : (
                    <div className="divide-y divide-slate-800 border border-slate-800 bg-slate-950/60 rounded-lg overflow-hidden">
                      {account.quizAttempts.slice(0, 4).map((attempt) => (
                        <div key={attempt.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-slate-200 truncate">
                            {attempt.quizTitle ?? 'Kuis Materi'}
                          </span>
                          <span className="font-mono tabular-nums text-slate-300 shrink-0">
                            {attempt.score}% · {attempt.passed ? 'Lulus' : 'Latihan'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-300 leading-relaxed">
                Setelah masuk, Anda akan mendapatkan Kode Tautan khusus agar orang tua dapat
                melihat laporan belajar dengan aman tanpa perlu membuka akun anak.
              </p>
            )}
          </div>
        </section>
      )}

      {/* Subview 2: Parent Monitoring */}
      {subView === 'parent' && (
        <section className="space-y-6">
          <div className="bg-slate-900/95 border border-slate-800 shadow-lg rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Pantau Belajar Anak dengan Mudah
                </h2>
                <p className="text-sm text-slate-300 mt-1 leading-relaxed">
                  Minta kode 8 huruf dari akun anak Anda (contoh kode uji coba:{' '}
                  <span className="font-mono font-semibold text-sky-300">IONRAKA1</span>), lalu
                  ketik di bawah untuk melihat materi yang sudah diselesaikan dan nilai kuisnya.
                </p>
              </div>
              <UserCheck className="w-5 h-5 text-sky-400 shrink-0" />
            </div>

            {account ? (
              <form onSubmit={handleLinkSubmit} className="flex flex-col sm:flex-row gap-3 max-w-lg">
                <label htmlFor="parent-link-input" className="sr-only">
                  Kode Tautan Siswa
                </label>
                <input
                  id="parent-link-input"
                  type="text"
                  value={linkCodeInput}
                  onChange={(e) => setLinkCodeInput(e.target.value.toUpperCase())}
                  placeholder="Ketik kode siswa, misal IONRAKA1"
                  className="flex-1 px-4 py-2.5 text-sm font-mono bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="submit"
                  disabled={linkBusy || linkCodeInput.trim().length < 4}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {linkBusy ? 'Menghubungkan...' : 'Hubungkan Akun Anak'}
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg"
              >
                Masuk Akun untuk Menghubungkan Anak
              </button>
            )}

            {linkStatus && (
              <p className={`text-xs font-medium ${linkStatus.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                {linkStatus.message}
              </p>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-white">
              {account && account.linkedStudents.length > 0
                ? 'Laporan Perkembangan Anak Anda'
                : 'Contoh Laporan Perkembangan Siswa (Masuk untuk menautkan akun anak Anda)'}
            </h3>

            {displayedStudents.length === 0 ? (
              <div className="bg-slate-900/95 border border-slate-800 rounded-xl p-8 text-sm text-slate-300">
                Belum ada akun siswa yang ditautkan.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {displayedStudents.map((student) => (
                  <div key={student.studentId} className="bg-slate-900/95 border border-slate-800 shadow-lg rounded-xl p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
                      <div>
                        <h4 className="font-display text-base font-bold text-white">
                          {student.fullName}
                        </h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {student.email} · Kode <span className="font-mono text-sky-300">{student.parentLinkCode}</span>
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-sky-400 tabular-nums">
                        Level {student.level ?? 1}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-4 text-center py-2">
                      <div>
                        <p className="text-xs text-slate-400">Total XP</p>
                        <p className="font-mono text-base font-bold text-white tabular-nums">
                          {(student.xp ?? 0).toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">Rajin Belajar</p>
                        <p className="font-mono text-base font-bold text-white tabular-nums">
                          {student.currentStreak ?? 0} hari
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">Materi Selesai</p>
                        <p className="font-mono text-base font-bold text-white tabular-nums">
                          {student.completedLessonsCount}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      <p className="text-xs font-semibold text-slate-300">Hasil Kuis Terbaru</p>
                      {student.recentQuizzes.length === 0 ? (
                        <p className="text-xs text-slate-400">Belum ada kuis yang dikerjakan.</p>
                      ) : (
                        student.recentQuizzes.map((q) => (
                          <div key={q.id} className="flex items-center justify-between text-xs">
                            <span className="text-slate-300 truncate">{q.quizTitle ?? 'Kuis'}</span>
                            <span className="font-mono tabular-nums font-medium text-white shrink-0">
                              {q.score}% · {q.passed ? 'Lulus' : 'Perlu Latihan'}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Subview 3: Teacher & B2B Institutions */}
      {subView === 'school' && (
        <section className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                Sekolah &amp; Lembaga Mitra Terdaftar
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                <Users className="w-4 h-4 text-sky-400" />
                <span className="tabular-nums">
                  {institutions.reduce((acc, i) => acc + (i.maxSeats ?? 0), 0).toLocaleString()} total kursi siswa
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {institutions.map((inst) => (
                <div key={inst.id} className="bg-slate-900/95 border border-slate-800 shadow-lg rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Building2 className="w-5 h-5 text-sky-400" />
                    <span className="text-xs font-mono text-slate-400">{inst.npsnOrCode}</span>
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-white">{inst.name}</h3>
                    <p className="text-xs text-slate-400 mt-1">{inst.address}</p>
                  </div>
                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-300 tabular-nums">
                    <span>Jenis: {inst.type}</span>
                    <span className="font-semibold text-white">{inst.maxSeats ?? 500} kursi</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/95 border border-slate-800 shadow-lg rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Buat Kelas &amp; Materi Baru untuk Siswa
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  Khusus untuk peran Guru, Admin Sekolah, dan Mitra. Kelas yang dibuat langsung muncul
                  di halaman utama belajar.
                </p>
              </div>
              <Plus className="w-5 h-5 text-sky-400 shrink-0" />
            </div>

            {!account ? (
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg"
              >
                Masuk sebagai Pengajar untuk Membuat Kelas
              </button>
            ) : !['teacher', 'school_admin', 'partner', 'super_admin'].includes(account.profile.role) ? (
              <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-300">
                  Peran akun Anda saat ini adalah{' '}
                  <strong className="text-white">{ROLE_TEXT[account.profile.role] ?? account.profile.role}</strong>.
                  Ubah peran menjadi Guru atau Admin Sekolah di tab &ldquo;Profil &amp; Peran&rdquo; untuk membuat kelas.
                </p>
                <button
                  type="button"
                  onClick={() => setSubView('student')}
                  className="px-3.5 py-2 text-xs font-semibold text-sky-300 bg-sky-950/80 hover:bg-sky-900/80 border border-sky-800/80 rounded-lg whitespace-nowrap shrink-0"
                >
                  Ubah Peran Akun
                </button>
              </div>
            ) : (
              <form onSubmit={handleCourseSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label htmlFor="new-course-title" className="block text-xs font-medium text-slate-200">
                      Judul Kelas Baru
                    </label>
                    <input
                      id="new-course-title"
                      required
                      type="text"
                      value={courseTitle}
                      onChange={(e) => setCourseTitle(e.target.value)}
                      placeholder="Contoh: Pengenalan Logika Komputer Dasar"
                      className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="new-course-diff" className="block text-xs font-medium text-slate-200">
                      Tingkat Kesulitan
                    </label>
                    <select
                      id="new-course-diff"
                      value={courseDifficulty}
                      onChange={(e) =>
                        setCourseDifficulty(e.target.value as 'beginner' | 'intermediate' | 'advanced')
                      }
                      className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="beginner">Pemula (Dari Nol)</option>
                      <option value="intermediate">Menengah</option>
                      <option value="advanced">Lanjutan</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="new-course-cat" className="block text-xs font-medium text-slate-200">
                      Kategori Topik
                    </label>
                    <input
                      id="new-course-cat"
                      type="text"
                      value={courseCategory}
                      onChange={(e) => setCourseCategory(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="new-lesson-title" className="block text-xs font-medium text-slate-200">
                      Judul Materi Pertama
                    </label>
                    <input
                      id="new-lesson-title"
                      required
                      type="text"
                      value={lessonTitle}
                      onChange={(e) => setLessonTitle(e.target.value)}
                      placeholder="Contoh: Cara Kerja Algoritma Sehari-hari"
                      className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="new-course-desc" className="block text-xs font-medium text-slate-200">
                      Penjelasan Singkat Kelas
                    </label>
                    <textarea
                      id="new-course-desc"
                      rows={2}
                      value={courseDesc}
                      onChange={(e) => setCourseDesc(e.target.value)}
                      placeholder="Apa yang akan dipelajari siswa di kelas ini..."
                      className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="new-lesson-summary" className="block text-xs font-medium text-slate-200">
                      Isi Ringkas Materi Pertama
                    </label>
                    <textarea
                      id="new-lesson-summary"
                      rows={2}
                      value={lessonSummary}
                      onChange={(e) => setLessonSummary(e.target.value)}
                      placeholder="Tulis penjelasan sederhana yang mudah dipahami pemula..."
                      className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>

                {courseFeedback && (
                  <p className={`inline-flex items-center gap-1.5 text-xs font-medium ${courseFeedback.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {courseFeedback.ok && <CheckCircle2 className="w-4 h-4" />}
                    <span>{courseFeedback.message}</span>
                  </p>
                )}

                <div>
                  <button
                    type="submit"
                    disabled={courseBusy}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-60 rounded-lg transition-colors"
                  >
                    {courseBusy ? 'Menerbitkan...' : 'Terbitkan Kelas ke Katalog'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
