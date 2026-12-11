import {
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', [
  'student',
  'teacher',
  'parent',
  'school_admin',
  'partner',
  'super_admin',
]);

export const subscriptionTierEnum = pgEnum('subscription_tier', [
  'free',
  'premium_b2c',
  'enterprise_b2b',
]);

export const contentTypeEnum = pgEnum('content_type', [
  'article',
  'video',
  'interactive_module',
]);

export const difficultyLevelEnum = pgEnum('difficulty_level', [
  'beginner',
  'intermediate',
  'advanced',
]);

export interface QuizOption {
  id: string;
  label: string;
}

export interface QuizAnswerSnapshot {
  questionId: string;
  selectedOptionId: string;
  correctOptionId: string;
  isCorrect: boolean;
}

export const institutions = pgTable('institutions', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(), // 'school' | 'university' | 'company_partner'
  npsnOrCode: text('npsn_or_code').unique(),
  address: text('address'),
  subscriptionStatus: subscriptionTierEnum('subscription_status').default('enterprise_b2b'),
  maxSeats: integer('max_seats').default(500),
  validUntil: timestamp('valid_until', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

export const profiles = pgTable('profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  firebaseUid: text('firebase_uid').unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  avatarUrl: text('avatar_url'),
  role: userRoleEnum('role').default('student').notNull(),
  institutionId: uuid('institution_id').references(() => institutions.id, { onDelete: 'set null' }),
  subscription: subscriptionTierEnum('subscription').default('free').notNull(),
  interests: text('interests').array().default([]),
  parentLinkCode: text('parent_link_code').unique(),
  referralCode: text('referral_code').unique(),
  referredBy: uuid('referred_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const parentStudentLinks = pgTable(
  'parent_student_links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    parentId: uuid('parent_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    verified: boolean('verified').default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [unique('parent_student_unique').on(t.parentId, t.studentId)],
);

export const userGamification = pgTable('user_gamification', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  xp: integer('xp').default(0).notNull(),
  level: integer('level').default(1).notNull(),
  coins: integer('coins').default(100).notNull(),
  currentStreak: integer('current_streak').default(0).notNull(),
  longestStreak: integer('longest_streak').default(0).notNull(),
  streakFreezes: integer('streak_freezes').default(1).notNull(),
  lastActivityDate: date('last_activity_date'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const badges = pgTable('badges', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  iconName: text('icon_name').notNull(),
  xpRequirement: integer('xp_requirement').default(0).notNull(),
  streakRequirement: integer('streak_requirement').default(0).notNull(),
});

export const userBadges = pgTable(
  'user_badges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    badgeId: uuid('badge_id')
      .notNull()
      .references(() => badges.id, { onDelete: 'cascade' }),
    earnedAt: timestamp('earned_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [unique('user_badge_unique').on(t.userId, t.badgeId)],
);

export const dailyQuests = pgTable('daily_quests', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  targetCount: integer('target_count').notNull(),
  questType: text('quest_type').notNull(), // 'complete_lesson' | 'pass_quiz' | 'earn_xp'
  xpReward: integer('xp_reward').default(50).notNull(),
  coinReward: integer('coin_reward').default(20).notNull(),
});

export const userDailyQuests = pgTable(
  'user_daily_quests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    questId: uuid('quest_id')
      .notNull()
      .references(() => dailyQuests.id, { onDelete: 'cascade' }),
    progress: integer('progress').default(0).notNull(),
    isCompleted: boolean('is_completed').default(false).notNull(),
    questDate: date('quest_date').defaultNow().notNull(),
  },
  (t) => [unique('user_quest_date_unique').on(t.userId, t.questId, t.questDate)],
);

export const courses = pgTable('courses', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  category: text('category').notNull(),
  thumbnailUrl: text('thumbnail_url'),
  difficulty: difficultyLevelEnum('difficulty').default('beginner').notNull(),
  isPremium: boolean('is_premium').default(false).notNull(),
  createdBy: uuid('created_by').references(() => profiles.id, { onDelete: 'set null' }),
  institutionId: uuid('institution_id').references(() => institutions.id, { onDelete: 'cascade' }),
  published: boolean('published').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

export const lessons = pgTable('lessons', {
  id: uuid('id').defaultRandom().primaryKey(),
  courseId: uuid('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  summaryContent: text('summary_content').notNull(),
  videoUrl: text('video_url'),
  type: contentTypeEnum('type').default('article').notNull(),
  orderIndex: integer('order_index').notNull(),
  xpReward: integer('xp_reward').default(30).notNull(),
  estimatedMinutes: integer('estimated_minutes').default(10).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

export const lessonProgress = pgTable(
  'lesson_progress',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    lessonId: uuid('lesson_id')
      .notNull()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    completed: boolean('completed').default(false).notNull(),
    timeSpentSeconds: integer('time_spent_seconds').default(0).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [unique('user_lesson_unique').on(t.userId, t.lessonId)],
);

export const quizzes = pgTable('quizzes', {
  id: uuid('id').defaultRandom().primaryKey(),
  courseId: uuid('course_id').references(() => courses.id, { onDelete: 'cascade' }),
  lessonId: uuid('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  timeLimitSeconds: integer('time_limit_seconds').default(600).notNull(),
  passingScore: integer('passing_score').default(70).notNull(),
  xpReward: integer('xp_reward').default(100).notNull(),
  isPremium: boolean('is_premium').default(false).notNull(),
  createdBy: uuid('created_by').references(() => profiles.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

export const quizQuestions = pgTable('quiz_questions', {
  id: uuid('id').defaultRandom().primaryKey(),
  quizId: uuid('quiz_id')
    .notNull()
    .references(() => quizzes.id, { onDelete: 'cascade' }),
  questionText: text('question_text').notNull(),
  codeSnippet: text('code_snippet'),
  options: jsonb('options').$type<QuizOption[]>().notNull(),
  correctOptionId: text('correct_option_id').notNull(),
  explanation: text('explanation'),
  topicTag: text('topic_tag'),
});

export const quizAttempts = pgTable('quiz_attempts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  quizId: uuid('quiz_id').references(() => quizzes.id, { onDelete: 'set null' }),
  score: integer('score').notNull(),
  passed: boolean('passed').notNull(),
  xpEarned: integer('xp_earned').default(0).notNull(),
  answersSnapshot: jsonb('answers_snapshot').$type<QuizAnswerSnapshot[]>(),
  completedAt: timestamp('completed_at', { withTimezone: true }).defaultNow(),
});

export const webinars = pgTable('webinars', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  speaker: text('speaker').notNull(),
  scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
  meetingLink: text('meeting_link'),
  isDemoProduct: boolean('is_demo_product').default(false).notNull(),
});

export const subscriptionsHistory = pgTable('subscriptions_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => profiles.id, { onDelete: 'cascade' }),
  institutionId: uuid('institution_id').references(() => institutions.id, { onDelete: 'cascade' }),
  plan: subscriptionTierEnum('plan').notNull(),
  amountIdr: numeric('amount_idr', { precision: 12, scale: 2 }).notNull(),
  status: text('status').default('paid').notNull(), // 'pending' | 'paid' | 'expired'
  validFrom: timestamp('valid_from', { withTimezone: true }).defaultNow(),
  validUntil: timestamp('valid_until', { withTimezone: true }).notNull(),
});
