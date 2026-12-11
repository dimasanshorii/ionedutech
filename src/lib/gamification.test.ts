import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBeginnerHintText,
  calculateLevel,
  calculateLevelProgress,
  calculateUpdatedStreak,
  computeMaxAnswerStreak,
  evaluateBadgeUnlocks,
  gradeQuizSubmission,
  selectOptionToEliminate,
  summarizeTopicMastery,
  type BadgeRule,
} from './gamification';

test('calculateLevel derives level from 500 XP thresholds', () => {
  assert.equal(calculateLevel(0), 1);
  assert.equal(calculateLevel(499), 1);
  assert.equal(calculateLevel(500), 2);
  assert.equal(calculateLevel(1420), 3);
});

test('calculateLevelProgress computes current level progress percentage', () => {
  const progress = calculateLevelProgress(750);
  assert.equal(progress.level, 2);
  assert.equal(progress.currentLevelFloorXp, 500);
  assert.equal(progress.nextLevelXp, 1000);
  assert.equal(progress.xpIntoLevel, 250);
  assert.equal(progress.progressPercent, 50);
});

test('calculateUpdatedStreak increments on consecutive day and resets after gap', () => {
  const sameDay = calculateUpdatedStreak('2026-12-11', 4, 5, '2026-12-11');
  assert.equal(sameDay.currentStreak, 4);
  assert.equal(sameDay.longestStreak, 5);

  const nextDay = calculateUpdatedStreak('2026-12-10', 4, 4, '2026-12-11');
  assert.equal(nextDay.currentStreak, 5);
  assert.equal(nextDay.longestStreak, 5);

  const broken = calculateUpdatedStreak('2026-12-08', 6, 8, '2026-12-11');
  assert.equal(broken.currentStreak, 1);
  assert.equal(broken.longestStreak, 8);
});

test('gradeQuizSubmission computes score, pass flag, XP, and coins accurately', () => {
  const questions = [
    { id: 'q1', correctOptionId: 'b', explanation: 'Filter keeps 2', topicTag: 'Array' },
    { id: 'q2', correctOptionId: 'a', explanation: 'Const blocks reassign', topicTag: 'Scope' },
    { id: 'q3', correctOptionId: 'c', explanation: 'Sum is 20', topicTag: 'Loop' },
    { id: 'q4', correctOptionId: 'd', explanation: 'Strict eq', topicTag: 'Types' },
  ];

  const passResult = gradeQuizSubmission(
    questions,
    { q1: 'b', q2: 'a', q3: 'c', q4: 'a' },
    70,
    100,
  );
  assert.equal(passResult.score, 75);
  assert.equal(passResult.passed, true);
  assert.equal(passResult.correctCount, 3);
  assert.equal(passResult.xpEarned, 100);
  assert.equal(passResult.coinsEarned, 8);

  const failResult = gradeQuizSubmission(
    questions,
    { q1: 'a', q2: 'b', q3: 'c', q4: 'a' },
    70,
    100,
  );
  assert.equal(failResult.score, 25);
  assert.equal(failResult.passed, false);
  assert.equal(failResult.xpEarned, 15);
});

test('evaluateBadgeUnlocks unlocks eligible badges without duplicating existing ones', () => {
  const allBadges: BadgeRule[] = [
    {
      id: 'b1',
      code: 'FIRST_CODE',
      name: 'Hello World!',
      description: 'First coding challenge',
      iconName: 'Code2',
      xpRequirement: 50,
      streakRequirement: 1,
    },
    {
      id: 'b2',
      code: 'STREAK_7',
      name: 'Coder Konsisten',
      description: '7 day streak',
      iconName: 'Flame',
      xpRequirement: 300,
      streakRequirement: 7,
    },
    {
      id: 'b3',
      code: 'BUG_HUNTER',
      name: 'Bug Hunter Pro',
      description: 'Score 100',
      iconName: 'Trophy',
      xpRequirement: 500,
      streakRequirement: 1,
    },
  ];

  const unlocked = evaluateBadgeUnlocks({
    xp: 550,
    longestStreak: 7,
    quizScore: 100,
    earnedBadgeCodes: ['FIRST_CODE'],
    allBadges,
  });

  assert.deepEqual(
    unlocked.map((b) => b.code),
    ['STREAK_7', 'BUG_HUNTER'],
  );
});

test('selectOptionToEliminate removes a wrong choice while keeping at least 2 options', () => {
  const options = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const firstElim = selectOptionToEliminate(options, 'c', []);
  assert.equal(firstElim, 'a');

  const secondElim = selectOptionToEliminate(options, 'c', ['a']);
  assert.equal(secondElim, 'b');

  // Only 2 options remain ('c' and 'd'), so it refuses to eliminate further
  const thirdElim = selectOptionToEliminate(options, 'c', ['a', 'b']);
  assert.equal(thirdElim, null);
});

test('computeMaxAnswerStreak and summarizeTopicMastery compute quiz insights accurately', () => {
  assert.equal(
    computeMaxAnswerStreak(['q1', 'q2', 'q3', 'q4'], {
      q1: true,
      q2: true,
      q3: false,
      q4: true,
    }),
    2,
  );

  const summary = summarizeTopicMastery([
    {
      questionId: 'q1',
      selectedOptionId: 'a',
      correctOptionId: 'a',
      isCorrect: true,
      explanation: null,
      topicTag: 'Array',
    },
    {
      questionId: 'q2',
      selectedOptionId: 'b',
      correctOptionId: 'c',
      isCorrect: false,
      explanation: null,
      topicTag: 'Array',
    },
    {
      questionId: 'q3',
      selectedOptionId: 'd',
      correctOptionId: 'd',
      isCorrect: true,
      explanation: null,
      topicTag: 'Scope',
    },
  ]);

  assert.deepEqual(summary, [
    { topic: 'Array', correct: 1, total: 2, percent: 50 },
    { topic: 'Scope', correct: 1, total: 1, percent: 100 },
  ]);

  assert.ok(buildBeginnerHintText('SQL', 'Query data', false).includes('Excel'));
});
