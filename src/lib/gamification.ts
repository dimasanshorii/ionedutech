export interface BadgeRule {
  id: string;
  code: string;
  name: string;
  description: string;
  iconName: string;
  xpRequirement: number;
  streakRequirement: number;
}

export interface QuizQuestionInput {
  id: string;
  correctOptionId: string;
  explanation?: string | null;
  topicTag?: string | null;
}

export interface QuizAnswerResult {
  questionId: string;
  selectedOptionId: string;
  correctOptionId: string;
  isCorrect: boolean;
  explanation: string | null;
  topicTag: string | null;
}

export interface GradedQuizResult {
  score: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  xpEarned: number;
  coinsEarned: number;
  answersSnapshot: QuizAnswerResult[];
}

export function calculateLevel(xp: number): number {
  const safeXp = Math.max(0, Math.floor(xp));
  return Math.floor(safeXp / 500) + 1;
}

export function calculateLevelProgress(xp: number): {
  level: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  progressPercent: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = calculateLevel(safeXp);
  const currentLevelFloorXp = (level - 1) * 500;
  const nextLevelXp = level * 500;
  const xpIntoLevel = safeXp - currentLevelFloorXp;
  const progressPercent = Math.min(100, Math.round((xpIntoLevel / 500) * 100));
  return {
    level,
    currentLevelFloorXp,
    nextLevelXp,
    xpIntoLevel,
    progressPercent,
  };
}

export function getPreviousDateStr(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function calculateUpdatedStreak(
  lastActivityDate: string | null,
  currentStreak: number,
  longestStreak: number,
  todayDateStr: string,
): {
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string;
} {
  const yesterdayStr = getPreviousDateStr(todayDateStr);
  let nextStreak: number;

  if (!lastActivityDate) {
    nextStreak = 1;
  } else if (lastActivityDate === todayDateStr) {
    nextStreak = Math.max(1, currentStreak);
  } else if (lastActivityDate === yesterdayStr) {
    nextStreak = Math.max(0, currentStreak) + 1;
  } else {
    nextStreak = 1;
  }

  return {
    currentStreak: nextStreak,
    longestStreak: Math.max(longestStreak, nextStreak),
    lastActivityDate: todayDateStr,
  };
}

export function gradeQuizSubmission(
  questions: QuizQuestionInput[],
  answers: Record<string, string>,
  passingScore: number,
  xpReward: number,
): GradedQuizResult {
  if (questions.length === 0) {
    return {
      score: 0,
      passed: false,
      correctCount: 0,
      totalQuestions: 0,
      xpEarned: 0,
      coinsEarned: 0,
      answersSnapshot: [],
    };
  }

  let correctCount = 0;
  const answersSnapshot: QuizAnswerResult[] = questions.map((q) => {
    const selectedOptionId = answers[q.id] ?? '';
    const isCorrect = selectedOptionId === q.correctOptionId;
    if (isCorrect) {
      correctCount += 1;
    }
    return {
      questionId: q.id,
      selectedOptionId,
      correctOptionId: q.correctOptionId,
      isCorrect,
      explanation: q.explanation ?? null,
      topicTag: q.topicTag ?? null,
    };
  });

  const score = Math.round((correctCount / questions.length) * 100);
  const passed = score >= passingScore;
  const xpEarned = passed ? xpReward : Math.max(15, Math.round((xpReward * score) / 200));
  const coinsEarned = Math.max(1, Math.round(score / 10));

  return {
    score,
    passed,
    correctCount,
    totalQuestions: questions.length,
    xpEarned,
    coinsEarned,
    answersSnapshot,
  };
}

export function evaluateBadgeUnlocks(params: {
  xp: number;
  longestStreak: number;
  quizScore?: number;
  earnedBadgeCodes: string[];
  allBadges: BadgeRule[];
}): BadgeRule[] {
  const earnedSet = new Set(params.earnedBadgeCodes);
  return params.allBadges.filter((badge) => {
    if (earnedSet.has(badge.code)) return false;
    if (badge.code === 'BUG_HUNTER') {
      return (params.quizScore ?? 0) === 100 && params.xp >= badge.xpRequirement;
    }
    return (
      params.xp >= badge.xpRequirement &&
      params.longestStreak >= badge.streakRequirement
    );
  });
}

export function generateDeterministicCode(seed: string, length: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let out = '';
  for (let i = 0; i < length; i += 1) {
    hash = Math.imul(hash ^ (i + 31), 16777619) >>> 0;
    out += chars[hash % chars.length];
  }
  return out;
}

export function selectOptionToEliminate(
  options: { id: string }[],
  correctOptionId: string,
  alreadyEliminated: string[] = [],
): string | null {
  const eliminatedSet = new Set(alreadyEliminated);
  const remainingCount = options.filter((o) => !eliminatedSet.has(o.id)).length;
  if (remainingCount <= 2) {
    return null;
  }
  const wrongCandidates = options.filter(
    (o) => o.id !== correctOptionId && !eliminatedSet.has(o.id),
  );
  if (wrongCandidates.length === 0) {
    return null;
  }
  return wrongCandidates[0].id;
}

export function buildBeginnerHintText(
  topicTag: string | null,
  questionText: string,
  hasCodeSnippet: boolean,
): string {
  const tag = (topicTag ?? '').toLowerCase();
  const q = questionText.toLowerCase();

  if (tag.includes('array') || tag.includes('list') || q.includes('filter') || q.includes('map')) {
    return 'Petunjuk: Perhatikan apakah perintahnya menyaring sebagian isi daftar (filter/if) atau mengubah setiap item satu per satu.';
  }
  if (tag.includes('scope') || tag.includes('const') || tag.includes('var') || q.includes('const')) {
    return 'Petunjuk: Ingat aturan wadah data — kata kunci "const" menjaga nilai tetap terkunci agar tidak tertimpa secara tidak sengaja.';
  }
  if (tag.includes('loop') || tag.includes('for') || q.includes('perulangan') || q.includes('sum')) {
    return 'Petunjuk: Telusuri langkah pengulangannya dari angka awal sampai angka batas akhir, lalu hitung nilai akhirnya pelan-pelan.';
  }
  if (tag.includes('sql') || tag.includes('database') || tag.includes('orm') || q.includes('select')) {
    return 'Petunjuk: Bayangkan tabel seperti lembar Excel — perintah SELECT memilih kolom, sedangkan WHERE menyaring baris yang sesuai syarat.';
  }
  if (tag.includes('react') || tag.includes('state') || tag.includes('component') || q.includes('hook')) {
    return 'Petunjuk: Dalam antarmuka web modern, komponen memperbarui tampilan layar secara otomatis setiap kali nilai state berubah.';
  }
  if (hasCodeSnippet) {
    return 'Petunjuk: Baca potongan contoh dari baris atas ke bawah satu per satu, ikuti perubahan nilainya seperti membaca resep langkah demi langkah.';
  }
  return 'Petunjuk: Eliminasi dulu pilihan yang terdengar bertentangan dengan logika dasar, lalu fokus pada pernyataan yang paling masuk akal.';
}

export function computeMaxAnswerStreak(
  orderedQuestionIds: string[],
  checkedResults: Record<string, boolean>,
): number {
  let current = 0;
  let best = 0;
  for (const id of orderedQuestionIds) {
    if (checkedResults[id] === true) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }
  return best;
}

export interface TopicMasteryItem {
  topic: string;
  correct: number;
  total: number;
  percent: number;
}

export function summarizeTopicMastery(answersSnapshot: QuizAnswerResult[]): TopicMasteryItem[] {
  const map = new Map<string, { correct: number; total: number }>();
  for (const item of answersSnapshot) {
    const topic = item.topicTag?.trim() || 'Logika Umum';
    const prev = map.get(topic) ?? { correct: 0, total: 0 };
    prev.total += 1;
    if (item.isCorrect) prev.correct += 1;
    map.set(topic, prev);
  }
  return Array.from(map.entries()).map(([topic, counts]) => ({
    topic,
    correct: counts.correct,
    total: counts.total,
    percent: counts.total > 0 ? Math.round((counts.correct / counts.total) * 100) : 0,
  }));
}
