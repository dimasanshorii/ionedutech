import { onAuthStateChanged } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CourseWorkspace } from './components/CourseWorkspace.tsx';
import { LeaderboardView } from './components/LeaderboardView.tsx';
import { QuestsAndBadges } from './components/QuestsAndBadges.tsx';
import { QuizRunner } from './components/QuizRunner.tsx';
import { RolePortalView } from './components/RolePortalView.tsx';
import { SupabaseAuthModal } from './components/SupabaseAuthModal.tsx';
import { TopNav, type NavTab } from './components/TopNav.tsx';
import { WebinarsAndPlansView } from './components/WebinarsAndPlansView.tsx';
import { auth, logOut, signInWithGoogle } from './lib/firebase.ts';
import {
  completeLessonForAccount,
  createCourseAndModule,
  fetchAccountSnapshot,
  fetchBootstrap,
  linkStudentAccount,
  submitQuiz,
  updateProfileSettings,
  upgradeSubscriptionPlan,
} from './lib/ionClient.ts';
import { isSupabaseConfigured, supabase } from './lib/supabase.ts';
import type {
  BootstrapPayload,
  QuizGradeResult,
  SubscriptionTier,
  UserAccountSnapshot,
  UserRole,
} from './types/ion.ts';

interface AuthSessionUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('courses');
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<AuthSessionUser | null>(null);
  const [account, setAccount] = useState<UserAccountSnapshot | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authBanner, setAuthBanner] = useState<string | null>(null);

  // Local session fallback when browsing before Sign-In
  const [guestCompletedLessons, setGuestCompletedLessons] = useState<Set<string>>(new Set());
  const [guestXp, setGuestXp] = useState(50);
  const [guestCoins, setGuestCoins] = useState(100);
  const [guestStreak, setGuestStreak] = useState(1);

  const [completingLessonId, setCompletingLessonId] = useState<string | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizResult, setQuizResult] = useState<QuizGradeResult | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);

  const loadBootstrap = useCallback(async () => {
    try {
      setBootstrapError(null);
      const data = await fetchBootstrap();
      setBootstrap(data);
    } catch (err) {
      setBootstrapError(err instanceof Error ? err.message : 'Unable to reach server.');
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  const loadAuthenticatedAccount = useCallback(async (user: AuthSessionUser) => {
    try {
      const snapshot = await fetchAccountSnapshot({
        userId: user.id,
        email: user.email,
        fullName: user.displayName ?? undefined,
        avatarUrl: user.avatarUrl ?? undefined,
      });
      setAccount(snapshot);
    } catch (err) {
      setAuthBanner(err instanceof Error ? err.message : 'Failed to sync profile.');
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    if (isSupabaseConfigured && supabase) {
      let active = true;
      supabase.auth.getSession().then(({ data }) => {
        if (!active) return;
        const u = data.session?.user;
        if (u && u.email) {
          const mapped: AuthSessionUser = {
            id: u.id,
            email: u.email,
            displayName: (u.user_metadata?.full_name as string | undefined) ?? null,
            avatarUrl: (u.user_metadata?.avatar_url as string | undefined) ?? null,
          };
          setAuthUser(mapped);
          loadAuthenticatedAccount(mapped);
        } else {
          setAuthUser(null);
          setAccount(null);
        }
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        const u = session?.user;
        if (u && u.email) {
          const mapped: AuthSessionUser = {
            id: u.id,
            email: u.email,
            displayName: (u.user_metadata?.full_name as string | undefined) ?? null,
            avatarUrl: (u.user_metadata?.avatar_url as string | undefined) ?? null,
          };
          setAuthUser(mapped);
          loadAuthenticatedAccount(mapped);
        } else {
          setAuthUser(null);
          setAccount(null);
        }
      });

      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user && user.email) {
        const mapped: AuthSessionUser = {
          id: user.uid,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.photoURL,
        };
        setAuthUser(mapped);
        loadAuthenticatedAccount(mapped);
      } else {
        setAuthUser(null);
        setAccount(null);
      }
    });
    return () => unsubscribe();
  }, [loadAuthenticatedAccount]);

  const handleSignIn = async () => {
    setAuthBanner(null);
    if (isSupabaseConfigured) {
      setAuthModalOpen(true);
      return;
    }

    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthBanner(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.',
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    } else {
      await logOut();
    }
    setAuthUser(null);
    setAccount(null);
  };

  const completedLessonIds = useMemo(() => {
    if (account) {
      return new Set(
        account.lessonProgress.filter((p) => p.completed).map((p) => p.lessonId),
      );
    }
    return guestCompletedLessons;
  }, [account, guestCompletedLessons]);

  const activeXp = account ? account.gamification.xp : guestXp;
  const activeCoins = account ? account.gamification.coins : guestCoins;
  const activeStreak = account ? account.gamification.currentStreak : guestStreak;
  const activeLongestStreak = account ? account.gamification.longestStreak : guestStreak;
  const activeFreezes = account ? account.gamification.streakFreezes : 1;

  const activeQuests = useMemo(() => {
    if (account) return account.dailyQuests;
    const base = bootstrap?.dailyQuests ?? [];
    return base.map((q) => {
      const progress =
        q.questType === 'complete_lesson'
          ? Math.min(q.targetCount, guestCompletedLessons.size)
          : q.questType === 'earn_xp'
            ? Math.min(q.targetCount, Math.max(0, guestXp - 50))
            : 0;
      return {
        ...q,
        progress,
        isCompleted: progress >= q.targetCount,
      };
    });
  }, [account, bootstrap, guestCompletedLessons.size, guestXp]);

  const completedQuestsCount = activeQuests.filter((q) => q.isCompleted).length;

  const handleCompleteLesson = async (lessonId: string) => {
    const lesson = bootstrap?.lessons.find((l) => l.id === lessonId);
    if (!lesson) return;

    if (!authUser) {
      if (!guestCompletedLessons.has(lessonId)) {
        setGuestCompletedLessons((prev) => new Set([...prev, lessonId]));
        setGuestXp((prev) => prev + lesson.xpReward);
        setGuestCoins((prev) => prev + 10);
      }
      return;
    }

    setCompletingLessonId(lessonId);
    try {
      const data = await completeLessonForAccount({
        userId: authUser.id,
        email: authUser.email,
        lesson,
      });
      setAccount(data.snapshot);
      if (data.leaderboard && bootstrap) {
        setBootstrap({ ...bootstrap, leaderboard: data.leaderboard });
      }
    } catch (err) {
      setAuthBanner(err instanceof Error ? err.message : 'Gagal menyimpan progres materi.');
    } finally {
      setCompletingLessonId(null);
    }
  };

  const handleSubmitQuiz = async (quizId: string, answers: Record<string, string>) => {
    const quiz = bootstrap?.quizzes.find((q) => q.id === quizId);
    if (!quiz) return;
    setQuizSubmitting(true);
    setQuizError(null);
    try {
      const data = await submitQuiz({
        userId: authUser?.id ?? null,
        email: authUser?.email ?? null,
        quiz,
        answers,
      });
      setQuizResult(data.result);
      if (authUser && data.snapshot) {
        setAccount(data.snapshot);
        if (data.leaderboard && bootstrap) {
          setBootstrap({ ...bootstrap, leaderboard: data.leaderboard });
        }
      } else {
        setGuestXp((prev) => prev + data.result.xpEarned);
        setGuestCoins((prev) => prev + data.result.coinsEarned);
      }
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Unable to grade quiz.');
    } finally {
      setQuizSubmitting(false);
    }
  };

  const handleUpdateProfile = async (payload: {
    fullName: string;
    role: UserRole;
    institutionId: string | null;
  }) => {
    if (!authUser) {
      throw new Error('Silakan masuk terlebih dahulu.');
    }
    await updateProfileSettings(authUser.id, payload);
    await loadAuthenticatedAccount(authUser);
    await loadBootstrap();
  };

  const handleLinkStudent = async (code: string) => {
    if (!authUser) {
      return { ok: false, message: 'Silakan masuk terlebih dahulu.' };
    }
    try {
      const res = await linkStudentAccount(authUser.id, authUser.email, code);
      if (res.ok && res.snapshot) {
        setAccount(res.snapshot);
      }
      return { ok: res.ok, message: res.message };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to link student.',
      };
    }
  };

  const handleCreateCourse = async (payload: {
    title: string;
    description: string;
    category: string;
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    isPremium: boolean;
    lessonTitle: string;
    lessonSummary: string;
    estimatedMinutes: number;
    xpReward: number;
  }) => {
    if (!authUser) {
      return { ok: false, message: 'Silakan masuk sebagai pengajar terlebih dahulu.' };
    }
    try {
      const res = await createCourseAndModule(authUser.id, payload);
      if (res.ok && res.courses && res.lessons && bootstrap) {
        setBootstrap({
          ...bootstrap,
          courses: res.courses,
          lessons: res.lessons,
        });
      }
      return { ok: res.ok, message: res.message };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to publish course.',
      };
    }
  };

  const handleUpgradePlan = async (plan: SubscriptionTier) => {
    if (!authUser) {
      return { ok: false, message: 'Silakan masuk terlebih dahulu.' };
    }
    try {
      const res = await upgradeSubscriptionPlan(authUser.id, authUser.email, plan);
      if (res.ok && res.snapshot) {
        setAccount(res.snapshot);
      }
      return { ok: res.ok, message: res.message };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to update subscription.',
      };
    }
  };

  const activeQuiz = useMemo(
    () => bootstrap?.quizzes.find((q) => q.id === activeQuizId) ?? null,
    [bootstrap, activeQuizId],
  );

  const activeQuizQuestions = useMemo(
    () => bootstrap?.questions.filter((q) => q.quizId === activeQuizId) ?? [],
    [bootstrap, activeQuizId],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#080e1d] bg-architectural-grid text-slate-100">
      <TopNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setActiveQuizId(null);
          setQuizResult(null);
          setQuizError(null);
        }}
        userDisplayName={account?.profile.fullName ?? authUser?.displayName ?? null}
        isSigningIn={isSigningIn}
        signInLabel={isSupabaseConfigured ? 'Masuk' : 'Masuk Google'}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {authBanner && (
          <div
            role="status"
            className="mb-6 px-4 py-3 bg-amber-950/60 border border-amber-700/70 rounded-lg text-xs text-amber-200 flex items-center justify-between gap-4"
          >
            <span>{authBanner}</span>
            <button
              type="button"
              onClick={() => setAuthBanner(null)}
              className="font-semibold text-amber-300 hover:underline shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {loadingBootstrap ? (
          <div className="space-y-6" aria-busy="true" aria-label="Memuat materi belajar">
            <div className="h-72 bg-slate-900 border border-slate-800 rounded-xl animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="h-64 bg-slate-900 border border-slate-800 rounded-xl animate-pulse" />
              <div className="h-64 bg-slate-900 border border-slate-800 rounded-xl animate-pulse" />
              <div className="h-64 bg-slate-900 border border-slate-800 rounded-xl animate-pulse" />
            </div>
          </div>
        ) : bootstrapError || !bootstrap ? (
          <div role="alert" className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center space-y-4">
            <h1 className="font-display text-xl font-bold text-white">
              Gagal Memuat Daftar Kelas
            </h1>
            <p className="text-sm text-slate-300">
              {bootstrapError ?? 'Terjadi gangguan sementara saat menghubungi server.'}
            </p>
            <button
              type="button"
              onClick={loadBootstrap}
              className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg"
            >
              Coba Muat Ulang
            </button>
          </div>
        ) : activeQuiz ? (
          <QuizRunner
            quiz={activeQuiz}
            allQuizzes={bootstrap.quizzes}
            questions={activeQuizQuestions}
            isSubmitting={quizSubmitting}
            gradeResult={quizResult}
            errorMessage={quizError}
            onSubmitAnswers={handleSubmitQuiz}
            onSwitchQuiz={(quizId) => {
              setActiveQuizId(quizId);
              setQuizResult(null);
              setQuizError(null);
            }}
            onRetry={() => {
              setQuizResult(null);
              setQuizError(null);
            }}
            onBack={() => {
              setActiveQuizId(null);
              setQuizResult(null);
              setQuizError(null);
            }}
          />
        ) : activeTab === 'courses' ? (
          <CourseWorkspace
            courses={bootstrap.courses}
            lessons={bootstrap.lessons}
            quizzes={bootstrap.quizzes}
            completedLessonIds={completedLessonIds}
            xp={activeXp}
            coins={activeCoins}
            currentStreak={activeStreak}
            completedQuestsCount={completedQuestsCount}
            totalQuestsCount={activeQuests.length}
            isAuthenticated={Boolean(authUser)}
            completingLessonId={completingLessonId}
            onCompleteLesson={handleCompleteLesson}
            onStartQuiz={(quizId) => {
              setActiveQuizId(quizId);
              setQuizResult(null);
              setQuizError(null);
            }}
            onOpenWebinars={() => setActiveTab('webinars')}
          />
        ) : activeTab === 'quests' ? (
          <QuestsAndBadges
            quests={activeQuests}
            badges={bootstrap.badges}
            earnedBadges={account?.earnedBadges ?? []}
            xp={activeXp}
            coins={activeCoins}
            currentStreak={activeStreak}
            longestStreak={activeLongestStreak}
            streakFreezes={activeFreezes}
            isAuthenticated={Boolean(authUser)}
            onGoToCourses={() => setActiveTab('courses')}
          />
        ) : activeTab === 'leaderboard' ? (
          <LeaderboardView
            entries={bootstrap.leaderboard}
            currentUserId={account?.profile.id ?? null}
          />
        ) : activeTab === 'portal' ? (
          <RolePortalView
            account={account}
            institutions={bootstrap.institutions}
            sampleStudent={bootstrap.sampleStudent}
            onSignIn={handleSignIn}
            onUpdateProfile={handleUpdateProfile}
            onLinkStudent={handleLinkStudent}
            onCreateCourse={handleCreateCourse}
          />
        ) : (
          <WebinarsAndPlansView
            webinars={bootstrap.webinars}
            currentPlan={account?.profile.subscription ?? 'free'}
            isAuthenticated={Boolean(authUser)}
            onUpgradePlan={handleUpgradePlan}
            onSignIn={handleSignIn}
          />
        )}
      </main>

      <footer className="border-t border-slate-800 bg-slate-950 text-slate-400 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <span className="text-slate-300 font-medium">
            ION Edutech · Platform Belajar Coding &amp; Teknologi Ramah Pemula
          </span>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => setActiveTab('courses')} className="hover:text-white transition-colors">
              Daftar Kelas
            </button>
            <button type="button" onClick={() => setActiveTab('portal')} className="hover:text-white transition-colors">
              Portal Orang Tua &amp; Sekolah
            </button>
            <button type="button" onClick={() => setActiveTab('webinars')} className="hover:text-white transition-colors">
              Webinar &amp; Paket
            </button>
          </div>
        </div>
      </footer>
      <SupabaseAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSignedIn={() => {
          setAuthBanner(null);
        }}
      />
    </div>
  );
}
