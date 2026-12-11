import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSupabaseEnvValuesPresent,
  mapCourseRow,
  mapLeaderboardRows,
  mapQuizQuestionRow,
} from './supabaseMappers.ts';

test('isSupabaseEnvValuesPresent detects valid vs missing/placeholder env values', () => {
  assert.equal(isSupabaseEnvValuesPresent('', ''), false);
  assert.equal(isSupabaseEnvValuesPresent('MY_SUPABASE_URL', 'anon-key'), false);
  assert.equal(isSupabaseEnvValuesPresent('not-a-url', 'anon-key'), false);
  assert.equal(
    isSupabaseEnvValuesPresent('https://xyzcompany.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'),
    true,
  );
});

test('mapCourseRow maps snake_case Supabase columns to camelCase Course', () => {
  const course = mapCourseRow({
    id: 'c-1',
    title: 'Dasar Logika',
    description: 'Belajar dari nol',
    category: 'Pemrograman',
    thumbnail_url: null,
    difficulty: 'beginner',
    is_premium: true,
    published: true,
  });

  assert.equal(course.id, 'c-1');
  assert.equal(course.isPremium, true);
  assert.equal(course.published, true);
  assert.equal(course.difficulty, 'beginner');
});

test('mapQuizQuestionRow separates public question fields from secret answer key', () => {
  const mapped = mapQuizQuestionRow({
    id: 'q-1',
    quiz_id: 'quiz-1',
    question_text: 'Apa hasil 2 + 2?',
    code_snippet: 'const x = 2 + 2;',
    options: [
      { id: 'a', label: '3' },
      { id: 'b', label: '4' },
    ],
    correct_option_id: 'b',
    explanation: '2 ditambah 2 sama dengan 4.',
    topic_tag: 'Aritmatika',
  });

  assert.equal(mapped.publicQuestion.id, 'q-1');
  assert.equal('correctOptionId' in mapped.publicQuestion, false);
  assert.equal(mapped.publicQuestion.options.length, 2);
  assert.equal(mapped.secretAnswer.correctOptionId, 'b');
  assert.equal(mapped.secretAnswer.explanation, '2 ditambah 2 sama dengan 4.');
});

test('mapLeaderboardRows maps nested Supabase profiles & institutions relations', () => {
  const entries = mapLeaderboardRows([
    {
      user_id: 'u-1',
      xp: 650,
      level: 2,
      coins: 140,
      current_streak: 4,
      longest_streak: 5,
      profiles: {
        id: 'u-1',
        full_name: 'Raka Pratama',
        role: 'student',
        subscription: 'free',
        institutions: { name: 'SMAN 1 Nusantara' },
      },
    },
  ]);

  assert.equal(entries.length, 1);
  assert.equal(entries[0].fullName, 'Raka Pratama');
  assert.equal(entries[0].institutionName, 'SMAN 1 Nusantara');
  assert.equal(entries[0].xp, 650);
  assert.equal(entries[0].currentStreak, 4);
});
