import type {
  Badge,
  ContentType,
  Course,
  DailyQuest,
  DifficultyLevel,
  EarnedBadge,
  Institution,
  LeaderboardEntry,
  Lesson,
  Quiz,
  QuizOption,
  QuizQuestion,
  SubscriptionTier,
  UserGamificationStats,
  UserProfile,
  UserRole,
  Webinar,
} from '../types/ion.ts';

export interface SecretQuestionAnswer {
  id: string;
  quizId: string;
  questionText: string;
  codeSnippet: string | null;
  options: QuizOption[];
  correctOptionId: string;
  explanation: string | null;
  topicTag: string | null;
}

export function isSupabaseEnvValuesPresent(url?: string, anonKey?: string): boolean {
  const cleanUrl = (url ?? '').trim();
  const cleanKey = (anonKey ?? '').trim();
  if (!cleanUrl || !cleanKey) return false;
  if (cleanUrl.startsWith('MY_') || cleanKey.startsWith('MY_')) return false;
  return cleanUrl.startsWith('https://') || cleanUrl.startsWith('http://');
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asBool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function parseQuizOptions(raw: unknown): QuizOption[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: asString(item.id),
      label: asString(item.label),
    }))
    .filter((item) => item.id.length > 0);
}

export function mapCourseRow(row: Record<string, unknown>): Course {
  return {
    id: asString(row.id),
    title: asString(row.title),
    description: asNullableString(row.description),
    category: asString(row.category, 'Pemrograman'),
    thumbnailUrl: asNullableString(row.thumbnail_url ?? row.thumbnailUrl),
    difficulty: (asString(row.difficulty, 'beginner') as DifficultyLevel),
    isPremium: asBool(row.is_premium ?? row.isPremium, false),
    published: asBool(row.published, true),
  };
}

export function mapLessonRow(row: Record<string, unknown>): Lesson {
  return {
    id: asString(row.id),
    courseId: asString(row.course_id ?? row.courseId),
    title: asString(row.title),
    summaryContent: asString(row.summary_content ?? row.summaryContent),
    videoUrl: asNullableString(row.video_url ?? row.videoUrl),
    type: (asString(row.type, 'article') as ContentType),
    orderIndex: asNumber(row.order_index ?? row.orderIndex, 1),
    xpReward: asNumber(row.xp_reward ?? row.xpReward, 30),
    estimatedMinutes: asNumber(row.estimated_minutes ?? row.estimatedMinutes, 10),
  };
}

export function mapQuizRow(row: Record<string, unknown>): Quiz {
  return {
    id: asString(row.id),
    courseId: asNullableString(row.course_id ?? row.courseId),
    lessonId: asNullableString(row.lesson_id ?? row.lessonId),
    title: asString(row.title),
    timeLimitSeconds: asNumber(row.time_limit_seconds ?? row.timeLimitSeconds, 600),
    passingScore: asNumber(row.passing_score ?? row.passingScore, 70),
    xpReward: asNumber(row.xp_reward ?? row.xpReward, 100),
    isPremium: asBool(row.is_premium ?? row.isPremium, false),
  };
}

export function mapQuizQuestionRow(row: Record<string, unknown>): {
  publicQuestion: QuizQuestion;
  secretAnswer: SecretQuestionAnswer;
} {
  const options = parseQuizOptions(row.options);
  const publicQuestion: QuizQuestion = {
    id: asString(row.id),
    quizId: asString(row.quiz_id ?? row.quizId),
    questionText: asString(row.question_text ?? row.questionText),
    codeSnippet: asNullableString(row.code_snippet ?? row.codeSnippet),
    options,
    topicTag: asNullableString(row.topic_tag ?? row.topicTag),
  };

  const secretAnswer: SecretQuestionAnswer = {
    ...publicQuestion,
    correctOptionId: asString(row.correct_option_id ?? row.correctOptionId),
    explanation: asNullableString(row.explanation),
  };

  return { publicQuestion, secretAnswer };
}

export function mapBadgeRow(row: Record<string, unknown>): Badge {
  return {
    id: asString(row.id),
    code: asString(row.code),
    name: asString(row.name),
    description: asString(row.description),
    iconName: asString(row.icon_name ?? row.iconName, 'Award'),
    xpRequirement: asNumber(row.xp_requirement ?? row.xpRequirement, 0),
    streakRequirement: asNumber(row.streak_requirement ?? row.streakRequirement, 0),
  };
}

export function mapDailyQuestRow(row: Record<string, unknown>): DailyQuest {
  return {
    id: asString(row.id),
    title: asString(row.title),
    targetCount: asNumber(row.target_count ?? row.targetCount, 1),
    questType: asString(row.quest_type ?? row.questType, 'complete_lesson'),
    xpReward: asNumber(row.xp_reward ?? row.xpReward, 50),
    coinReward: asNumber(row.coin_reward ?? row.coinReward, 20),
  };
}

export function mapWebinarRow(row: Record<string, unknown>): Webinar {
  return {
    id: asString(row.id),
    title: asString(row.title),
    speaker: asString(row.speaker),
    scheduledAt: asString(row.scheduled_at ?? row.scheduledAt),
    meetingLink: asNullableString(row.meeting_link ?? row.meetingLink),
    isDemoProduct: asBool(row.is_demo_product ?? row.isDemoProduct, false),
  };
}

export function mapInstitutionRow(row: Record<string, unknown>): Institution {
  return {
    id: asString(row.id),
    name: asString(row.name),
    type: asString(row.type, 'school'),
    npsnOrCode: asNullableString(row.npsn_or_code ?? row.npsnOrCode),
    address: asNullableString(row.address),
    subscriptionStatus: (asNullableString(row.subscription_status ?? row.subscriptionStatus) as SubscriptionTier | null),
    maxSeats: row.max_seats != null ? asNumber(row.max_seats) : null,
    validUntil: asNullableString(row.valid_until ?? row.validUntil),
  };
}

export function mapProfileRow(row: Record<string, unknown>): UserProfile {
  return {
    id: asString(row.id),
    firebaseUid: asNullableString(row.firebase_uid ?? row.firebaseUid),
    fullName: asString(row.full_name ?? row.fullName, 'Pengguna ION'),
    email: asString(row.email),
    avatarUrl: asNullableString(row.avatar_url ?? row.avatarUrl),
    role: (asString(row.role, 'student') as UserRole),
    institutionId: asNullableString(row.institution_id ?? row.institutionId),
    subscription: (asString(row.subscription, 'free') as SubscriptionTier),
    interests: Array.isArray(row.interests) ? (row.interests as string[]) : [],
    parentLinkCode: asNullableString(row.parent_link_code ?? row.parentLinkCode),
    referralCode: asNullableString(row.referral_code ?? row.referralCode),
  };
}

export function mapGamificationRow(
  row: Record<string, unknown> | null | undefined,
  fallbackUserId: string,
): UserGamificationStats {
  if (!row) {
    return {
      userId: fallbackUserId,
      xp: 50,
      level: 1,
      coins: 100,
      currentStreak: 1,
      longestStreak: 1,
      streakFreezes: 1,
      lastActivityDate: new Date().toISOString().slice(0, 10),
    };
  }
  return {
    userId: asString(row.user_id ?? row.userId, fallbackUserId),
    xp: asNumber(row.xp, 0),
    level: asNumber(row.level, 1),
    coins: asNumber(row.coins, 100),
    currentStreak: asNumber(row.current_streak ?? row.currentStreak, 0),
    longestStreak: asNumber(row.longest_streak ?? row.longestStreak, 0),
    streakFreezes: asNumber(row.streak_freezes ?? row.streakFreezes, 1),
    lastActivityDate: asNullableString(row.last_activity_date ?? row.lastActivityDate),
  };
}

export function mapEarnedBadgeRow(row: Record<string, unknown>): EarnedBadge | null {
  const badgeRel = Array.isArray(row.badges) ? row.badges[0] : row.badges;
  if (!badgeRel || typeof badgeRel !== 'object') return null;
  const b = badgeRel as Record<string, unknown>;
  return {
    badgeId: asString(b.id ?? row.badge_id),
    code: asString(b.code),
    name: asString(b.name),
    description: asString(b.description),
    iconName: asString(b.icon_name ?? b.iconName, 'Award'),
    earnedAt: asNullableString(row.earned_at ?? row.earnedAt),
  };
}

export function mapLeaderboardRows(rows: Record<string, unknown>[]): LeaderboardEntry[] {
  return rows
    .map((row) => {
      const profRel = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      if (!profRel || typeof profRel !== 'object') return null;
      const p = profRel as Record<string, unknown>;
      const instRel = Array.isArray(p.institutions) ? p.institutions[0] : p.institutions;
      const institutionName =
        instRel && typeof instRel === 'object'
          ? asNullableString((instRel as Record<string, unknown>).name)
          : null;

      return {
        id: asString(p.id ?? row.user_id),
        fullName: asString(p.full_name ?? p.fullName, 'Pelajar ION'),
        role: (asString(p.role, 'student') as UserRole),
        subscription: (asString(p.subscription, 'free') as SubscriptionTier),
        institutionName,
        xp: asNumber(row.xp, 0),
        level: asNumber(row.level, 1),
        coins: asNumber(row.coins, 100),
        currentStreak: asNumber(row.current_streak ?? row.currentStreak, 0),
        longestStreak: asNumber(row.longest_streak ?? row.longestStreak, 0),
      };
    })
    .filter((entry): entry is LeaderboardEntry => Boolean(entry && entry.id));
}
