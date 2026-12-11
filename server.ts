import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  checkQuizQuestionAnswer,
  completeLessonForUser,
  createCourseWithLesson,
  getLeaderboardData,
  getOrCreateProfileForFirebaseUser,
  getPublicBootstrapData,
  getQuizQuestionHint,
  getSampleStudentReport,
  getUserAccountSnapshot,
  gradeQuizById,
  linkStudentByParentCode,
  submitQuizForUser,
  updateUserProfile,
  upgradeUserSubscription,
} from './src/db/queries.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Public read-only catalog, leaderboard, and institutional overview
app.get('/api/bootstrap', async (_req, res) => {
  try {
    const [bootstrap, leaderboard, sampleStudent] = await Promise.all([
      getPublicBootstrapData(),
      getLeaderboardData(),
      getSampleStudentReport(),
    ]);
    res.json({ ...bootstrap, leaderboard, sampleStudent });
  } catch (error) {
    console.error('Bootstrap error:', error);
    const message = error instanceof Error ? error.message : 'Failed to load platform data';
    res.status(500).json({ error: message });
  }
});

app.get('/api/leaderboard', async (_req, res) => {
  try {
    const leaderboard = await getLeaderboardData();
    res.json({ leaderboard });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch leaderboard';
    res.status(500).json({ error: message });
  }
});

// Guest quiz preview grading (does not mutate DB)
app.post('/api/quizzes/:quizId/preview-grade', async (req, res) => {
  try {
    const { quizId } = req.params;
    const answers = req.body?.answers;
    if (!answers || typeof answers !== 'object') {
      res.status(400).json({ error: 'Answers map is required' });
      return;
    }

    const result = await gradeQuizById(quizId, answers as Record<string, string>);
    if (!result) {
      res.status(404).json({ error: 'Quiz not found' });
      return;
    }

    res.json({ result: result.graded, persisted: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to grade quiz';
    res.status(500).json({ error: message });
  }
});

// Instant single-question feedback for interactive quiz play
app.post('/api/quizzes/:quizId/check-question', async (req, res) => {
  try {
    const { quizId } = req.params;
    const { questionId, selectedOptionId } = req.body ?? {};
    if (typeof questionId !== 'string' || typeof selectedOptionId !== 'string' || !selectedOptionId) {
      res.status(400).json({ error: 'Pilih salah satu jawaban terlebih dahulu.' });
      return;
    }

    const checked = await checkQuizQuestionAnswer(quizId, questionId, selectedOptionId);
    if (!checked) {
      res.status(404).json({ error: 'Soal tidak ditemukan.' });
      return;
    }

    res.json(checked);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to check answer';
    res.status(500).json({ error: message });
  }
});

// Beginner study clue or 50/50 option elimination helper
app.post('/api/quizzes/:quizId/hint', async (req, res) => {
  try {
    const { quizId } = req.params;
    const { questionId, hintType, alreadyEliminated } = req.body ?? {};
    if (typeof questionId !== 'string') {
      res.status(400).json({ error: 'questionId wajib diisi.' });
      return;
    }
    const mode = hintType === 'eliminate' ? 'eliminate' : 'clue';
    const eliminatedList = Array.isArray(alreadyEliminated)
      ? alreadyEliminated.filter((id): id is string => typeof id === 'string')
      : [];

    const hint = await getQuizQuestionHint(quizId, questionId, mode, eliminatedList);
    if (!hint) {
      res.status(404).json({ error: 'Soal tidak ditemukan.' });
      return;
    }

    res.json(hint);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate hint';
    res.status(500).json({ error: message });
  }
});

// Authenticated user account sync & snapshot
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email;
    if (!email) {
      res.status(400).json({ error: 'Authenticated account must include an email address' });
      return;
    }
    const profile = await getOrCreateProfileForFirebaseUser({
      firebaseUid: uid,
      email,
      fullName: typeof req.user!.name === 'string' ? req.user!.name : undefined,
      avatarUrl: typeof req.user!.picture === 'string' ? req.user!.picture : undefined,
    });
    const snapshot = await getUserAccountSnapshot(profile.id);
    res.json(snapshot);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load account';
    res.status(500).json({ error: message });
  }
});

const ALLOWED_SELF_ROLES = new Set(['student', 'teacher', 'parent', 'school_admin', 'partner']);

app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = req.user!.email;
    if (!email) {
      res.status(400).json({ error: 'Authenticated account must include an email address' });
      return;
    }
    const profile = await getOrCreateProfileForFirebaseUser({
      firebaseUid: req.user!.uid,
      email,
    });

    const { fullName, role, interests, institutionId } = req.body ?? {};
    if (role !== undefined && !ALLOWED_SELF_ROLES.has(role)) {
      res.status(400).json({ error: 'Invalid role selection' });
      return;
    }
    if (fullName !== undefined && (typeof fullName !== 'string' || fullName.trim().length < 2)) {
      res.status(400).json({ error: 'Full name must be at least 2 characters' });
      return;
    }

    const updated = await updateUserProfile(profile.id, {
      fullName: typeof fullName === 'string' ? fullName.trim() : undefined,
      role,
      interests: Array.isArray(interests) ? interests.filter((i): i is string => typeof i === 'string') : undefined,
      institutionId: institutionId === null || typeof institutionId === 'string' ? institutionId : undefined,
    });

    res.json({ profile: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update profile';
    res.status(500).json({ error: message });
  }
});

app.post('/api/lessons/:lessonId/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = req.user!.email;
    if (!email) {
      res.status(400).json({ error: 'Email required' });
      return;
    }
    const profile = await getOrCreateProfileForFirebaseUser({
      firebaseUid: req.user!.uid,
      email,
    });

    const timeSpentSeconds =
      typeof req.body?.timeSpentSeconds === 'number' && req.body.timeSpentSeconds >= 0
        ? Math.min(36000, Math.round(req.body.timeSpentSeconds))
        : 60;

    const completion = await completeLessonForUser(profile.id, req.params.lessonId, timeSpentSeconds);
    if (!completion) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }

    const snapshot = await getUserAccountSnapshot(profile.id);
    const leaderboard = await getLeaderboardData();
    res.json({ completion, snapshot, leaderboard });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to complete lesson';
    res.status(500).json({ error: message });
  }
});

app.post('/api/quizzes/:quizId/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = req.user!.email;
    if (!email) {
      res.status(400).json({ error: 'Email required' });
      return;
    }
    const answers = req.body?.answers;
    if (!answers || typeof answers !== 'object') {
      res.status(400).json({ error: 'Answers map is required' });
      return;
    }

    const profile = await getOrCreateProfileForFirebaseUser({
      firebaseUid: req.user!.uid,
      email,
    });

    const result = await submitQuizForUser(profile.id, req.params.quizId, answers as Record<string, string>);
    if (!result) {
      res.status(404).json({ error: 'Quiz not found' });
      return;
    }

    const snapshot = await getUserAccountSnapshot(profile.id);
    const leaderboard = await getLeaderboardData();
    res.json({ result, persisted: true, snapshot, leaderboard });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to submit quiz';
    res.status(500).json({ error: message });
  }
});

app.post('/api/parent/link', requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = req.user!.email;
    if (!email) {
      res.status(400).json({ error: 'Email required' });
      return;
    }
    const code = req.body?.parentLinkCode;
    if (typeof code !== 'string' || code.trim().length < 4) {
      res.status(400).json({ error: 'Masukkan kode tautan orang tua yang valid.' });
      return;
    }

    const profile = await getOrCreateProfileForFirebaseUser({
      firebaseUid: req.user!.uid,
      email,
    });

    const linkResult = await linkStudentByParentCode(profile.id, code);
    if (linkResult.status === 'not_found') {
      res.status(404).json({ error: 'Kode siswa tidak ditemukan. Periksa kembali kode siswa.' });
      return;
    }
    if (linkResult.status === 'self_link') {
      res.status(400).json({ error: 'Anda tidak dapat menautkan akun sendiri.' });
      return;
    }

    const snapshot = await getUserAccountSnapshot(profile.id);
    res.json({ linkedStudentName: linkResult.studentName, snapshot });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to link student';
    res.status(500).json({ error: message });
  }
});

app.post('/api/courses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = req.user!.email;
    if (!email) {
      res.status(400).json({ error: 'Email required' });
      return;
    }
    const profile = await getOrCreateProfileForFirebaseUser({
      firebaseUid: req.user!.uid,
      email,
    });

    if (!['teacher', 'school_admin', 'partner', 'super_admin'].includes(profile.role)) {
      res.status(403).json({ error: 'Hanya peran Guru, Admin Sekolah, atau Mitra yang dapat menerbitkan kursus.' });
      return;
    }

    const { title, description, category, difficulty, isPremium, lessonTitle, lessonSummary, estimatedMinutes, xpReward } =
      req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 3 || typeof lessonTitle !== 'string' || lessonTitle.trim().length < 3) {
      res.status(400).json({ error: 'Judul kursus dan judul modul pertama wajib diisi.' });
      return;
    }

    const allowedDiff = ['beginner', 'intermediate', 'advanced'].includes(difficulty) ? difficulty : 'beginner';
    const created = await createCourseWithLesson({
      createdBy: profile.id,
      title: title.trim(),
      description: typeof description === 'string' ? description.trim() : '',
      category: typeof category === 'string' && category.trim() ? category.trim() : 'Pemrograman',
      difficulty: allowedDiff,
      isPremium: Boolean(isPremium),
      lessonTitle: lessonTitle.trim(),
      lessonSummary: typeof lessonSummary === 'string' && lessonSummary.trim() ? lessonSummary.trim() : 'Materi pembelajaran interaktif.',
      estimatedMinutes: typeof estimatedMinutes === 'number' && estimatedMinutes > 0 ? Math.min(120, estimatedMinutes) : 15,
      xpReward: typeof xpReward === 'number' && xpReward > 0 ? Math.min(300, xpReward) : 40,
    });

    const bootstrap = await getPublicBootstrapData();
    res.status(201).json({ created, bootstrap });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create course';
    res.status(500).json({ error: message });
  }
});

app.post('/api/subscriptions/upgrade', requireAuth, async (req: AuthRequest, res) => {
  try {
    const email = req.user!.email;
    if (!email) {
      res.status(400).json({ error: 'Email required' });
      return;
    }
    const plan = req.body?.plan;
    if (!['free', 'premium_b2c', 'enterprise_b2b'].includes(plan)) {
      res.status(400).json({ error: 'Paket langganan tidak valid.' });
      return;
    }

    const profile = await getOrCreateProfileForFirebaseUser({
      firebaseUid: req.user!.uid,
      email,
    });

    const updatedProfile = await upgradeUserSubscription(profile.id, plan);
    const snapshot = await getUserAccountSnapshot(profile.id);
    res.json({ profile: updatedProfile, snapshot });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to upgrade subscription';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`ION Edutech server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
