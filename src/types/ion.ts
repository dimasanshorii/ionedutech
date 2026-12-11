export type UserRole = 'student' | 'teacher' | 'parent' | 'school_admin' | 'partner' | 'super_admin';
export type SubscriptionTier = 'free' | 'premium_b2c' | 'enterprise_b2b';
export type ContentType = 'article' | 'video' | 'interactive_module';
export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface Course {
  id: string;
  title: string;
  description: string | null;
  category: string;
  thumbnailUrl: string | null;
  difficulty: DifficultyLevel;
  isPremium: boolean;
  published: boolean;
}

export interface Lesson {
  id: string;
  courseId: string;
  title: string;
  summaryContent: string;
  videoUrl: string | null;
  type: ContentType;
  orderIndex: number;
  xpReward: number;
  estimatedMinutes: number;
}

export interface Quiz {
  id: string;
  courseId: string | null;
  lessonId: string | null;
  title: string;
  timeLimitSeconds: number;
  passingScore: number;
  xpReward: number;
  isPremium: boolean;
}

export interface QuizOption {
  id: string;
  label: string;
}

export interface QuizQuestion {
  id: string;
  quizId: string;
  questionText: string;
  codeSnippet: string | null;
  options: QuizOption[];
  topicTag: string | null;
}

export interface Badge {
  id: string;
  code: string;
  name: string;
  description: string;
  iconName: string;
  xpRequirement: number;
  streakRequirement: number;
}

export interface EarnedBadge {
  badgeId: string;
  code: string;
  name: string;
  description: string;
  iconName: string;
  earnedAt: string | null;
}

export interface DailyQuest {
  id: string;
  title: string;
  targetCount: number;
  questType: string;
  xpReward: number;
  coinReward: number;
  progress?: number;
  isCompleted?: boolean;
}

export interface Webinar {
  id: string;
  title: string;
  speaker: string;
  scheduledAt: string;
  meetingLink: string | null;
  isDemoProduct: boolean;
}

export interface Institution {
  id: string;
  name: string;
  type: string;
  npsnOrCode: string | null;
  address: string | null;
  subscriptionStatus: SubscriptionTier | null;
  maxSeats: number | null;
  validUntil: string | null;
}

export interface LeaderboardEntry {
  id: string;
  fullName: string;
  role: UserRole;
  subscription: SubscriptionTier;
  institutionName: string | null;
  xp: number;
  level: number;
  coins: number;
  currentStreak: number;
  longestStreak: number;
}

export interface LinkedStudentReport {
  studentId: string;
  fullName: string;
  email: string;
  parentLinkCode: string | null;
  xp: number | null;
  level: number | null;
  currentStreak: number | null;
  completedLessonsCount: number;
  recentQuizzes: {
    id: string;
    quizTitle: string | null;
    score: number;
    passed: boolean;
    completedAt: string | null;
  }[];
}

export interface UserProfile {
  id: string;
  firebaseUid: string | null;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
  institutionId: string | null;
  subscription: SubscriptionTier;
  interests: string[] | null;
  parentLinkCode: string | null;
  referralCode: string | null;
}

export interface UserGamificationStats {
  userId: string;
  xp: number;
  level: number;
  coins: number;
  currentStreak: number;
  longestStreak: number;
  streakFreezes: number;
  lastActivityDate: string | null;
}

export interface UserAccountSnapshot {
  profile: UserProfile;
  gamification: UserGamificationStats;
  earnedBadges: EarnedBadge[];
  lessonProgress: {
    id: string;
    lessonId: string;
    completed: boolean;
    timeSpentSeconds: number;
    completedAt: string | null;
  }[];
  quizAttempts: {
    id: string;
    quizId: string | null;
    quizTitle: string | null;
    score: number;
    passed: boolean;
    xpEarned: number;
    completedAt: string | null;
  }[];
  dailyQuests: DailyQuest[];
  linkedStudents: LinkedStudentReport[];
}

export interface QuizGradeResult {
  score: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  xpEarned: number;
  coinsEarned: number;
  questBonusXp?: number;
  questBonusCoins?: number;
  unlockedBadges?: Badge[];
  answersSnapshot: {
    questionId: string;
    selectedOptionId: string;
    correctOptionId: string;
    isCorrect: boolean;
    explanation: string | null;
    topicTag: string | null;
  }[];
}

export interface BootstrapPayload {
  courses: Course[];
  lessons: Lesson[];
  quizzes: Quiz[];
  questions: QuizQuestion[];
  badges: Badge[];
  dailyQuests: DailyQuest[];
  webinars: Webinar[];
  institutions: Institution[];
  leaderboard: LeaderboardEntry[];
  sampleStudent: LinkedStudentReport | null;
}
