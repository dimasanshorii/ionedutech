import { authFetch } from './firebase.ts';
import {
  buildBeginnerHintText,
  calculateLevel,
  calculateUpdatedStreak,
  evaluateBadgeUnlocks,
  generateDeterministicCode,
  gradeQuizSubmission,
  selectOptionToEliminate,
} from './gamification.ts';
import { isSupabaseConfigured, supabase } from './supabase.ts';
import {
  mapBadgeRow,
  mapCourseRow,
  mapDailyQuestRow,
  mapEarnedBadgeRow,
  mapGamificationRow,
  mapInstitutionRow,
  mapLeaderboardRows,
  mapLessonRow,
  mapProfileRow,
  mapQuizQuestionRow,
  mapQuizRow,
  mapWebinarRow,
  type SecretQuestionAnswer,
} from './supabaseMappers.ts';
import type {
  BootstrapPayload,
  Course,
  DailyQuest,
  LeaderboardEntry,
  Lesson,
  LinkedStudentReport,
  Quiz,
  QuizGradeResult,
  SubscriptionTier,
  UserAccountSnapshot,
  UserRole,
} from '../types/ion.ts';

const todayStr = () => new Date().toISOString().slice(0, 10);

const questionSecretCache = new Map<string, SecretQuestionAnswer>();

export function getAuthMode(): 'supabase' | 'firebase' {
  return isSupabaseConfigured ? 'supabase' : 'firebase';
}

function getSb() {
  if (!supabase) {
    throw new Error('Supabase belum dikonfigurasi.');
  }
  return supabase;
}

async function fetchQuestionSecretsForQuiz(quizId: string): Promise<SecretQuestionAnswer[]> {
  const cached = Array.from(questionSecretCache.values()).filter((q) => q.quizId === quizId);
  if (cached.length > 0) return cached;

  const sb = getSb();
  const { data, error } = await sb
    .from('quiz_questions')
    .select('id, quiz_id, question_text, code_snippet, options, correct_option_id, explanation, topic_tag')
    .eq('quiz_id', quizId);

  if (error) {
    throw new Error(error.message || 'Gagal memuat soal kuis dari Supabase.');
  }

  const mapped = (data ?? []).map((row) => mapQuizQuestionRow(row as Record<string, unknown>).secretAnswer);
  for (const item of mapped) {
    questionSecretCache.set(item.id, item);
  }
  return mapped;
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!isSupabaseConfigured) {
    const res = await fetch('/api/leaderboard');
    if (!res.ok) return [];
    const body = await res.json();
    return body.leaderboard ?? [];
  }

  const sb = getSb();
  const { data, error } = await sb
    .from('user_gamification')
    .select(
      'user_id, xp, level, coins, current_streak, longest_streak, profiles(id, full_name, role, subscription, institutions(name))',
    )
    .order('xp', { ascending: false })
    .limit(20);

  if (error || !data) {
    return [];
  }
  return mapLeaderboardRows(data as Record<string, unknown>[]);
}

async function fetchSampleStudentSupabase(): Promise<LinkedStudentReport | null> {
  const sb = getSb();
  const { data: studentRows } = await sb
    .from('profiles')
    .select('id, full_name, email, parent_link_code')
    .eq('parent_link_code', 'IONRAKA1')
    .limit(1);

  const student = studentRows?.[0] as Record<string, unknown> | undefined;
  if (!student) return null;
  const studentId = String(student.id);

  const [gamRes, lessonCountRes, quizRes] = await Promise.all([
    sb
      .from('user_gamification')
      .select('xp, level, current_streak')
      .eq('user_id', studentId)
      .limit(1),
    sb
      .from('lesson_progress')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', studentId)
      .eq('completed', true),
    sb
      .from('quiz_attempts')
      .select('id, score, passed, completed_at, quizzes(title)')
      .eq('user_id', studentId)
      .order('completed_at', { ascending: false })
      .limit(5),
  ]);

  const gam = gamRes.data?.[0] as Record<string, unknown> | undefined;
  return {
    studentId,
    fullName: String(student.full_name ?? 'Raka'),
    email: String(student.email ?? ''),
    parentLinkCode: student.parent_link_code ? String(student.parent_link_code) : null,
    xp: gam ? Number(gam.xp ?? 0) : null,
    level: gam ? Number(gam.level ?? 1) : null,
    currentStreak: gam ? Number(gam.current_streak ?? 0) : null,
    completedLessonsCount: lessonCountRes.count ?? 0,
    recentQuizzes: (quizRes.data ?? []).map((q) => {
      const row = q as Record<string, unknown>;
      const quizRel = Array.isArray(row.quizzes) ? row.quizzes[0] : row.quizzes;
      const quizTitle =
        quizRel && typeof quizRel === 'object' ? String((quizRel as Record<string, unknown>).title ?? '') : null;
      return {
        id: String(row.id),
        quizTitle,
        score: Number(row.score ?? 0),
        passed: Boolean(row.passed),
        completedAt: row.completed_at ? String(row.completed_at) : null,
      };
    }),
  };
}

export async function fetchBootstrap(): Promise<BootstrapPayload> {
  if (!isSupabaseConfigured) {
    const res = await fetch('/api/bootstrap');
    if (!res.ok) {
      throw new Error('Gagal memuat daftar kelas dari server.');
    }
    return res.json();
  }

  const sb = getSb();
  const [
    coursesRes,
    lessonsRes,
    quizzesRes,
    questionsRes,
    badgesRes,
    questsRes,
    webinarsRes,
    institutionsRes,
    leaderboard,
    sampleStudent,
  ] = await Promise.all([
    sb.from('courses').select('*').eq('published', true).order('created_at', { ascending: true }),
    sb.from('lessons').select('*').order('order_index', { ascending: true }),
    sb.from('quizzes').select('*').order('created_at', { ascending: true }),
    sb
      .from('quiz_questions')
      .select('id, quiz_id, question_text, code_snippet, options, correct_option_id, explanation, topic_tag'),
    sb.from('badges').select('*').order('xp_requirement', { ascending: true }),
    sb.from('daily_quests').select('*'),
    sb.from('webinars').select('*').order('scheduled_at', { ascending: true }),
    sb.from('institutions').select('*').order('name', { ascending: true }),
    fetchLeaderboard(),
    fetchSampleStudentSupabase().catch(() => null),
  ]);

  if (coursesRes.error) throw new Error(coursesRes.error.message);
  if (lessonsRes.error) throw new Error(lessonsRes.error.message);
  if (quizzesRes.error) throw new Error(quizzesRes.error.message);
  if (questionsRes.error) throw new Error(questionsRes.error.message);
  if (badgesRes.error) throw new Error(badgesRes.error.message);
  if (questsRes.error) throw new Error(questsRes.error.message);
  if (webinarsRes.error) throw new Error(webinarsRes.error.message);
  if (institutionsRes.error) throw new Error(institutionsRes.error.message);

  questionSecretCache.clear();
  const publicQuestions = (questionsRes.data ?? []).map((row) => {
    const mapped = mapQuizQuestionRow(row as Record<string, unknown>);
    questionSecretCache.set(mapped.secretAnswer.id, mapped.secretAnswer);
    return mapped.publicQuestion;
  });

  return {
    courses: (coursesRes.data ?? []).map((r) => mapCourseRow(r as Record<string, unknown>)),
    lessons: (lessonsRes.data ?? []).map((r) => mapLessonRow(r as Record<string, unknown>)),
    quizzes: (quizzesRes.data ?? []).map((r) => mapQuizRow(r as Record<string, unknown>)),
    questions: publicQuestions,
    badges: (badgesRes.data ?? []).map((r) => mapBadgeRow(r as Record<string, unknown>)),
    dailyQuests: (questsRes.data ?? []).map((r) => mapDailyQuestRow(r as Record<string, unknown>)),
    webinars: (webinarsRes.data ?? []).map((r) => mapWebinarRow(r as Record<string, unknown>)),
    institutions: (institutionsRes.data ?? []).map((r) => mapInstitutionRow(r as Record<string, unknown>)),
    leaderboard,
    sampleStudent,
  };
}

export async function checkQuestionAnswer(
  quizId: string,
  questionId: string,
  selectedOptionId: string,
): Promise<{
  questionId: string;
  selectedOptionId: string;
  correctOptionId: string;
  isCorrect: boolean;
  explanation: string | null;
  topicTag: string | null;
}> {
  if (!isSupabaseConfigured) {
    const res = await fetch(`/api/quizzes/${quizId}/check-question`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, selectedOptionId }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error ?? 'Gagal memeriksa jawaban.');
    }
    return data;
  }

  let secret = questionSecretCache.get(questionId);
  if (!secret || secret.quizId !== quizId) {
    const all = await fetchQuestionSecretsForQuiz(quizId);
    secret = all.find((q) => q.id === questionId);
  }
  if (!secret) {
    throw new Error('Soal tidak ditemukan.');
  }

  return {
    questionId: secret.id,
    selectedOptionId,
    correctOptionId: secret.correctOptionId,
    isCorrect: selectedOptionId === secret.correctOptionId,
    explanation: secret.explanation,
    topicTag: secret.topicTag,
  };
}

export async function requestQuestionHint(
  quizId: string,
  questionId: string,
  hintType: 'clue' | 'eliminate',
  alreadyEliminated: string[],
): Promise<{
  questionId: string;
  hintText: string;
  eliminatedOptionId: string | null;
}> {
  if (!isSupabaseConfigured) {
    const res = await fetch(`/api/quizzes/${quizId}/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, hintType, alreadyEliminated }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error ?? 'Gagal mengambil bantuan.');
    }
    return data;
  }

  let secret = questionSecretCache.get(questionId);
  if (!secret || secret.quizId !== quizId) {
    const all = await fetchQuestionSecretsForQuiz(quizId);
    secret = all.find((q) => q.id === questionId);
  }
  if (!secret) {
    throw new Error('Soal tidak ditemukan.');
  }

  if (hintType === 'eliminate') {
    const eliminatedOptionId = selectOptionToEliminate(
      secret.options,
      secret.correctOptionId,
      alreadyEliminated,
    );
    return {
      questionId: secret.id,
      hintText: eliminatedOptionId
        ? 'Satu pilihan yang kurang tepat telah disingkirkan untuk membantu Anda fokus.'
        : 'Tersisa dua pilihan terbaik — silakan pilih yang paling masuk akal.',
      eliminatedOptionId,
    };
  }

  return {
    questionId: secret.id,
    hintText: buildBeginnerHintText(secret.topicTag, secret.questionText, Boolean(secret.codeSnippet)),
    eliminatedOptionId: null,
  };
}

async function fetchLinkedStudentsSupabase(parentId: string): Promise<LinkedStudentReport[]> {
  const sb = getSb();
  const { data: linkRows } = await sb
    .from('parent_student_links')
    .select('student_id, profiles!parent_student_links_student_id_fkey(id, full_name, email, parent_link_code)')
    .eq('parent_id', parentId);

  if (!linkRows || linkRows.length === 0) return [];

  const reports = await Promise.all(
    linkRows.map(async (row) => {
      const rec = row as Record<string, unknown>;
      const studentId = String(rec.student_id);
      const profRel = Array.isArray(rec.profiles) ? rec.profiles[0] : rec.profiles;
      const p = (profRel && typeof profRel === 'object' ? profRel : {}) as Record<string, unknown>;

      const [gamRes, lessonCountRes, quizRes] = await Promise.all([
        sb
          .from('user_gamification')
          .select('xp, level, current_streak')
          .eq('user_id', studentId)
          .limit(1),
        sb
          .from('lesson_progress')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', studentId)
          .eq('completed', true),
        sb
          .from('quiz_attempts')
          .select('id, score, passed, completed_at, quizzes(title)')
          .eq('user_id', studentId)
          .order('completed_at', { ascending: false })
          .limit(5),
      ]);

      const gam = gamRes.data?.[0] as Record<string, unknown> | undefined;
      return {
        studentId,
        fullName: String(p.full_name ?? 'Siswa ION'),
        email: String(p.email ?? ''),
        parentLinkCode: p.parent_link_code ? String(p.parent_link_code) : null,
        xp: gam ? Number(gam.xp ?? 0) : null,
        level: gam ? Number(gam.level ?? 1) : null,
        currentStreak: gam ? Number(gam.current_streak ?? 0) : null,
        completedLessonsCount: lessonCountRes.count ?? 0,
        recentQuizzes: (quizRes.data ?? []).map((q) => {
          const qr = q as Record<string, unknown>;
          const quizRel = Array.isArray(qr.quizzes) ? qr.quizzes[0] : qr.quizzes;
          const quizTitle =
            quizRel && typeof quizRel === 'object'
              ? String((quizRel as Record<string, unknown>).title ?? '')
              : null;
          return {
            id: String(qr.id),
            quizTitle,
            score: Number(qr.score ?? 0),
            passed: Boolean(qr.passed),
            completedAt: qr.completed_at ? String(qr.completed_at) : null,
          };
        }),
      };
    }),
  );

  return reports;
}

export async function fetchAccountSnapshot(params: {
  userId: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
}): Promise<UserAccountSnapshot> {
  if (!isSupabaseConfigured) {
    const res = await authFetch('/api/me');
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? 'Failed to sync user account.');
    }
    return res.json();
  }

  const sb = getSb();
  const { data: existingProfiles } = await sb
    .from('profiles')
    .select('*')
    .eq('id', params.userId)
    .limit(1);

  let profileRow = existingProfiles?.[0] as Record<string, unknown> | undefined;

  if (!profileRow) {
    const fallbackName = params.fullName?.trim() || params.email.split('@')[0] || 'Pengguna ION';
    const parentLinkCode = `ION${generateDeterministicCode(params.userId + params.email, 5)}`;
    const referralCode = `REF${generateDeterministicCode(params.email + params.userId, 3)}`;

    const { data: insertedProfile, error: insertErr } = await sb
      .from('profiles')
      .upsert(
        {
          id: params.userId,
          full_name: fallbackName,
          email: params.email,
          avatar_url: params.avatarUrl ?? null,
          role: 'student',
          subscription: 'free',
          interests: ['Pemrograman', 'Web Development'],
          parent_link_code: parentLinkCode,
          referral_code: referralCode,
        },
        { onConflict: 'id' },
      )
      .select('*')
      .limit(1);

    if (insertErr) {
      throw new Error(insertErr.message || 'Gagal menyiapkan profil Supabase.');
    }
    profileRow = insertedProfile?.[0] as Record<string, unknown> | undefined;
  }

  const { data: existingGam } = await sb
    .from('user_gamification')
    .select('*')
    .eq('user_id', params.userId)
    .limit(1);

  if (!existingGam || existingGam.length === 0) {
    await sb.from('user_gamification').upsert(
      {
        user_id: params.userId,
        xp: 50,
        level: 1,
        coins: 100,
        current_streak: 1,
        longest_streak: 1,
        streak_freezes: 1,
        last_activity_date: todayStr(),
      },
      { onConflict: 'user_id' },
    );
  }

  const [
    gamRes,
    earnedBadgesRes,
    progressRes,
    attemptsRes,
    questsRes,
    userQuestsRes,
    linkedStudents,
  ] = await Promise.all([
    sb.from('user_gamification').select('*').eq('user_id', params.userId).limit(1),
    sb
      .from('user_badges')
      .select('earned_at, badge_id, badges(id, code, name, description, icon_name)')
      .eq('user_id', params.userId),
    sb.from('lesson_progress').select('*').eq('user_id', params.userId),
    sb
      .from('quiz_attempts')
      .select('id, quiz_id, score, passed, xp_earned, completed_at, quizzes(title)')
      .eq('user_id', params.userId)
      .order('completed_at', { ascending: false })
      .limit(20),
    sb.from('daily_quests').select('*'),
    sb
      .from('user_daily_quests')
      .select('*')
      .eq('user_id', params.userId)
      .eq('quest_date', todayStr()),
    fetchLinkedStudentsSupabase(params.userId).catch(() => []),
  ]);

  const userQuestMap = new Map(
    (userQuestsRes.data ?? []).map((uq) => {
      const r = uq as Record<string, unknown>;
      return [String(r.quest_id), r];
    }),
  );

  const dailyQuests: DailyQuest[] = (questsRes.data ?? []).map((q) => {
    const mapped = mapDailyQuestRow(q as Record<string, unknown>);
    const uq = userQuestMap.get(mapped.id);
    return {
      ...mapped,
      progress: uq ? Number(uq.progress ?? 0) : 0,
      isCompleted: uq ? Boolean(uq.is_completed) : false,
    };
  });

  const earnedBadges = (earnedBadgesRes.data ?? [])
    .map((r) => mapEarnedBadgeRow(r as Record<string, unknown>))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  return {
    profile: mapProfileRow(profileRow ?? { id: params.userId, email: params.email }),
    gamification: mapGamificationRow(
      gamRes.data?.[0] as Record<string, unknown> | undefined,
      params.userId,
    ),
    earnedBadges,
    lessonProgress: (progressRes.data ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      return {
        id: String(row.id),
        lessonId: String(row.lesson_id),
        completed: Boolean(row.completed),
        timeSpentSeconds: Number(row.time_spent_seconds ?? 0),
        completedAt: row.completed_at ? String(row.completed_at) : null,
      };
    }),
    quizAttempts: (attemptsRes.data ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      const quizRel = Array.isArray(row.quizzes) ? row.quizzes[0] : row.quizzes;
      const quizTitle =
        quizRel && typeof quizRel === 'object' ? String((quizRel as Record<string, unknown>).title ?? '') : null;
      return {
        id: String(row.id),
        quizId: row.quiz_id ? String(row.quiz_id) : null,
        quizTitle,
        score: Number(row.score ?? 0),
        passed: Boolean(row.passed),
        xpEarned: Number(row.xp_earned ?? 0),
        completedAt: row.completed_at ? String(row.completed_at) : null,
      };
    }),
    dailyQuests,
    linkedStudents,
  };
}

async function advanceDailyQuestsSupabase(
  userId: string,
  increments: { complete_lesson?: number; pass_quiz?: number; earn_xp?: number },
): Promise<{ questBonusXp: number; questBonusCoins: number }> {
  const sb = getSb();
  const dateStr = todayStr();
  const { data: allQuests } = await sb.from('daily_quests').select('*');
  let questBonusXp = 0;
  let questBonusCoins = 0;

  for (const raw of allQuests ?? []) {
    const quest = mapDailyQuestRow(raw as Record<string, unknown>);
    const delta =
      quest.questType === 'complete_lesson'
        ? increments.complete_lesson ?? 0
        : quest.questType === 'pass_quiz'
          ? increments.pass_quiz ?? 0
          : quest.questType === 'earn_xp'
            ? increments.earn_xp ?? 0
            : 0;
    if (delta <= 0) continue;

    const { data: existingRows } = await sb
      .from('user_daily_quests')
      .select('*')
      .eq('user_id', userId)
      .eq('quest_id', quest.id)
      .eq('quest_date', dateStr)
      .limit(1);

    const existing = existingRows?.[0] as Record<string, unknown> | undefined;
    const prevProgress = existing ? Number(existing.progress ?? 0) : 0;
    const wasCompleted = existing ? Boolean(existing.is_completed) : false;
    const nextProgress = Math.min(quest.targetCount, prevProgress + delta);
    const nowCompleted = nextProgress >= quest.targetCount;

    if (existing) {
      await sb
        .from('user_daily_quests')
        .update({ progress: nextProgress, is_completed: nowCompleted })
        .eq('id', String(existing.id));
    } else {
      await sb.from('user_daily_quests').insert({
        user_id: userId,
        quest_id: quest.id,
        progress: nextProgress,
        is_completed: nowCompleted,
        quest_date: dateStr,
      });
    }

    if (!wasCompleted && nowCompleted) {
      questBonusXp += quest.xpReward;
      questBonusCoins += quest.coinReward;
    }
  }

  return { questBonusXp, questBonusCoins };
}

async function awardEligibleBadgesSupabase(
  userId: string,
  xp: number,
  longestStreak: number,
  quizScore?: number,
) {
  const sb = getSb();
  const [badgesRes, userBadgesRes] = await Promise.all([
    sb.from('badges').select('*'),
    sb.from('user_badges').select('badges(code)').eq('user_id', userId),
  ]);

  const allBadges = (badgesRes.data ?? []).map((r) => mapBadgeRow(r as Record<string, unknown>));
  const earnedCodes = (userBadgesRes.data ?? [])
    .map((r) => {
      const rel = Array.isArray((r as Record<string, unknown>).badges)
        ? ((r as Record<string, unknown>).badges as Record<string, unknown>[])[0]
        : (r as Record<string, unknown>).badges;
      return rel && typeof rel === 'object' ? String((rel as Record<string, unknown>).code ?? '') : '';
    })
    .filter(Boolean);

  const unlocked = evaluateBadgeUnlocks({
    xp,
    longestStreak,
    quizScore,
    earnedBadgeCodes: earnedCodes,
    allBadges,
  });

  if (unlocked.length > 0) {
    await sb.from('user_badges').upsert(
      unlocked.map((b) => ({ user_id: userId, badge_id: b.id })),
      { onConflict: 'user_id,badge_id', ignoreDuplicates: true },
    );
  }

  return unlocked;
}

export async function completeLessonForAccount(params: {
  userId: string;
  email: string;
  lesson: Lesson;
}): Promise<{ snapshot: UserAccountSnapshot; leaderboard: LeaderboardEntry[] }> {
  if (!isSupabaseConfigured) {
    const res = await authFetch(`/api/lessons/${params.lesson.id}/complete`, {
      method: 'POST',
      body: JSON.stringify({ timeSpentSeconds: params.lesson.estimatedMinutes * 60 }),
    });
    if (!res.ok) {
      throw new Error('Gagal menyimpan progres materi.');
    }
    return res.json();
  }

  const sb = getSb();
  const { data: existingRows } = await sb
    .from('lesson_progress')
    .select('*')
    .eq('user_id', params.userId)
    .eq('lesson_id', params.lesson.id)
    .limit(1);

  const existing = existingRows?.[0] as Record<string, unknown> | undefined;
  const alreadyCompleted = existing ? Boolean(existing.completed) : false;

  await sb.from('lesson_progress').upsert(
    {
      user_id: params.userId,
      lesson_id: params.lesson.id,
      completed: true,
      time_spent_seconds: Math.max(
        existing ? Number(existing.time_spent_seconds ?? 0) : 0,
        params.lesson.estimatedMinutes * 60,
      ),
      completed_at: existing?.completed_at ?? new Date().toISOString(),
    },
    { onConflict: 'user_id,lesson_id' },
  );

  if (!alreadyCompleted) {
    const questBonus = await advanceDailyQuestsSupabase(params.userId, {
      complete_lesson: 1,
      earn_xp: params.lesson.xpReward,
    });

    const xpAwarded = params.lesson.xpReward + questBonus.questBonusXp;
    const coinsAwarded = 10 + questBonus.questBonusCoins;

    const { data: gamRows } = await sb
      .from('user_gamification')
      .select('*')
      .eq('user_id', params.userId)
      .limit(1);
    const currentStats = mapGamificationRow(
      gamRows?.[0] as Record<string, unknown> | undefined,
      params.userId,
    );

    const streak = calculateUpdatedStreak(
      currentStats.lastActivityDate,
      currentStats.currentStreak,
      currentStats.longestStreak,
      todayStr(),
    );
    const newXp = currentStats.xp + xpAwarded;
    const newLevel = calculateLevel(newXp);
    const newCoins = currentStats.coins + coinsAwarded;

    await sb
      .from('user_gamification')
      .update({
        xp: newXp,
        level: newLevel,
        coins: newCoins,
        current_streak: streak.currentStreak,
        longest_streak: streak.longestStreak,
        last_activity_date: streak.lastActivityDate,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', params.userId);

    await awardEligibleBadgesSupabase(params.userId, newXp, streak.longestStreak);
  }

  const [snapshot, leaderboard] = await Promise.all([
    fetchAccountSnapshot({ userId: params.userId, email: params.email }),
    fetchLeaderboard(),
  ]);
  return { snapshot, leaderboard };
}

export async function submitQuiz(params: {
  userId: string | null;
  email: string | null;
  quiz: Quiz;
  answers: Record<string, string>;
}): Promise<{
  result: QuizGradeResult;
  snapshot: UserAccountSnapshot | null;
  leaderboard: LeaderboardEntry[] | null;
}> {
  if (!isSupabaseConfigured) {
    if (params.userId) {
      const res = await authFetch(`/api/quizzes/${params.quiz.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: params.answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to submit quiz.');
      }
      return data;
    }

    const res = await fetch(`/api/quizzes/${params.quiz.id}/preview-grade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: params.answers }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error ?? 'Failed to grade quiz.');
    }
    return { result: data.result, snapshot: null, leaderboard: null };
  }

  const questions = await fetchQuestionSecretsForQuiz(params.quiz.id);
  const graded = gradeQuizSubmission(
    questions,
    params.answers,
    params.quiz.passingScore,
    params.quiz.xpReward,
  );

  if (!params.userId || !params.email) {
    return { result: graded, snapshot: null, leaderboard: null };
  }

  const sb = getSb();
  const { data: beforeRows } = await sb
    .from('user_gamification')
    .select('*')
    .eq('user_id', params.userId)
    .limit(1);
  const beforeStats = mapGamificationRow(
    beforeRows?.[0] as Record<string, unknown> | undefined,
    params.userId,
  );

  await sb.from('quiz_attempts').insert({
    user_id: params.userId,
    quiz_id: params.quiz.id,
    score: graded.score,
    passed: graded.passed,
    xp_earned: graded.xpEarned,
    answers_snapshot: graded.answersSnapshot.map((a) => ({
      questionId: a.questionId,
      selectedOptionId: a.selectedOptionId,
      correctOptionId: a.correctOptionId,
      isCorrect: a.isCorrect,
    })),
  });

  const questBonus = await advanceDailyQuestsSupabase(params.userId, {
    pass_quiz: graded.passed ? 1 : 0,
    earn_xp: graded.xpEarned,
  });

  // Check if Supabase trigger `update_gamification_on_quiz` already incremented XP/coins
  const { data: afterRows } = await sb
    .from('user_gamification')
    .select('*')
    .eq('user_id', params.userId)
    .limit(1);
  const afterStats = mapGamificationRow(
    afterRows?.[0] as Record<string, unknown> | undefined,
    params.userId,
  );

  const triggerHandledQuizReward = afterStats.xp >= beforeStats.xp + graded.xpEarned;
  const extraXp = (triggerHandledQuizReward ? 0 : graded.xpEarned) + questBonus.questBonusXp;
  const extraCoins =
    (triggerHandledQuizReward ? 0 : graded.coinsEarned) + questBonus.questBonusCoins;

  const streak = calculateUpdatedStreak(
    beforeStats.lastActivityDate,
    beforeStats.currentStreak,
    beforeStats.longestStreak,
    todayStr(),
  );
  const finalXp = afterStats.xp + extraXp;
  const finalLevel = calculateLevel(finalXp);
  const finalCoins = afterStats.coins + extraCoins;

  await sb
    .from('user_gamification')
    .update({
      xp: finalXp,
      level: finalLevel,
      coins: finalCoins,
      current_streak: streak.currentStreak,
      longest_streak: streak.longestStreak,
      last_activity_date: streak.lastActivityDate,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', params.userId);

  const unlockedBadges = await awardEligibleBadgesSupabase(
    params.userId,
    finalXp,
    streak.longestStreak,
    graded.score,
  );

  const [snapshot, leaderboard] = await Promise.all([
    fetchAccountSnapshot({ userId: params.userId, email: params.email }),
    fetchLeaderboard(),
  ]);

  return {
    result: {
      ...graded,
      questBonusXp: questBonus.questBonusXp,
      questBonusCoins: questBonus.questBonusCoins,
      unlockedBadges,
    },
    snapshot,
    leaderboard,
  };
}

export async function updateProfileSettings(
  userId: string,
  payload: { fullName: string; role: UserRole; institutionId: string | null },
): Promise<void> {
  if (!isSupabaseConfigured) {
    const res = await authFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error ?? 'Failed to save profile.');
    }
    return;
  }

  const sb = getSb();
  const { error } = await sb
    .from('profiles')
    .update({
      full_name: payload.fullName,
      role: payload.role,
      institution_id: payload.institutionId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (error) {
    throw new Error(error.message || 'Gagal menyimpan pengaturan profil.');
  }
}

export async function linkStudentAccount(
  parentId: string,
  parentEmail: string,
  parentLinkCode: string,
): Promise<{ ok: boolean; message: string; snapshot?: UserAccountSnapshot }> {
  if (!isSupabaseConfigured) {
    const res = await authFetch('/api/parent/link', {
      method: 'POST',
      body: JSON.stringify({ parentLinkCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, message: data.error ?? 'Gagal menautkan akun siswa.' };
    }
    return {
      ok: true,
      message: `Berhasil terhubung dengan ${data.linkedStudentName}.`,
      snapshot: data.snapshot,
    };
  }

  const sb = getSb();
  const normalizedCode = parentLinkCode.trim().toUpperCase();
  const { data: studentRows, error } = await sb
    .from('profiles')
    .select('id, full_name')
    .eq('parent_link_code', normalizedCode)
    .limit(1);

  if (error || !studentRows || studentRows.length === 0) {
    return { ok: false, message: 'Kode tautan siswa tidak ditemukan.' };
  }

  const student = studentRows[0] as Record<string, unknown>;
  const studentId = String(student.id);
  if (studentId === parentId) {
    return { ok: false, message: 'Tidak dapat menautkan akun Anda sendiri.' };
  }

  const { error: linkErr } = await sb.from('parent_student_links').upsert(
    {
      parent_id: parentId,
      student_id: studentId,
      verified: true,
    },
    { onConflict: 'parent_id,student_id', ignoreDuplicates: true },
  );

  if (linkErr) {
    return { ok: false, message: linkErr.message || 'Gagal menautkan akun siswa.' };
  }

  const snapshot = await fetchAccountSnapshot({ userId: parentId, email: parentEmail });
  return {
    ok: true,
    message: `Berhasil terhubung dengan ${String(student.full_name ?? 'siswa')}.`,
    snapshot,
  };
}

export async function createCourseAndModule(
  userId: string,
  payload: {
    title: string;
    description: string;
    category: string;
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    isPremium: boolean;
    lessonTitle: string;
    lessonSummary: string;
    estimatedMinutes: number;
    xpReward: number;
  },
): Promise<{
  ok: boolean;
  message: string;
  courses?: Course[];
  lessons?: Lesson[];
}> {
  if (!isSupabaseConfigured) {
    const res = await authFetch('/api/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, message: data.error ?? 'Gagal menerbitkan kelas.' };
    }
    return {
      ok: true,
      message: 'Kelas dan materi pertama berhasil diterbitkan ke katalog.',
      courses: data.bootstrap?.courses,
      lessons: data.bootstrap?.lessons,
    };
  }

  const sb = getSb();
  const { data: insertedCourse, error: courseErr } = await sb
    .from('courses')
    .insert({
      title: payload.title,
      description: payload.description,
      category: payload.category,
      difficulty: payload.difficulty,
      is_premium: payload.isPremium,
      created_by: userId,
      published: true,
    })
    .select('*')
    .limit(1);

  if (courseErr || !insertedCourse?.[0]) {
    return { ok: false, message: courseErr?.message || 'Gagal menerbitkan kelas.' };
  }

  const courseId = String((insertedCourse[0] as Record<string, unknown>).id);
  const { error: lessonErr } = await sb.from('lessons').insert({
    course_id: courseId,
    title: payload.lessonTitle,
    summary_content: payload.lessonSummary,
    type: 'interactive_module',
    order_index: 1,
    xp_reward: payload.xpReward,
    estimated_minutes: payload.estimatedMinutes,
  });

  if (lessonErr) {
    return { ok: false, message: lessonErr.message || 'Kelas terbuat, tetapi materi gagal disimpan.' };
  }

  const [coursesRes, lessonsRes] = await Promise.all([
    sb.from('courses').select('*').eq('published', true).order('created_at', { ascending: true }),
    sb.from('lessons').select('*').order('order_index', { ascending: true }),
  ]);

  return {
    ok: true,
    message: 'Kelas dan materi pertama berhasil diterbitkan ke katalog.',
    courses: (coursesRes.data ?? []).map((r) => mapCourseRow(r as Record<string, unknown>)),
    lessons: (lessonsRes.data ?? []).map((r) => mapLessonRow(r as Record<string, unknown>)),
  };
}

export async function upgradeSubscriptionPlan(
  userId: string,
  email: string,
  plan: SubscriptionTier,
): Promise<{ ok: boolean; message: string; snapshot?: UserAccountSnapshot }> {
  if (!isSupabaseConfigured) {
    const res = await authFetch('/api/subscriptions/upgrade', {
      method: 'POST',
      body: JSON.stringify({ plan }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, message: data.error ?? 'Gagal memperbarui paket.' };
    }
    return {
      ok: true,
      message: `Paket langganan berhasil diperbarui ke ${plan}.`,
      snapshot: data.snapshot,
    };
  }

  const sb = getSb();
  const amountIdr = plan === 'premium_b2c' ? 149000 : plan === 'enterprise_b2b' ? 4500000 : 0;
  const validUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

  await sb.from('subscriptions_history').insert({
    user_id: userId,
    plan,
    amount_idr: amountIdr,
    status: 'paid',
    valid_until: validUntil,
  });

  const { error } = await sb
    .from('profiles')
    .update({ subscription: plan, updated_at: new Date().toISOString() })
    .eq('id', userId);

  if (error) {
    return { ok: false, message: error.message || 'Gagal memperbarui langganan.' };
  }

  const snapshot = await fetchAccountSnapshot({ userId, email });
  return {
    ok: true,
    message: `Paket langganan berhasil diperbarui ke ${plan}.`,
    snapshot,
  };
}
