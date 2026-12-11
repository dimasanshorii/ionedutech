import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  HelpCircle,
  Lock,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { calculateLevelProgress } from '../lib/gamification.ts';
import type { Course, DifficultyLevel, Lesson, Quiz } from '../types/ion.ts';

interface CourseWorkspaceProps {
  courses: Course[];
  lessons: Lesson[];
  quizzes: Quiz[];
  completedLessonIds: Set<string>;
  xp: number;
  coins: number;
  currentStreak: number;
  completedQuestsCount: number;
  totalQuestsCount: number;
  isAuthenticated: boolean;
  completingLessonId: string | null;
  onCompleteLesson: (lessonId: string) => void;
  onStartQuiz: (quizId: string) => void;
  onOpenWebinars: () => void;
}

const DIFFICULTY_LABEL: Record<DifficultyLevel, string> = {
  beginner: 'Pemula (Mulai dari Nol)',
  intermediate: 'Menengah',
  advanced: 'Lanjutan',
};

const HERO_IMAGE = '/src/assets/images/hero_ion_coding_studio_1796998498633.jpg';

const BEGINNER_GLOSSARY = [
  {
    term: 'XP (Poin Pengalaman)',
    meaning: 'Poin yang otomatis bertambah setiap Anda selesai membaca materi atau mengerjakan kuis.',
  },
  {
    term: 'Streak Harian',
    meaning: 'Catatan berapa hari berturut-turut Anda meluangkan waktu 10 menit untuk belajar.',
  },
  {
    term: 'Simulasi Logika',
    meaning: 'Alat coba-coba interaktif: geser pengatur angka untuk melihat hasilnya tanpa takut merusak apa pun.',
  },
];

const SAMPLE_STUDENTS = [
  { name: 'Andi', baseScore: 62 },
  { name: 'Budi', baseScore: 74 },
  { name: 'Citra', baseScore: 81 },
  { name: 'Dewi', baseScore: 90 },
  { name: 'Eko', baseScore: 68 },
  { name: 'Fajar', baseScore: 95 },
];

export function CourseWorkspace({
  courses,
  lessons,
  quizzes,
  completedLessonIds,
  xp,
  coins,
  currentStreak,
  completedQuestsCount,
  totalQuestsCount,
  isAuthenticated,
  completingLessonId,
  onCompleteLesson,
  onStartQuiz,
  onOpenWebinars,
}: CourseWorkspaceProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [showGlossary, setShowGlossary] = useState<boolean>(false);
  const [sandboxView, setSandboxView] = useState<'visual' | 'code'>('visual');

  const [minScoreThreshold, setMinScoreThreshold] = useState<number>(75);
  const [bonusPoints, setBonusPoints] = useState<number>(5);

  const levelInfo = calculateLevelProgress(xp);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(courses.map((c) => c.category)));
    return ['all', ...unique];
  }, [courses]);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      if (difficultyFilter !== 'all' && c.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [courses, categoryFilter, difficultyFilter]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null,
    [courses, selectedCourseId],
  );

  const courseLessons = useMemo(() => {
    if (!activeCourse) return [];
    return lessons
      .filter((l) => l.courseId === activeCourse.id)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }, [lessons, activeCourse]);

  const activeLesson = useMemo(() => {
    if (courseLessons.length === 0) return null;
    return courseLessons.find((l) => l.id === selectedLessonId) ?? courseLessons[0];
  }, [courseLessons, selectedLessonId]);

  const activeCourseQuizzes = useMemo(() => {
    if (!activeCourse) return [];
    return quizzes.filter((q) => q.courseId === activeCourse.id);
  }, [quizzes, activeCourse]);

  const isPythonTrack = activeCourse?.title.toLowerCase().includes('python') ?? false;
  const isWebTrack = activeCourse?.category === 'Web Development';

  const simulatedStudents = SAMPLE_STUDENTS.map((s) => {
    const finalScore = Math.min(100, s.baseScore + bonusPoints);
    return {
      ...s,
      finalScore,
      passed: finalScore >= minScoreThreshold,
    };
  });
  const passingCount = simulatedStudents.filter((s) => s.passed).length;
  const sandboxScores = SAMPLE_STUDENTS.map((s) => s.baseScore);
  const adjustedScores = simulatedStudents.map((s) => s.finalScore);
  const passingScores = simulatedStudents.filter((s) => s.passed).map((s) => s.finalScore);

  const handleOpenCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    const first = lessons
      .filter((l) => l.courseId === courseId)
      .sort((a, b) => a.orderIndex - b.orderIndex)[0];
    if (first) {
      setSelectedLessonId(first.id);
    }
    const el = document.getElementById('learning-workbench');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-12">
      {/* Dark Architectural Hero Split */}
      <section className="bg-slate-950 text-white border border-slate-800 rounded-2xl overflow-hidden shadow-lg bg-[radial-gradient(ellipse_at_top_left,_rgba(14,165,233,0.16),_transparent_55%)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-xs font-semibold text-sky-400 tracking-wide">
                ION Edutech · Akademi Teknologi Ramah Pemula, Keluarga &amp; Sekolah
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-white leading-[1.15] [text-wrap:balance]">
                Belajar Teknologi &amp; Coding dari Nol, Langkah demi Langkah
              </h1>
              <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
                Belum pernah belajar coding sama sekali? Tenang saja. Setiap materi dijelaskan
                dengan bahasa sehari-hari, simulasi visual yang tinggal digeser, dan latihan
                santai tanpa takut salah.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (activeCourse) handleOpenCourse(activeCourse.id);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                <span>Mulai dari Materi Pertama</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowGlossary((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-100 bg-slate-800/90 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <HelpCircle className="w-4 h-4 text-sky-400" />
                <span>{showGlossary ? 'Tutup Kamus Pemula' : 'Baru Pertama Kali? Baca Ini'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenWebinars}
                className="px-3 py-3 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Lihat Jadwal Webinar
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800">
            <img
              src={HERO_IMAGE}
              alt="Pelajar Indonesia berlatih logika pemrograman dengan panduan visual di meja belajar"
              referrerPolicy="no-referrer"
              className="w-full h-full lg:h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent pointer-events-none" />
          </div>
        </div>

        {/* Optional Plain-Language Beginner Glossary */}
        {showGlossary && (
          <div className="border-t border-slate-800 bg-slate-900/90 px-6 sm:px-10 py-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-bold text-white">
                Kamus Singkat untuk Pemula (Tanpa Istilah Rumit)
              </h2>
              <button
                type="button"
                onClick={() => setShowGlossary(false)}
                className="text-xs font-semibold text-sky-400 hover:underline"
              >
                Mengerti, tutup
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {BEGINNER_GLOSSARY.map((item) => (
                <div key={item.term} className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <p className="text-sm font-bold text-white">{item.term}</p>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.meaning}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Full-width 4-column telemetry strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-800 bg-slate-900/80">
          <div className="px-5 sm:px-6 py-4 border-b lg:border-b-0 border-r border-slate-800">
            <p className="text-xs font-medium text-slate-400">Level Anda</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-lg sm:text-xl font-bold text-white tabular-nums whitespace-nowrap">
                Level {levelInfo.level}
              </span>
              <span className="text-xs text-sky-300 tabular-nums whitespace-nowrap">
                {xp.toLocaleString()} Poin XP
              </span>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 border-b lg:border-b-0 lg:border-r border-slate-800">
            <p className="text-xs font-medium text-slate-400">Kebiasaan Belajar</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-lg sm:text-xl font-bold text-white tabular-nums whitespace-nowrap">
                {currentStreak} Hari
              </span>
              <span className="text-xs text-slate-300 whitespace-nowrap">Konsisten aktif</span>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 border-r border-slate-800">
            <p className="text-xs font-medium text-slate-400">Koin Hadiah</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-lg sm:text-xl font-bold text-white tabular-nums whitespace-nowrap">
                {coins.toLocaleString()} Koin
              </span>
              <span className="text-xs text-amber-300 whitespace-nowrap">Saldo belajar</span>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4">
            <p className="text-xs font-medium text-slate-400">Misi Hari Ini</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-lg sm:text-xl font-bold text-white tabular-nums whitespace-nowrap">
                {completedQuestsCount} / {totalQuestsCount}
              </span>
              <span className="text-xs text-emerald-300 whitespace-nowrap">
                {isAuthenticated ? 'Tersimpan di akun' : 'Masuk untuk simpan'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Simple Steps Strip for Non-Tech Beginners */}
      <section aria-label="Cara belajar di ION Edutech" className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-slate-900/95 border border-slate-800 shadow-lg shadow-slate-950/40 rounded-xl p-5 flex items-start gap-4">
          <div className="w-9 h-9 rounded-lg bg-sky-600 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
            1
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-white">Pilih Kelas Pemula</h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Mulai dari kelas berlabel Pemula. Tidak perlu instal aplikasi tambahan di laptop Anda.
            </p>
          </div>
        </div>

        <div className="bg-slate-900/95 border border-slate-800 shadow-lg shadow-slate-950/40 rounded-xl p-5 flex items-start gap-4">
          <div className="w-9 h-9 rounded-lg bg-cyan-600 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
            2
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-white">Coba Simulasi Visual</h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Geser pengatur angka untuk memahami cara komputer berpikir secara nyata dan mudah.
            </p>
          </div>
        </div>

        <div className="bg-slate-900/95 border border-slate-800 shadow-lg shadow-slate-950/40 rounded-xl p-5 flex items-start gap-4">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
            3
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-white">Latihan Kuis Santai</h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Setiap jawaban selalu disertai penjelasan lengkap agar Anda makin paham setiap hari.
            </p>
          </div>
        </div>
      </section>

      {/* Course Catalog */}
      <section aria-labelledby="catalog-heading" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 id="catalog-heading" className="font-display text-2xl font-bold text-white">
              Pilih Jalur Belajar Anda
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Mulai dari tingkat Pemula untuk belajar dari nol, atau pilih topik sesuai kebutuhan Anda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-1 bg-slate-900 rounded-lg border border-slate-800">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {cat === 'all' ? 'Semua Topik' : cat}
                </button>
              ))}
            </div>

            <label className="sr-only" htmlFor="difficulty-select">
              Filter tingkat kesulitan
            </label>
            <select
              id="difficulty-select"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-slate-900 border border-slate-700 rounded-lg text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <option value="all">Semua Tingkat</option>
              <option value="beginner">Pemula (Mulai dari Nol)</option>
              <option value="intermediate">Menengah</option>
              <option value="advanced">Lanjutan</option>
            </select>
          </div>
        </div>

        {filteredCourses.length === 0 ? (
          <div className="bg-slate-900/95 border border-slate-800 rounded-xl p-10 text-center space-y-3 shadow-lg">
            <p className="text-base font-medium text-white">
              Belum ada kelas yang cocok dengan pilihan filter Anda.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setDifficultyFilter('all');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors"
            >
              Tampilkan Semua Kelas
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredCourses.map((course) => {
              const trackLessons = lessons.filter((l) => l.courseId === course.id);
              const doneCount = trackLessons.filter((l) => completedLessonIds.has(l.id)).length;
              const progressPct = trackLessons.length
                ? Math.round((doneCount / trackLessons.length) * 100)
                : 0;
              const isSelected = activeCourse?.id === course.id;

              return (
                <article
                  key={course.id}
                  className={`bg-slate-900/95 border rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 ${
                    isSelected
                      ? 'border-sky-500 ring-1 ring-sky-500/70 shadow-xl shadow-sky-950/40'
                      : 'border-slate-800 shadow-lg shadow-slate-950/40 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="aspect-[4/3] bg-slate-950 border-b border-slate-800 overflow-hidden">
                      {course.thumbnailUrl ? (
                        <img
                          src={course.thumbnailUrl}
                          alt={course.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-slate-950 to-sky-950 flex flex-col items-center justify-center p-6 text-center">
                          <BookOpen className="w-8 h-8 text-sky-400 mb-2" />
                          <span className="text-xs font-medium text-slate-200">{course.category}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-6 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-medium text-sky-400">{course.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{DIFFICULTY_LABEL[course.difficulty]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.isPremium ? 'Paket Premium' : 'Gratis Dibuka'}</span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-white leading-snug">
                        {course.title}
                      </h3>

                      <p className="text-sm text-slate-300 leading-relaxed line-clamp-2">
                        {course.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-3 space-y-3 border-t border-slate-800 bg-slate-950/60">
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-500 transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs font-medium text-slate-300 tabular-nums">
                        {doneCount} / {trackLessons.length} materi selesai
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenCourse(course.id)}
                        className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          isSelected
                            ? 'bg-sky-600 text-white hover:bg-sky-500'
                            : 'bg-slate-800 text-slate-100 border border-slate-700 hover:bg-slate-700'
                        }`}
                      >
                        {isSelected ? 'Sedang Dibuka' : 'Buka Kelas'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Two-Zone Interactive Learning Workbench */}
      {activeCourse && activeLesson && (
        <section
          id="learning-workbench"
          aria-labelledby="workbench-heading"
          className="bg-slate-900/95 border border-slate-800 rounded-2xl overflow-hidden shadow-xl shadow-slate-950/50"
        >
          <div className="px-6 py-5 bg-slate-950/80 text-white border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-sky-400">
                Ruang Belajar Interaktif · {activeCourse.category}
              </p>
              <h2 id="workbench-heading" className="font-display text-xl font-bold text-white mt-0.5">
                {activeCourse.title}
              </h2>
            </div>

            {activeCourseQuizzes[0] && (
              <button
                type="button"
                onClick={() => onStartQuiz(activeCourseQuizzes[0].id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Coba Kuis Kelas (+{activeCourseQuizzes[0].xpReward} XP)</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Zone (Beginner Visual Analogy + Optional Code Peek) */}
            <div className="lg:col-span-7 p-6 sm:p-8 space-y-6 border-b lg:border-b-0 lg:border-r border-slate-800">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="font-medium text-slate-200">Materi {activeLesson.orderIndex}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    Sekitar {activeLesson.estimatedMinutes} menit
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-sky-400 tabular-nums">
                    Hadiah +{activeLesson.xpReward} XP
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold text-white">
                  {activeLesson.title}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {activeLesson.summaryContent}
                </p>
              </div>

              {/* Dual-Mode Visual Simulator */}
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/70">
                <div className="px-4 py-3 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                    <Compass className="w-4 h-4 text-sky-400" />
                    <span>Simulasi Praktik Langsung (Tanpa Takut Salah)</span>
                  </div>

                  <div className="inline-flex items-center p-1 bg-slate-950 rounded-lg border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setSandboxView('visual')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        sandboxView === 'visual'
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Tampilan Visual Pemula
                    </button>
                    <button
                      type="button"
                      onClick={() => setSandboxView('code')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        sandboxView === 'code'
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Lihat Kode
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Bayangkan Anda seorang guru yang ingin mengecek siapa saja siswa yang lulus.
                    Geser tombol di bawah untuk mengatur{' '}
                    <strong className="text-white">nilai minimal lulus</strong> dan{' '}
                    <strong className="text-white">tambahan nilai latihan</strong>:
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-900/90 p-4 rounded-lg border border-slate-800">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="threshold-slider" className="font-medium text-slate-200 inline-flex items-center gap-1.5">
                          <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                          <span>Batas Nilai Lulus</span>
                        </label>
                        <span className="font-mono font-semibold text-sky-400 tabular-nums">
                          {minScoreThreshold} poin
                        </span>
                      </div>
                      <input
                        id="threshold-slider"
                        type="range"
                        min={50}
                        max={95}
                        step={5}
                        value={minScoreThreshold}
                        onChange={(e) => setMinScoreThreshold(Number(e.target.value))}
                        className="w-full accent-sky-500 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="bonus-slider" className="font-medium text-slate-200 inline-flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Tambahan Nilai Latihan</span>
                        </label>
                        <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                          +{bonusPoints} poin
                        </span>
                      </div>
                      <input
                        id="bonus-slider"
                        type="range"
                        min={0}
                        max={15}
                        step={1}
                        value={bonusPoints}
                        onChange={(e) => setBonusPoints(Number(e.target.value))}
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                    </div>
                  </div>

                  {sandboxView === 'visual' ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                        <span>Hasil Otomatis Komputer:</span>
                        <span className="text-sky-400 tabular-nums">
                          {passingCount} dari {simulatedStudents.length} siswa dinyatakan lulus
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {simulatedStudents.map((student) => (
                          <div
                            key={student.name}
                            className={`p-3 rounded-lg border bg-slate-900 flex items-center justify-between gap-2 ${
                              student.passed ? 'border-emerald-500/40' : 'border-slate-800'
                            }`}
                          >
                            <div>
                              <p className="text-xs font-semibold text-white">{student.name}</p>
                              <p className="text-xs text-slate-400 tabular-nums">
                                Awal {student.baseScore} → {student.finalScore}
                              </p>
                            </div>
                            <span
                              className={`text-xs font-semibold ${
                                student.passed ? 'text-emerald-400' : 'text-amber-300'
                              }`}
                            >
                              {student.passed ? 'Lulus' : 'Belajar Lagi'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-950 border border-slate-800 text-slate-100 rounded-lg p-4 space-y-3">
                      <pre className="font-mono text-xs sm:text-sm leading-relaxed text-sky-200 overflow-x-auto">
                        {isPythonTrack
                          ? `nilai_awal = [${sandboxScores.join(', ')}]
bonus = ${bonusPoints}
batas_lulus = ${minScoreThreshold}

nilai_akhir = [min(100, n + bonus) for n in nilai_awal]
lulus = [n for n in nilai_akhir if n >= batas_lulus]`
                          : isWebTrack
                            ? `// Menyaring data siswa yang lulus dari database
const siswaLulus = await db
  .select({ score: quizAttempts.score })
  .from(quizAttempts)
  .where(gte(quizAttempts.score, ${minScoreThreshold}));`
                            : `const nilaiAwal = [${sandboxScores.join(', ')}];
const bonus = ${bonusPoints};
const batasLulus = ${minScoreThreshold};

const nilaiAkhir = nilaiAwal.map(n => Math.min(100, n + bonus));
const lulus = nilaiAkhir.filter(n => n >= batasLulus);`}
                      </pre>
                      <div className="bg-slate-900 rounded px-3 py-2 text-xs font-mono text-emerald-300 flex flex-wrap items-center justify-between gap-2">
                        <span>nilaiAkhir = [{adjustedScores.join(', ')}]</span>
                        <span>lulus = [{passingScores.join(', ')}]</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                {completedLessonIds.has(activeLesson.id) ? (
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-400">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Materi Selesai · +{activeLesson.xpReward} XP Didapat</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={completingLessonId === activeLesson.id}
                    onClick={() => onCompleteLesson(activeLesson.id)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {completingLessonId === activeLesson.id
                        ? 'Menyimpan Progres...'
                        : `Tandai Materi Selesai (+${activeLesson.xpReward} XP)`}
                    </span>
                  </button>
                )}

                {!isAuthenticated && (
                  <span className="text-xs text-slate-400">
                    Mode coba aktif · Masuk akun agar progres tersimpan permanen
                  </span>
                )}
              </div>
            </div>

            {/* Right Zone (Curriculum Syllabus List) */}
            <div className="lg:col-span-5 p-6 sm:p-8 bg-slate-950/45 space-y-4">
              <h4 className="font-display text-sm font-bold text-white">
                Daftar Materi ({courseLessons.length} Bagian)
              </h4>

              <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-900/90 overflow-hidden">
                {courseLessons.map((lesson) => {
                  const isDone = completedLessonIds.has(lesson.id);
                  const isCurrent = activeLesson.id === lesson.id;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => setSelectedLessonId(lesson.id)}
                      className={`w-full text-left px-4 py-3.5 flex items-start justify-between gap-3 transition-colors ${
                        isCurrent ? 'bg-sky-950/70' : 'hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            isCurrent ? 'text-sky-300' : 'text-slate-100'
                          }`}
                        >
                          {String(lesson.orderIndex).padStart(2, '0')}. {lesson.title}
                        </p>
                        <p className="text-xs text-slate-400 tabular-nums">
                          {lesson.estimatedMinutes} menit · +{lesson.xpReward} XP
                        </p>
                      </div>

                      <span className="shrink-0 mt-0.5">
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-label="Selesai" />
                        ) : activeCourse.isPremium ? (
                          <Lock className="w-4 h-4 text-slate-500" aria-label="Kelas premium" />
                        ) : (
                          <ArrowRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeCourseQuizzes.length > 0 && (
                <div className="pt-2 space-y-2">
                  <h4 className="font-display text-sm font-bold text-white">
                    Latihan &amp; Kuis Pemahaman
                  </h4>
                  {activeCourseQuizzes.map((quiz) => (
                    <div
                      key={quiz.id}
                      className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{quiz.title}</p>
                        <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                          Nilai lulus {quiz.passingScore}% · {Math.round(quiz.timeLimitSeconds / 60)}{' '}
                          menit · +{quiz.xpReward} XP
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartQuiz(quiz.id)}
                        className="px-3.5 py-2 text-xs font-semibold text-sky-300 bg-sky-950/80 hover:bg-sky-900/80 border border-sky-800/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Kerjakan Kuis
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
