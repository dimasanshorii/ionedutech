import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Lightbulb,
  RotateCcw,
  Scissors,
  Target,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  computeMaxAnswerStreak,
  summarizeTopicMastery,
} from '../lib/gamification.ts';
import { checkQuestionAnswer, requestQuestionHint } from '../lib/ionClient.ts';
import type { Quiz, QuizGradeResult, QuizQuestion } from '../types/ion.ts';

interface QuizRunnerProps {
  quiz: Quiz;
  allQuizzes?: Quiz[];
  questions: QuizQuestion[];
  isSubmitting: boolean;
  gradeResult: QuizGradeResult | null;
  errorMessage: string | null;
  onSubmitAnswers: (quizId: string, answers: Record<string, string>) => void;
  onSwitchQuiz?: (quizId: string) => void;
  onRetry: () => void;
  onBack: () => void;
}

interface CheckedQuestionFeedback {
  questionId: string;
  selectedOptionId: string;
  correctOptionId: string;
  isCorrect: boolean;
  explanation: string | null;
  topicTag: string | null;
}

export function QuizRunner({
  quiz,
  allQuizzes = [],
  questions,
  isSubmitting,
  gradeResult,
  errorMessage,
  onSubmitAnswers,
  onSwitchQuiz,
  onRetry,
  onBack,
}: QuizRunnerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(quiz.timeLimitSeconds);

  const [checkedMap, setCheckedMap] = useState<Record<string, CheckedQuestionFeedback>>({});
  const [checkingQuestion, setCheckingQuestion] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [hintTexts, setHintTexts] = useState<Record<string, string>>({});
  const [eliminatedMap, setEliminatedMap] = useState<Record<string, string[]>>({});
  const [hintsUsedCount, setHintsUsedCount] = useState(0);
  const [eliminatesUsedCount, setEliminatesUsedCount] = useState(0);
  const [hintBusy, setHintBusy] = useState(false);

  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect'>('all');

  const resetQuizState = useCallback(() => {
    setCurrentIndex(0);
    setAnswers({});
    setSecondsLeft(quiz.timeLimitSeconds);
    setCheckedMap({});
    setHintTexts({});
    setEliminatedMap({});
    setHintsUsedCount(0);
    setEliminatesUsedCount(0);
    setLocalError(null);
    setReviewFilter('all');
  }, [quiz.timeLimitSeconds]);

  useEffect(() => {
    resetQuizState();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [quiz.id, resetQuizState]);

  useEffect(() => {
    if (gradeResult) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [gradeResult]);

  useEffect(() => {
    if (gradeResult) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [gradeResult]);

  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const checkedCount = Object.keys(checkedMap).length;
  const liveCorrectCount = Object.values(checkedMap).filter((c) => c.isCorrect).length;

  const currentChecked = currentQuestion ? checkedMap[currentQuestion.id] : undefined;
  const currentEliminated = currentQuestion ? eliminatedMap[currentQuestion.id] ?? [] : [];
  const currentHint = currentQuestion ? hintTexts[currentQuestion.id] : undefined;

  const liveStreak = useMemo(() => {
    let streak = 0;
    for (let i = currentIndex; i >= 0; i -= 1) {
      const q = questions[i];
      if (!q) continue;
      const check = checkedMap[q.id];
      if (!check) continue;
      if (check.isCorrect) {
        streak += 1;
      } else {
        break;
      }
    }
    return streak;
  }, [checkedMap, currentIndex, questions]);

  const bestCombo = useMemo(() => {
    const resultMap: Record<string, boolean> = {};
    if (gradeResult) {
      for (const snap of gradeResult.answersSnapshot) {
        resultMap[snap.questionId] = snap.isCorrect;
      }
    } else {
      for (const [qId, val] of Object.entries(checkedMap)) {
        resultMap[qId] = val.isCorrect;
      }
    }
    return computeMaxAnswerStreak(
      questions.map((q) => q.id),
      resultMap,
    );
  }, [checkedMap, gradeResult, questions]);

  const topicMastery = useMemo(
    () => (gradeResult ? summarizeTopicMastery(gradeResult.answersSnapshot) : []),
    [gradeResult],
  );

  const handleSelectOption = useCallback(
    (questionId: string, optionId: string) => {
      if (checkedMap[questionId]) return;
      const eliminatedForQ = eliminatedMap[questionId] ?? [];
      if (eliminatedForQ.includes(optionId)) return;
      setLocalError(null);
      setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
    },
    [checkedMap, eliminatedMap],
  );

  const handleCheckCurrentAnswer = useCallback(async () => {
    if (!currentQuestion) return;
    const selectedOptionId = answers[currentQuestion.id];
    if (!selectedOptionId) {
      setLocalError('Pilih salah satu jawaban (A, B, C, atau D) terlebih dahulu.');
      return;
    }

    setCheckingQuestion(true);
    setLocalError(null);
    try {
      const data = await checkQuestionAnswer(
        quiz.id,
        currentQuestion.id,
        selectedOptionId,
      );
      setCheckedMap((prev) => ({
        ...prev,
        [currentQuestion.id]: data,
      }));
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Gagal memeriksa jawaban.');
    } finally {
      setCheckingQuestion(false);
    }
  }, [answers, currentQuestion, quiz.id]);

  const handleRequestHint = async (hintType: 'clue' | 'eliminate') => {
    if (!currentQuestion || currentChecked || hintBusy) return;
    if (hintType === 'clue' && (currentHint || hintsUsedCount >= 3)) return;
    if (hintType === 'eliminate' && eliminatesUsedCount >= 2) return;

    setHintBusy(true);
    setLocalError(null);
    try {
      const data = await requestQuestionHint(
        quiz.id,
        currentQuestion.id,
        hintType,
        currentEliminated,
      );
      if (hintType === 'clue' && data.hintText) {
        setHintTexts((prev) => ({ ...prev, [currentQuestion.id]: data.hintText }));
        setHintsUsedCount((prev) => prev + 1);
      } else if (hintType === 'eliminate') {
        if (data.eliminatedOptionId) {
          const elimId = data.eliminatedOptionId as string;
          setEliminatedMap((prev) => ({
            ...prev,
            [currentQuestion.id]: [...(prev[currentQuestion.id] ?? []), elimId],
          }));
          setEliminatesUsedCount((prev) => prev + 1);
          if (answers[currentQuestion.id] === elimId) {
            setAnswers((prev) => {
              const next = { ...prev };
              delete next[currentQuestion.id];
              return next;
            });
          }
        }
        if (data.hintText) {
          setHintTexts((prev) =>
            prev[currentQuestion.id] ? prev : { ...prev, [currentQuestion.id]: data.hintText },
          );
        }
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Gagal mengambil bantuan.');
    } finally {
      setHintBusy(false);
    }
  };

  useEffect(() => {
    if (gradeResult || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      const key = e.key.toLowerCase();
      const idxMap: Record<string, number> = {
        '1': 0,
        a: 0,
        '2': 1,
        b: 1,
        '3': 2,
        c: 2,
        '4': 3,
        d: 3,
      };
      if (key in idxMap) {
        const opt = currentQuestion.options[idxMap[key]];
        if (opt) {
          handleSelectOption(currentQuestion.id, opt.id);
        }
      } else if (key === 'enter') {
        if (!currentChecked && answers[currentQuestion.id]) {
          e.preventDefault();
          handleCheckCurrentAnswer();
        } else if (currentChecked && currentIndex < questions.length - 1) {
          e.preventDefault();
          setCurrentIndex((prev) => prev + 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    answers,
    currentChecked,
    currentIndex,
    currentQuestion,
    gradeResult,
    handleCheckCurrentAnswer,
    handleSelectOption,
    questions.length,
  ]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const progressPct = questions.length
    ? Math.round(((Math.max(checkedCount, currentIndex + (currentChecked ? 1 : 0))) / questions.length) * 100)
    : 0;

  if (questions.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center space-y-4">
        <p className="text-base font-semibold text-white">
          Belum ada soal tersedia untuk kuis ini.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg"
        >
          Kembali ke Kelas
        </button>
      </div>
    );
  }

  const displayedReviewQuestions = gradeResult
    ? questions.filter((q) => {
        if (reviewFilter === 'all') return true;
        const snap = gradeResult.answersSnapshot.find((a) => a.questionId === q.id);
        return snap ? !snap.isCorrect : false;
      })
    : [];

  return (
    <section aria-labelledby="quiz-heading" className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Kelas</span>
        </button>

        {allQuizzes.length > 1 && onSwitchQuiz && !gradeResult && (
          <div className="inline-flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg overflow-x-auto max-w-full">
            {allQuizzes.map((qItem, idx) => (
              <button
                key={qItem.id}
                type="button"
                onClick={() => onSwitchQuiz(qItem.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  qItem.id === quiz.id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                Kuis {idx + 1}
              </button>
            ))}
          </div>
        )}

        {!gradeResult && (
          <div className="inline-flex items-center gap-4 text-xs sm:text-sm font-mono font-medium tabular-nums">
            {liveStreak >= 2 && (
              <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
                <Flame className="w-4 h-4 text-amber-400" />
                <span>Combo {liveStreak}x</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-slate-200">
              <Clock className="w-4 h-4 text-sky-400" />
              <span>
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </span>
            </span>
          </div>
        )}
      </div>

      <div className="bg-slate-900/95 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {/* Quiz Dark Header + Live Progress Bar */}
        <div className="bg-slate-950/90 text-white border-b border-slate-800">
          <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-sky-400">
                Kuis Interaktif · Target Lulus {quiz.passingScore}% · Hadiah +{quiz.xpReward} XP
              </p>
              <h2 id="quiz-heading" className="font-display text-xl font-bold text-white mt-0.5">
                {quiz.title}
              </h2>
            </div>

            {!gradeResult && (
              <div className="flex items-center gap-4 text-xs text-slate-300 tabular-nums shrink-0">
                <span>
                  Benar sementara: <strong className="text-emerald-400">{liveCorrectCount}</strong>/{questions.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Terjawab: <strong className="text-white">{answeredCount}</strong>/{questions.length}
                </span>
              </div>
            )}
          </div>

          {!gradeResult && (
            <div className="h-1.5 w-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-all duration-300"
                style={{ width: `${Math.max(8, progressPct)}%` }}
              />
            </div>
          )}
        </div>

        {(errorMessage || localError) && (
          <div role="alert" className="mx-6 mt-5 px-4 py-3 bg-rose-950/60 border border-rose-700/70 rounded-lg text-sm text-rose-200">
            {errorMessage ?? localError}
          </div>
        )}

        {gradeResult ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="p-6 sm:p-8 space-y-8"
          >
            {/* Score Hero & KPI Cards */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-800">
              <div className="flex items-center gap-5">
                <div className="relative w-24 h-24 shrink-0">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      stroke="rgba(30, 41, 59, 1)"
                      strokeWidth="10"
                      fill="none"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      stroke={gradeResult.passed ? '#10b981' : '#f59e0b'}
                      strokeWidth="10"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={264}
                      strokeDashoffset={264 - (264 * gradeResult.score) / 100}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-xl font-bold text-white tabular-nums">
                      {gradeResult.score}%
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold">
                    {gradeResult.passed ? (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        <span className="text-emerald-400">Lulus · Pemahaman Anda Sangat Baik</span>
                      </>
                    ) : (
                      <>
                        <Target className="w-5 h-5 text-amber-400" />
                        <span className="text-amber-300">
                          Sedikit Lagi! Target Lulus {quiz.passingScore}%
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white tabular-nums">
                    {gradeResult.correctCount} dari {gradeResult.totalQuestions} Soal Benar
                  </h3>
                  <p className="text-sm text-slate-300">
                    {gradeResult.passed
                      ? 'Hebat! Anda menguasai konsep kelas ini dengan baik.'
                      : 'Tidak masalah, baca pembahasan di bawah lalu coba ulang lagi.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    resetQuizState();
                    onRetry();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Mainkan Ulang</span>
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="px-4 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Lanjut Belajar
                </button>
              </div>
            </div>

            {/* 4-Metric Result Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                <p className="text-xs text-slate-400">Nilai Akhir</p>
                <p className="font-display text-xl font-bold text-white mt-1 tabular-nums">
                  {gradeResult.score}%
                </p>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                <p className="text-xs text-slate-400">Combo Terbaik</p>
                <p className="font-display text-xl font-bold text-amber-300 mt-1 tabular-nums">
                  {bestCombo} Beruntun
                </p>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                <p className="text-xs text-slate-400">Hadiah XP</p>
                <p className="font-display text-xl font-bold text-sky-400 mt-1 tabular-nums">
                  +{gradeResult.xpEarned + (gradeResult.questBonusXp ?? 0)} XP
                </p>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                <p className="text-xs text-slate-400">Koin ION</p>
                <p className="font-display text-xl font-bold text-emerald-400 mt-1 tabular-nums">
                  +{gradeResult.coinsEarned + (gradeResult.questBonusCoins ?? 0)} Koin
                </p>
              </div>
            </div>

            {/* Newly Unlocked Badges */}
            {gradeResult.unlockedBadges && gradeResult.unlockedBadges.length > 0 && (
              <div className="bg-sky-950/40 border border-sky-700/60 rounded-xl p-4 flex flex-wrap items-center gap-3">
                <Award className="w-5 h-5 text-amber-300 shrink-0" />
                <div className="text-sm text-slate-100">
                  <span className="font-semibold text-white">Lencana Baru Terbuka: </span>
                  {gradeResult.unlockedBadges.map((b) => b.name).join(', ')}
                </div>
              </div>
            )}

            {/* Topic Mastery Breakdown */}
            {topicMastery.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-display text-base font-bold text-white">
                  Peta Pemahaman per Topik
                </h3>
                <div
                  className={`grid grid-cols-1 gap-4 ${
                    topicMastery.length === 2 || topicMastery.length === 4
                      ? 'sm:grid-cols-2'
                      : 'sm:grid-cols-3'
                  }`}
                >
                  {topicMastery.map((item) => (
                    <div
                      key={item.topic}
                      className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white truncate">{item.topic}</span>
                        <span
                          className={`font-mono font-semibold tabular-nums shrink-0 ${
                            item.percent >= 70 ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {item.correct}/{item.total} ({item.percent}%)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${
                            item.percent >= 70 ? 'bg-emerald-500' : 'bg-amber-400'
                          }`}
                          style={{ width: `${item.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Filterable Explanations */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-base font-bold text-white">
                  Pembahasan Lengkap
                </h3>
                <div className="inline-flex items-center p-1 bg-slate-950 border border-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setReviewFilter('all')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      reviewFilter === 'all'
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Semua Soal ({questions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewFilter('incorrect')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      reviewFilter === 'incorrect'
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Perlu Diulang ({questions.length - gradeResult.correctCount})
                  </button>
                </div>
              </div>

              {displayedReviewQuestions.length === 0 ? (
                <div className="p-6 bg-slate-950/60 border border-slate-800 rounded-xl text-sm text-emerald-400 font-medium">
                  Semua soal dijawab dengan tepat! Tidak ada soal yang perlu diulang.
                </div>
              ) : (
                <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden">
                  {displayedReviewQuestions.map((q) => {
                    const origIndex = questions.findIndex((item) => item.id === q.id);
                    const snap = gradeResult.answersSnapshot.find((a) => a.questionId === q.id);
                    const isCorrect = snap?.isCorrect ?? false;
                    const selectedOpt = q.options.find((o) => o.id === snap?.selectedOptionId);
                    const correctOpt = q.options.find((o) => o.id === snap?.correctOptionId);

                    return (
                      <div key={q.id} className="p-5 bg-slate-950/50 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-slate-400">
                            Soal {origIndex + 1} {q.topicTag ? `· ${q.topicTag}` : ''}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              isCorrect ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {isCorrect ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Benar</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Kurang Tepat</span>
                              </>
                            )}
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-white">{q.questionText}</p>
                        <p className="text-xs text-slate-300">
                          Jawaban Anda:{' '}
                          <span className="font-medium text-white">
                            {selectedOpt?.label ?? 'Belum dijawab'}
                          </span>
                          {!isCorrect && correctOpt ? (
                            <>
                              {' · '}Jawaban yang tepat:{' '}
                              <span className="font-medium text-emerald-400">{correctOpt.label}</span>
                            </>
                          ) : null}
                        </p>
                        {snap?.explanation && (
                          <p className="text-xs text-slate-300 bg-slate-900 p-3 rounded-lg border border-slate-800 leading-relaxed">
                            {snap.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <div className="p-6 sm:p-8 space-y-6">
            {/* Stepper + Topic & Lifelines Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="font-semibold text-slate-200">
                  Soal {currentIndex + 1} dari {questions.length}
                </span>
                {currentQuestion.topicTag && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-400 font-medium">{currentQuestion.topicTag}</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {questions.map((q, idx) => {
                  const check = checkedMap[q.id];
                  return (
                    <button
                      key={q.id}
                      type="button"
                      aria-label={`Pindah ke soal ${idx + 1}`}
                      onClick={() => {
                        setLocalError(null);
                        setCurrentIndex(idx);
                      }}
                      className={`w-8 h-8 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                        idx === currentIndex
                          ? 'bg-sky-600 text-white ring-2 ring-sky-400/50'
                          : check?.isCorrect
                            ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/70'
                            : check && !check.isCorrect
                              ? 'bg-rose-950/80 text-rose-300 border border-rose-700/70'
                              : answers[q.id]
                                ? 'bg-sky-950/70 text-sky-300 border border-sky-700/60'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Question Stem */}
            <div className="space-y-4">
              <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                {currentQuestion.questionText}
              </h3>

              {currentQuestion.codeSnippet && (
                <pre className="bg-slate-950 border border-slate-800 text-sky-200 font-mono text-xs sm:text-sm p-4 rounded-xl overflow-x-auto leading-relaxed">
                  {currentQuestion.codeSnippet.replace(/\\n/g, '\n')}
                </pre>
              )}
            </div>

            {/* Interactive Beginner Lifelines */}
            {!currentChecked && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-3">
                <span className="text-xs text-slate-400">
                  Bingung? Gunakan alat bantu belajar atau tekan tombol A–D di keyboard:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={hintBusy || Boolean(currentHint) || hintsUsedCount >= 3}
                    onClick={() => handleRequestHint('clue')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-300 bg-sky-950/70 hover:bg-sky-900/70 border border-sky-800/80 disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>Petunjuk Konsep ({3 - hintsUsedCount})</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      hintBusy ||
                      eliminatesUsedCount >= 2 ||
                      currentQuestion.options.length - currentEliminated.length <= 2
                    }
                    onClick={() => handleRequestHint('eliminate')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-300 bg-amber-950/50 hover:bg-amber-900/60 border border-amber-800/70 disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Kurangi 1 Pilihan ({2 - eliminatesUsedCount})</span>
                  </button>
                </div>
              </div>
            )}

            {/* Clue Callout */}
            <AnimatePresence>
              {currentHint && !currentChecked && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  className="bg-sky-950/45 border border-sky-800/70 rounded-xl px-4 py-3 text-xs sm:text-sm text-sky-100 flex items-start gap-2.5"
                >
                  <Lightbulb className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{currentHint}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Answer Choices */}
            <div className="space-y-3" role="radiogroup" aria-label={currentQuestion.questionText}>
              {currentQuestion.options.map((opt) => {
                const isSelected = answers[currentQuestion.id] === opt.id;
                const isEliminated = currentEliminated.includes(opt.id);
                const isCorrectOption = currentChecked?.correctOptionId === opt.id;
                const isWrongSelected =
                  Boolean(currentChecked) && isSelected && !currentChecked?.isCorrect;

                let cardStyle =
                  'border-slate-800 bg-slate-950/55 hover:bg-slate-800/70 hover:border-slate-700 text-slate-200';
                let badgeStyle = 'bg-slate-800 text-slate-300';

                if (isEliminated) {
                  cardStyle =
                    'border-slate-800/60 bg-slate-950/25 text-slate-500 opacity-55 cursor-not-allowed';
                  badgeStyle = 'bg-slate-900 text-slate-500';
                } else if (currentChecked) {
                  if (isCorrectOption) {
                    cardStyle = 'border-emerald-500 bg-emerald-950/60 text-white';
                    badgeStyle = 'bg-emerald-600 text-white';
                  } else if (isWrongSelected) {
                    cardStyle = 'border-rose-500 bg-rose-950/50 text-rose-100';
                    badgeStyle = 'bg-rose-600 text-white';
                  } else {
                    cardStyle = 'border-slate-800/80 bg-slate-950/40 text-slate-400';
                  }
                } else if (isSelected) {
                  cardStyle = 'border-sky-500 bg-sky-950/65 text-white ring-1 ring-sky-500/50';
                  badgeStyle = 'bg-sky-600 text-white';
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    disabled={isEliminated || Boolean(currentChecked)}
                    aria-checked={isSelected}
                    onClick={() => handleSelectOption(currentQuestion.id, opt.id)}
                    className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all duration-150 flex items-center justify-between gap-3 ${cardStyle}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-md text-xs font-mono font-semibold flex items-center justify-center shrink-0 ${badgeStyle}`}
                      >
                        {opt.id.toUpperCase()}
                      </span>
                      <span className={`text-sm font-medium ${isEliminated ? 'line-through' : ''}`}>
                        {opt.label}
                      </span>
                    </div>

                    {isEliminated && (
                      <span className="text-xs text-slate-500 shrink-0">Disingkirkan</span>
                    )}
                    {currentChecked && isCorrectOption && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Jawaban Tepat</span>
                      </span>
                    )}
                    {isWrongSelected && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 shrink-0">
                        <XCircle className="w-4 h-4" />
                        <span>Pilihan Anda</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Instant Feedback Explanation Drawer */}
            <AnimatePresence>
              {currentChecked && (
                <motion.div
                  aria-live="polite"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className={`rounded-xl border p-4 space-y-1.5 ${
                    currentChecked.isCorrect
                      ? 'bg-emerald-950/45 border-emerald-700/70'
                      : 'bg-amber-950/40 border-amber-700/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-2 text-sm font-bold ${
                        currentChecked.isCorrect ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {currentChecked.isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            Tepat Sekali!
                            {liveStreak >= 2 ? ` (${liveStreak} jawaban benar beruntun)` : ''}
                          </span>
                        </>
                      ) : (
                        <>
                          <Lightbulb className="w-4 h-4" />
                          <span>Hampir Benar! Yuk lihat penjelasannya</span>
                        </>
                      )}
                    </span>
                  </div>
                  {currentChecked.explanation && (
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {currentChecked.explanation}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Footer Navigation & Check/Submit Controls */}
            <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => {
                  setLocalError(null);
                  setCurrentIndex((prev) => Math.max(0, prev - 1));
                }}
                className="px-4 py-2 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sebelumnya
              </button>

              <div className="flex flex-wrap items-center gap-3">
                {!currentChecked ? (
                  <>
                    <button
                      type="button"
                      disabled={checkingQuestion || !answers[currentQuestion.id]}
                      onClick={handleCheckCurrentAnswer}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{checkingQuestion ? 'Memeriksa...' : 'Periksa Jawaban'}</span>
                    </button>

                    {currentIndex < questions.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setLocalError(null);
                          setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
                        }}
                        className="px-4 py-2.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Lewati Dulu
                      </button>
                    ) : (
                      answeredCount > 0 && (
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => onSubmitAnswers(quiz.id, answers)}
                          className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          {isSubmitting ? 'Menghitung Skor...' : 'Kirim Semua Jawaban'}
                        </button>
                      )
                    )}
                  </>
                ) : currentIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalError(null);
                      setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Soal Berikutnya</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isSubmitting || answeredCount === 0}
                    onClick={() => onSubmitAnswers(quiz.id, answers)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isSubmitting ? 'Menghitung Skor...' : 'Selesai & Lihat Skor Akhir'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
