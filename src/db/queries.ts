import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  badges,
  courses,
  dailyQuests,
  institutions,
  lessonProgress,
  lessons,
  parentStudentLinks,
  profiles,
  quizAttempts,
  quizQuestions,
  quizzes,
  subscriptionsHistory,
  userBadges,
  userDailyQuests,
  userGamification,
  webinars,
} from './schema.ts';
import {
  buildBeginnerHintText,
  calculateLevel,
  calculateUpdatedStreak,
  evaluateBadgeUnlocks,
  generateDeterministicCode,
  gradeQuizSubmission,
  selectOptionToEliminate,
} from '../lib/gamification.ts';

const todayStr = () => new Date().toISOString().slice(0, 10);

function throwDbError(label: string, error: unknown): never {
  console.error(`${label}:`, error);
  throw new Error('Database query failed. Please try again later.', { cause: error });
}

export async function getPublicBootstrapData() {
  try {
    const [
      courseRows,
      lessonRows,
      quizRows,
      questionRows,
      badgeRows,
      questRows,
      webinarRows,
      institutionRows,
    ] = await Promise.all([
      db
        .select()
        .from(courses)
        .where(eq(courses.published, true))
        .orderBy(asc(courses.createdAt)),
      db.select().from(lessons).orderBy(asc(lessons.orderIndex)),
      db.select().from(quizzes).orderBy(asc(quizzes.createdAt)),
      db
        .select({
          id: quizQuestions.id,
          quizId: quizQuestions.quizId,
          questionText: quizQuestions.questionText,
          codeSnippet: quizQuestions.codeSnippet,
          options: quizQuestions.options,
          topicTag: quizQuestions.topicTag,
        })
        .from(quizQuestions),
      db.select().from(badges).orderBy(asc(badges.xpRequirement)),
      db.select().from(dailyQuests),
      db.select().from(webinars).orderBy(asc(webinars.scheduledAt)),
      db.select().from(institutions).orderBy(asc(institutions.name)),
    ]);

    return {
      courses: courseRows,
      lessons: lessonRows,
      quizzes: quizRows,
      questions: questionRows,
      badges: badgeRows,
      dailyQuests: questRows,
      webinars: webinarRows,
      institutions: institutionRows,
    };
  } catch (error) {
    throwDbError('Failed to fetch bootstrap data', error);
  }
}

export async function getLeaderboardData() {
  try {
    const rows = await db
      .select({
        id: profiles.id,
        fullName: profiles.fullName,
        role: profiles.role,
        subscription: profiles.subscription,
        institutionName: institutions.name,
        xp: userGamification.xp,
        level: userGamification.level,
        coins: userGamification.coins,
        currentStreak: userGamification.currentStreak,
        longestStreak: userGamification.longestStreak,
      })
      .from(userGamification)
      .innerJoin(profiles, eq(userGamification.userId, profiles.id))
      .leftJoin(institutions, eq(profiles.institutionId, institutions.id))
      .orderBy(desc(userGamification.xp))
      .limit(20);

    return rows;
  } catch (error) {
    throwDbError('Failed to fetch leaderboard', error);
  }
}

export async function getOrCreateProfileForFirebaseUser(params: {
  firebaseUid: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
}) {
  try {
    const fallbackName = params.fullName?.trim() || params.email.split('@')[0] || 'Pengguna ION';
    const parentLinkCode = `ION${generateDeterministicCode(params.firebaseUid + params.email, 5)}`;
    const referralCode = `REF${generateDeterministicCode(params.email + params.firebaseUid, 3)}`;

    const existing = await db
      .select()
      .from(profiles)
      .where(eq(profiles.firebaseUid, params.firebaseUid))
      .limit(1);

    let profile = existing[0];

    if (!profile) {
      const upserted = await db
        .insert(profiles)
        .values({
          firebaseUid: params.firebaseUid,
          email: params.email,
          fullName: fallbackName,
          avatarUrl: params.avatarUrl ?? null,
          role: 'student',
          subscription: 'free',
          interests: ['Pemrograman', 'Web Development'],
          parentLinkCode,
          referralCode,
        })
        .onConflictDoUpdate({
          target: profiles.email,
          set: {
            firebaseUid: params.firebaseUid,
            avatarUrl: params.avatarUrl ?? undefined,
            updatedAt: new Date(),
          },
        })
        .returning();

      profile = upserted[0];
    }

    await db
      .insert(userGamification)
      .values({
        userId: profile.id,
        xp: 50,
        level: 1,
        coins: 100,
        currentStreak: 1,
        longestStreak: 1,
        streakFreezes: 1,
        lastActivityDate: todayStr(),
      })
      .onConflictDoNothing();

    const allBadges = await db.select().from(badges);
    const starterBadge = allBadges.find((b) => b.code === 'FIRST_CODE');
    if (starterBadge) {
      await db
        .insert(userBadges)
        .values({ userId: profile.id, badgeId: starterBadge.id })
        .onConflictDoNothing();
    }

    return profile;
  } catch (error) {
    throwDbError('Failed to sync authenticated user profile', error);
  }
}

export async function getUserAccountSnapshot(userId: string) {
  try {
    const [profileRows, gamificationRows, earnedBadgesRows, progressRows, attemptRows, questRows, userQuestRows, linkedStudents] =
      await Promise.all([
        db.select().from(profiles).where(eq(profiles.id, userId)).limit(1),
        db.select().from(userGamification).where(eq(userGamification.userId, userId)).limit(1),
        db
          .select({
            badgeId: badges.id,
            code: badges.code,
            name: badges.name,
            description: badges.description,
            iconName: badges.iconName,
            earnedAt: userBadges.earnedAt,
          })
          .from(userBadges)
          .innerJoin(badges, eq(userBadges.badgeId, badges.id))
          .where(eq(userBadges.userId, userId)),
        db.select().from(lessonProgress).where(eq(lessonProgress.userId, userId)),
        db
          .select({
            id: quizAttempts.id,
            quizId: quizAttempts.quizId,
            quizTitle: quizzes.title,
            score: quizAttempts.score,
            passed: quizAttempts.passed,
            xpEarned: quizAttempts.xpEarned,
            completedAt: quizAttempts.completedAt,
          })
          .from(quizAttempts)
          .leftJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
          .where(eq(quizAttempts.userId, userId))
          .orderBy(desc(quizAttempts.completedAt))
          .limit(20),
        db.select().from(dailyQuests),
        db
          .select()
          .from(userDailyQuests)
          .where(and(eq(userDailyQuests.userId, userId), eq(userDailyQuests.questDate, todayStr()))),
        getLinkedStudentsForParent(userId),
      ]);

    const userQuestMap = new Map(userQuestRows.map((uq) => [uq.questId, uq]));
    const questsWithProgress = questRows.map((q) => {
      const uq = userQuestMap.get(q.id);
      return {
        ...q,
        progress: uq?.progress ?? 0,
        isCompleted: uq?.isCompleted ?? false,
      };
    });

    return {
      profile: profileRows[0],
      gamification: gamificationRows[0] ?? {
        userId,
        xp: 50,
        level: 1,
        coins: 100,
        currentStreak: 1,
        longestStreak: 1,
        streakFreezes: 1,
        lastActivityDate: todayStr(),
      },
      earnedBadges: earnedBadgesRows,
      lessonProgress: progressRows,
      quizAttempts: attemptRows,
      dailyQuests: questsWithProgress,
      linkedStudents,
    };
  } catch (error) {
    throwDbError('Failed to load user account snapshot', error);
  }
}

export async function updateUserProfile(
  userId: string,
  updates: {
    fullName?: string;
    role?: 'student' | 'teacher' | 'parent' | 'school_admin' | 'partner';
    interests?: string[];
    institutionId?: string | null;
  },
) {
  try {
    const updated = await db
      .update(profiles)
      .set({
        ...(updates.fullName ? { fullName: updates.fullName } : {}),
        ...(updates.role ? { role: updates.role } : {}),
        ...(updates.interests ? { interests: updates.interests } : {}),
        ...(updates.institutionId !== undefined ? { institutionId: updates.institutionId } : {}),
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, userId))
      .returning();

    return updated[0];
  } catch (error) {
    throwDbError('Failed to update profile', error);
  }
}

async function advanceDailyQuests(
  userId: string,
  increments: { complete_lesson?: number; pass_quiz?: number; earn_xp?: number },
): Promise<{ questBonusXp: number; questBonusCoins: number }> {
  const allQuests = await db.select().from(dailyQuests);
  const dateStr = todayStr();
  let questBonusXp = 0;
  let questBonusCoins = 0;

  for (const quest of allQuests) {
    const delta =
      quest.questType === 'complete_lesson'
        ? increments.complete_lesson ?? 0
        : quest.questType === 'pass_quiz'
          ? increments.pass_quiz ?? 0
          : quest.questType === 'earn_xp'
            ? increments.earn_xp ?? 0
            : 0;

    if (delta <= 0) continue;

    const existing = await db
      .select()
      .from(userDailyQuests)
      .where(
        and(
          eq(userDailyQuests.userId, userId),
          eq(userDailyQuests.questId, quest.id),
          eq(userDailyQuests.questDate, dateStr),
        ),
      )
      .limit(1);

    const prevProgress = existing[0]?.progress ?? 0;
    const wasCompleted = existing[0]?.isCompleted ?? false;
    const nextProgress = Math.min(quest.targetCount, prevProgress + delta);
    const nowCompleted = nextProgress >= quest.targetCount;

    if (existing[0]) {
      await db
        .update(userDailyQuests)
        .set({ progress: nextProgress, isCompleted: nowCompleted })
        .where(eq(userDailyQuests.id, existing[0].id));
    } else {
      await db.insert(userDailyQuests).values({
        userId,
        questId: quest.id,
        progress: nextProgress,
        isCompleted: nowCompleted,
        questDate: dateStr,
      });
    }

    if (!wasCompleted && nowCompleted) {
      questBonusXp += quest.xpReward;
      questBonusCoins += quest.coinReward;
    }
  }

  return { questBonusXp, questBonusCoins };
}

async function awardEligibleBadges(userId: string, xp: number, longestStreak: number, quizScore?: number) {
  const [allBadges, existingUserBadges] = await Promise.all([
    db.select().from(badges),
    db
      .select({ code: badges.code })
      .from(userBadges)
      .innerJoin(badges, eq(userBadges.badgeId, badges.id))
      .where(eq(userBadges.userId, userId)),
  ]);

  const unlocked = evaluateBadgeUnlocks({
    xp,
    longestStreak,
    quizScore,
    earnedBadgeCodes: existingUserBadges.map((b) => b.code),
    allBadges,
  });

  for (const badge of unlocked) {
    await db
      .insert(userBadges)
      .values({ userId, badgeId: badge.id })
      .onConflictDoNothing();
  }

  return unlocked;
}

export async function completeLessonForUser(userId: string, lessonId: string, timeSpentSeconds: number) {
  try {
    const lessonRows = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
    const lesson = lessonRows[0];
    if (!lesson) {
      return null;
    }

    const existingProgress = await db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId)))
      .limit(1);

    const alreadyCompleted = existingProgress[0]?.completed ?? false;

    if (existingProgress[0]) {
      await db
        .update(lessonProgress)
        .set({
          completed: true,
          timeSpentSeconds: Math.max(existingProgress[0].timeSpentSeconds, timeSpentSeconds),
          completedAt: existingProgress[0].completedAt ?? new Date(),
        })
        .where(eq(lessonProgress.id, existingProgress[0].id));
    } else {
      await db.insert(lessonProgress).values({
        userId,
        lessonId,
        completed: true,
        timeSpentSeconds,
        completedAt: new Date(),
      });
    }

    let xpAwarded = 0;
    let coinsAwarded = 0;
    let unlockedBadges: Awaited<ReturnType<typeof awardEligibleBadges>> = [];

    if (!alreadyCompleted) {
      const questBonus = await advanceDailyQuests(userId, {
        complete_lesson: 1,
        earn_xp: lesson.xpReward,
      });

      xpAwarded = lesson.xpReward + questBonus.questBonusXp;
      coinsAwarded = 10 + questBonus.questBonusCoins;

      const currentStatsRows = await db
        .select()
        .from(userGamification)
        .where(eq(userGamification.userId, userId))
        .limit(1);
      const currentStats = currentStatsRows[0];

      const streak = calculateUpdatedStreak(
        currentStats?.lastActivityDate ?? null,
        currentStats?.currentStreak ?? 0,
        currentStats?.longestStreak ?? 0,
        todayStr(),
      );
      const newXp = (currentStats?.xp ?? 0) + xpAwarded;
      const newLevel = calculateLevel(newXp);
      const newCoins = (currentStats?.coins ?? 100) + coinsAwarded;

      await db
        .update(userGamification)
        .set({
          xp: newXp,
          level: newLevel,
          coins: newCoins,
          currentStreak: streak.currentStreak,
          longestStreak: streak.longestStreak,
          lastActivityDate: streak.lastActivityDate,
          updatedAt: new Date(),
        })
        .where(eq(userGamification.userId, userId));

      unlockedBadges = await awardEligibleBadges(userId, newXp, streak.longestStreak);
    }

    return {
      lessonId,
      alreadyCompleted,
      xpAwarded,
      coinsAwarded,
      unlockedBadges,
    };
  } catch (error) {
    throwDbError('Failed to mark lesson complete', error);
  }
}

export async function gradeQuizById(quizId: string, answers: Record<string, string>) {
  try {
    const [quizRows, questionRows] = await Promise.all([
      db.select().from(quizzes).where(eq(quizzes.id, quizId)).limit(1),
      db.select().from(quizQuestions).where(eq(quizQuestions.quizId, quizId)),
    ]);

    const quiz = quizRows[0];
    if (!quiz) return null;

    const graded = gradeQuizSubmission(questionRows, answers, quiz.passingScore, quiz.xpReward);
    return { quiz, graded };
  } catch (error) {
    throwDbError('Failed to grade quiz', error);
  }
}

export async function checkQuizQuestionAnswer(
  quizId: string,
  questionId: string,
  selectedOptionId: string,
) {
  try {
    const rows = await db
      .select()
      .from(quizQuestions)
      .where(and(eq(quizQuestions.id, questionId), eq(quizQuestions.quizId, quizId)))
      .limit(1);

    const q = rows[0];
    if (!q) return null;

    const isCorrect = selectedOptionId === q.correctOptionId;
    return {
      questionId: q.id,
      selectedOptionId,
      correctOptionId: q.correctOptionId,
      isCorrect,
      explanation: q.explanation ?? null,
      topicTag: q.topicTag ?? null,
    };
  } catch (error) {
    throwDbError('Failed to check quiz question', error);
  }
}

export async function getQuizQuestionHint(
  quizId: string,
  questionId: string,
  hintType: 'clue' | 'eliminate',
  alreadyEliminated: string[],
) {
  try {
    const rows = await db
      .select()
      .from(quizQuestions)
      .where(and(eq(quizQuestions.id, questionId), eq(quizQuestions.quizId, quizId)))
      .limit(1);

    const q = rows[0];
    if (!q) return null;

    if (hintType === 'eliminate') {
      const eliminatedOptionId = selectOptionToEliminate(
        q.options,
        q.correctOptionId,
        alreadyEliminated,
      );
      return {
        questionId: q.id,
        hintText: eliminatedOptionId
          ? 'Satu pilihan yang kurang tepat telah disingkirkan untuk membantu Anda fokus.'
          : 'Tersisa dua pilihan terbaik — silakan pilih yang paling masuk akal.',
        eliminatedOptionId,
      };
    }

    return {
      questionId: q.id,
      hintText: buildBeginnerHintText(
        q.topicTag ?? null,
        q.questionText,
        Boolean(q.codeSnippet),
      ),
      eliminatedOptionId: null,
    };
  } catch (error) {
    throwDbError('Failed to fetch quiz hint', error);
  }
}

export async function submitQuizForUser(userId: string, quizId: string, answers: Record<string, string>) {
  try {
    const gradedPackage = await gradeQuizById(quizId, answers);
    if (!gradedPackage) return null;

    const { graded } = gradedPackage;

    await db.insert(quizAttempts).values({
      userId,
      quizId,
      score: graded.score,
      passed: graded.passed,
      xpEarned: graded.xpEarned,
      answersSnapshot: graded.answersSnapshot.map((a) => ({
        questionId: a.questionId,
        selectedOptionId: a.selectedOptionId,
        correctOptionId: a.correctOptionId,
        isCorrect: a.isCorrect,
      })),
    });

    const questBonus = await advanceDailyQuests(userId, {
      pass_quiz: graded.passed ? 1 : 0,
      earn_xp: graded.xpEarned,
    });

    const totalXpEarned = graded.xpEarned + questBonus.questBonusXp;
    const totalCoinsEarned = graded.coinsEarned + questBonus.questBonusCoins;

    const statsRows = await db
      .select()
      .from(userGamification)
      .where(eq(userGamification.userId, userId))
      .limit(1);
    const stats = statsRows[0];

    const streak = calculateUpdatedStreak(
      stats?.lastActivityDate ?? null,
      stats?.currentStreak ?? 0,
      stats?.longestStreak ?? 0,
      todayStr(),
    );
    const newXp = (stats?.xp ?? 0) + totalXpEarned;
    const newLevel = calculateLevel(newXp);
    const newCoins = (stats?.coins ?? 100) + totalCoinsEarned;

    await db
      .update(userGamification)
      .set({
        xp: newXp,
        level: newLevel,
        coins: newCoins,
        currentStreak: streak.currentStreak,
        longestStreak: streak.longestStreak,
        lastActivityDate: streak.lastActivityDate,
        updatedAt: new Date(),
      })
      .where(eq(userGamification.userId, userId));

    const unlockedBadges = await awardEligibleBadges(userId, newXp, streak.longestStreak, graded.score);

    return {
      ...graded,
      questBonusXp: questBonus.questBonusXp,
      questBonusCoins: questBonus.questBonusCoins,
      unlockedBadges,
    };
  } catch (error) {
    throwDbError('Failed to submit quiz attempt', error);
  }
}

export async function linkStudentByParentCode(parentId: string, parentLinkCode: string) {
  try {
    const normalizedCode = parentLinkCode.trim().toUpperCase();
    const studentRows = await db
      .select()
      .from(profiles)
      .where(eq(profiles.parentLinkCode, normalizedCode))
      .limit(1);

    const student = studentRows[0];
    if (!student) {
      return { status: 'not_found' as const };
    }
    if (student.id === parentId) {
      return { status: 'self_link' as const };
    }

    await db
      .insert(parentStudentLinks)
      .values({
        parentId,
        studentId: student.id,
        verified: true,
      })
      .onConflictDoNothing();

    return { status: 'linked' as const, studentName: student.fullName };
  } catch (error) {
    throwDbError('Failed to link student profile', error);
  }
}

export async function getLinkedStudentsForParent(parentId: string) {
  try {
    const links = await db
      .select({
        studentId: profiles.id,
        fullName: profiles.fullName,
        email: profiles.email,
        parentLinkCode: profiles.parentLinkCode,
        xp: userGamification.xp,
        level: userGamification.level,
        currentStreak: userGamification.currentStreak,
      })
      .from(parentStudentLinks)
      .innerJoin(profiles, eq(parentStudentLinks.studentId, profiles.id))
      .leftJoin(userGamification, eq(profiles.id, userGamification.userId))
      .where(eq(parentStudentLinks.parentId, parentId));

    const enriched = await Promise.all(
      links.map(async (student) => {
        const [completedCountRows, recentQuizRows] = await Promise.all([
          db
            .select({ count: sql<number>`count(*)::int` })
            .from(lessonProgress)
            .where(and(eq(lessonProgress.userId, student.studentId), eq(lessonProgress.completed, true))),
          db
            .select({
              id: quizAttempts.id,
              quizTitle: quizzes.title,
              score: quizAttempts.score,
              passed: quizAttempts.passed,
              completedAt: quizAttempts.completedAt,
            })
            .from(quizAttempts)
            .leftJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
            .where(eq(quizAttempts.userId, student.studentId))
            .orderBy(desc(quizAttempts.completedAt))
            .limit(5),
        ]);

        return {
          ...student,
          completedLessonsCount: completedCountRows[0]?.count ?? 0,
          recentQuizzes: recentQuizRows,
        };
      }),
    );

    return enriched;
  } catch (error) {
    throwDbError('Failed to fetch linked students', error);
  }
}

export async function getSampleStudentReport() {
  try {
    const rows = await db
      .select({
        studentId: profiles.id,
        fullName: profiles.fullName,
        email: profiles.email,
        parentLinkCode: profiles.parentLinkCode,
        xp: userGamification.xp,
        level: userGamification.level,
        currentStreak: userGamification.currentStreak,
      })
      .from(profiles)
      .leftJoin(userGamification, eq(profiles.id, userGamification.userId))
      .where(eq(profiles.parentLinkCode, 'IONRAKA1'))
      .limit(1);

    const student = rows[0];
    if (!student) return null;

    const [completedCountRows, recentQuizRows] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(lessonProgress)
        .where(and(eq(lessonProgress.userId, student.studentId), eq(lessonProgress.completed, true))),
      db
        .select({
          id: quizAttempts.id,
          quizTitle: quizzes.title,
          score: quizAttempts.score,
          passed: quizAttempts.passed,
          completedAt: quizAttempts.completedAt,
        })
        .from(quizAttempts)
        .leftJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
        .where(eq(quizAttempts.userId, student.studentId))
        .orderBy(desc(quizAttempts.completedAt))
        .limit(5),
    ]);

    return {
      ...student,
      completedLessonsCount: completedCountRows[0]?.count ?? 0,
      recentQuizzes: recentQuizRows,
    };
  } catch (error) {
    throwDbError('Failed to fetch sample student preview', error);
  }
}

export async function createCourseWithLesson(params: {
  createdBy: string;
  title: string;
  description: string;
  category: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  isPremium: boolean;
  lessonTitle: string;
  lessonSummary: string;
  estimatedMinutes: number;
  xpReward: number;
}) {
  try {
    const insertedCourses = await db
      .insert(courses)
      .values({
        title: params.title,
        description: params.description,
        category: params.category,
        difficulty: params.difficulty,
        isPremium: params.isPremium,
        createdBy: params.createdBy,
        published: true,
      })
      .returning();

    const course = insertedCourses[0];

    const insertedLessons = await db
      .insert(lessons)
      .values({
        courseId: course.id,
        title: params.lessonTitle,
        summaryContent: params.lessonSummary,
        type: 'interactive_module',
        orderIndex: 1,
        xpReward: params.xpReward,
        estimatedMinutes: params.estimatedMinutes,
      })
      .returning();

    return { course, lesson: insertedLessons[0] };
  } catch (error) {
    throwDbError('Failed to create course module', error);
  }
}

export async function upgradeUserSubscription(
  userId: string,
  plan: 'free' | 'premium_b2c' | 'enterprise_b2b',
) {
  try {
    const amountIdr = plan === 'premium_b2c' ? '149000.00' : plan === 'enterprise_b2b' ? '4500000.00' : '0.00';
    const validUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

    await db.insert(subscriptionsHistory).values({
      userId,
      plan,
      amountIdr,
      status: 'paid',
      validUntil,
    });

    const updated = await db
      .update(profiles)
      .set({ subscription: plan, updatedAt: new Date() })
      .where(eq(profiles.id, userId))
      .returning();

    return updated[0];
  } catch (error) {
    throwDbError('Failed to update subscription tier', error);
  }
}
