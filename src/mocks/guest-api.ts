import {
  dummyTasks,
  dummyLearningsSummary,
  dummyDashboardData,
  dummyWorkoutsData,
  dummyGithubProfile,
  dummyGithubRepos,
  dummyLeetcodeStats,
  dummyLeetcodeProfile,
  dummyNutritionHistory,
  dummyLearningLogs,
  dummyPursuits,
  dummyCalendarItems,
  dummyLendingRecords,
  dummySliceRepayments,
  dummyStravaActivities,
  dummyStravaStats,
} from '../mocks/dummy-data';
import type { LearningPursuit, PursuitStep, PursuitStepInput } from '@/types/learnings';
import {
  addStepInPursuit,
  deleteStepInPursuit,
  findStepById,
  patchStepInPursuit,
  stepsFromInputs,
  toggleStepInPursuit,
} from '@/features/learnings/pursuit-tree';
import { resolveGuestFinance } from './guest-finance';
import { resolveGuestGoals } from './guest-goals';
import { resolveGuestProgram } from './guest-program';
import { resolveGuestConnections } from './guest-connections';
import { resolveGuestShopping } from './guest-shopping';
import { resolveGuestWishlist } from './guest-wishlist';
import { resolveGuestYear } from './guest-year';

let calendarItems = [...dummyCalendarItems];
let lendingRecords = [...dummyLendingRecords];

// ── Guest nutrition analysis fixtures ──────────────────────────────────────
// Meal quality rotates through both formats the API can return (words and
// letter grades) so the UI's grade normalization is exercised in guest mode.
const GUEST_MEAL_QUALITIES = ['excellent', 'good', 'fair', 'A', 'B', 'C', 'poor'];

// The first meal of each guest day carries a full AI-analysis payload so the
// food-detail page (Items, glycaemic load, AI Insights) is demo-able as a guest.
const guestRichAnalysis = (carbsGrams: number, fatGrams: number) => ({
  total_summary: {
    carbs_g: carbsGrams,
    fats_g: fatGrams,
    fiber_g: 6.5,
    sugar_g: 9.2,
    sodium_mg: 310,
  },
  meal_items: [
    {
      name: 'Rolled oats (cooked in milk)',
      serving_size: '1 bowl (240 g)',
      confidence: 'high',
      calories: 220, protein: 9, carbs: 34, fat: 5, fiber: 4, sugar: 6, sodium: 105,
      clinical_item_flags: ['PROTECTIVE: Beta-glucan fiber supports a stable glucose response'],
    },
    {
      name: 'Mixed berries',
      serving_size: '80 g',
      confidence: 'high',
      calories: 45, protein: 1, carbs: 10, fat: 0, fiber: 3, sugar: 7, sodium: 1,
      clinical_item_flags: ['PROTECTIVE: Polyphenol-rich, low-glycaemic fruit'],
    },
    {
      name: 'Honey drizzle',
      serving_size: '1 tbsp (21 g)',
      confidence: 'medium',
      calories: 64, protein: 0, carbs: 17, fat: 0, fiber: 0, sugar: 17, sodium: 1,
      clinical_item_flags: ['MODERATE_RISK: Free sugars — keep to one serving'],
    },
  ],
  recomposition_assessment: {
    meal_quality: 'good',
    letter_grade: 'B',
    overall_score: 78,
    fitness_alignment:
      'Protein-forward start that supports your recomposition target — pairing it with a scoop of whey or soy isolate would push the meal to the 30 g protein sweet spot.',
    strengths: [
      'High satiety-per-calorie ratio from oat beta-glucan',
      'Morning protein spread supports muscle protein synthesis',
    ],
    concerns: ['Free sugar from honey uses up most of the day\'s added-sugar budget'],
    improvements: [
      'Swap honey for cinnamon to cut ~17 g of sugar',
      'Add a scoop of whey or soy isolate to reach 30 g protein',
    ],
  },
  acne_impact_assessment: {
    medical_analysis: [
      {
        condition: 'Acne / dermal inflammation',
        risk: 'moderate',
        findings: ['Dairy (milk) can elevate IGF-1 signalling in acne-prone individuals'],
        recommendations: ['Consider almond or oat milk during breakout weeks'],
      },
      {
        condition: 'Insulin sensitivity',
        risk: 'low',
        findings: ['Low overall glycaemic load with fiber buffering'],
        recommendations: [],
      },
    ],
    glycaemic_assessment: {
      total_meal_glycaemic_load: 14,
      gl_classification: 'Medium (GL 10–19)',
      insulin_impact_summary:
        'Moderate insulin response expected; oat fiber and berry polyphenols blunt the post-prandial spike.',
    },
  },
});

const enrichGuestMeal = (meal: { carbsGrams: number; fatGrams: number }, mealIndex: number, dayIndex: number) => ({
  mealQuality: GUEST_MEAL_QUALITIES[(dayIndex + mealIndex) % GUEST_MEAL_QUALITIES.length],
  ...(mealIndex === 0 ? guestRichAnalysis(meal.carbsGrams, meal.fatGrams) : {}),
});

// GPA-shaped points per grading, mirroring the backend's MealGrades ramp.
const GUEST_QUALITY_POINTS: Record<string, number> = {
  excellent: 4, good: 3, fair: 2, poor: 1, A: 4, B: 3, C: 2, D: 1,
};

interface GuestMealQuality {
  mealsLogged: number;
  gradedMeals: number;
  averagePoints: number | null;
  letter: string | null;
}

/** The nutrition summary's per-day grade aggregate for one guest day. */
const guestMealQuality = (mealCount: number, dayIndex: number): GuestMealQuality => {
  const points: number[] = [];
  for (let mealIndex = 0; mealIndex < mealCount; mealIndex++) {
    const grading = GUEST_MEAL_QUALITIES[(dayIndex + mealIndex) % GUEST_MEAL_QUALITIES.length];
    const value = GUEST_QUALITY_POINTS[grading];
    if (value) points.push(value);
  }
  if (points.length === 0) {
    return { mealsLogged: mealCount, gradedMeals: 0, averagePoints: null, letter: null };
  }
  const average = points.reduce((sum, p) => sum + p, 0) / points.length;
  return {
    mealsLogged: mealCount,
    gradedMeals: points.length,
    averagePoints: Math.round(average * 100) / 100,
    letter: ['D', 'D', 'C', 'B', 'A'][Math.round(average)] ?? null,
  };
};


// ── Mind tab (guest, in-memory) ────────────────────────────────────────────
interface GuestWorryPrediction {
  fearedOutcome?: string | null;
  predictedProbability?: number | null;
  outcome?: string | null;
  severity?: string | null;
  recordedAt?: string | null;
}

interface GuestMindEntry {
  id: string;
  type: string;
  text: string | null;
  reframedText?: string | null;
  distortionTag?: string | null;
  status: string;
  linkedTaskId?: string | null;
  valueTag?: string | null;
  pinned?: boolean;
  lane?: string | null;
  textSealed?: boolean;
  prediction?: GuestWorryPrediction | null;
  intrusive?: { category?: string | null; intensity?: number | null; urgeWaitedSeconds?: number | null; urgeFaded?: boolean | null } | null;
  spiral?: { solvableIn24h?: boolean | null; returnedToTaskId?: string | null; durationSeconds?: number | null } | null;
  reviewDate?: string | null;
  wasParked?: boolean;
  note?: string | null;
  outcome?: string | null;
  date: string;
  createdAt: string;
  resolvedAt?: string | null;
}

/** Mirrors MindService.redactSealed — guest mode must hide sealed text too, or the
 *  guarantee is only true when a backend happens to be running. */
const guestRedact = (e: GuestMindEntry): GuestMindEntry =>
  e.textSealed ? { ...e, text: null } : e;

// Local-date formatting (mirrors mindIsoDate) so "today" and date math stay consistent
// regardless of timezone — using toISOString() here would shift the date and mis-resurface parked worries.
const guestIso = (d: Date = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
const guestToday = guestIso();

// Date.now() alone collides when several entries are created in the same millisecond —
// which the one-tap notice, the urge timer and the spiral log all make easy to do. A
// duplicate id surfaces as React's "two children with the same key" warning and mangles
// list reconciliation, so make the counter part of the id.
let guestMindSeq = 0;
const guestMindId = () => `mind-guest-${Date.now()}-${++guestMindSeq}`;
const guestAddDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return guestIso(d);
};

// ── Home route (guest, in-memory) ──────────────────────────────────────────
// Six seeded nights (today left unlogged so "Add last night" is demo-able).
// Sleep, focus, and mood are deliberately correlated so the insights digest
// has real patterns to find in guest mode.
interface GuestSleepEntry {
  id: string;
  date: string;
  bedtime: string;
  wakeTime: string;
  durationMinutes: number;
  quality?: number | null;
  note?: string | null;
  source: string;
}

const guestSleepDuration = (bedtime: string, wakeTime: string): number => {
  const [bh, bm] = String(bedtime || '23:00').split(':').map(Number);
  const [wh, wm] = String(wakeTime || '07:00').split(':').map(Number);
  let minutes = wh * 60 + wm - (bh * 60 + bm);
  if (minutes <= 0) minutes += 24 * 60;
  return minutes;
};

const guestSleepSeed: Array<[number, string, string, number]> = [
  [-6, '23:45', '07:15', 4],
  [-5, '01:30', '07:00', 2],
  [-4, '23:15', '06:45', 4],
  [-3, '00:45', '06:30', 3],
  [-2, '23:30', '07:20', 5],
  [-1, '01:15', '07:45', 3],
];

let guestSleepEntries: GuestSleepEntry[] = guestSleepSeed.map(([offset, bedtime, wakeTime, quality], i) => ({
  id: `sleep-guest-seed-${i}`,
  date: guestAddDays(guestToday, offset),
  bedtime,
  wakeTime,
  durationMinutes: guestSleepDuration(bedtime, wakeTime),
  quality,
  note: null,
  source: 'manual',
}));

const guestMoodSeed: Array<[number, number]> = [[-6, 4], [-5, 2], [-4, 4], [-3, 3], [-2, 5], [-1, 3]];
const guestMoodLogs = guestMoodSeed.map(([offset, moodScore]) => ({
  id: `daily-log-guest-${offset}`,
  date: guestAddDays(guestToday, offset),
  moodScore,
  moodNote: null,
}));

const guestFocusSeed: Array<[number, number, number]> = [
  [-6, 120, 3],
  [-5, 35, 1],
  [-4, 95, 2],
  [-3, 45, 1],
  [-2, 140, 3],
  [-1, 60, 2],
  [0, 25, 1],
];
// Mutable: retroactive logs and calendar imports fold into this in guest mode.
// Only the last 7 days are seeded, so the 14-day window shows a real coverage
// gap — which is exactly what the focus-log card exists to surface.
const guestFocusHistory = guestFocusSeed.map(([offset, totalMinutes, sessions]) => ({
  date: guestAddDays(guestToday, offset),
  totalMinutes,
  sessions,
  timerMinutes: totalMinutes,
  manualMinutes: 0,
  calendarMinutes: 0,
}));

/** Timed calendar blocks offered as focus, mirroring the real suggestion shape. */
let guestFocusSuggestions = [
  { occurrenceId: 'occ-guest-1', date: guestAddDays(guestToday, -1), title: 'Deep work — payments refactor', startTime: '10:00', endTime: '12:00', minutes: 120, category: 'WORK', origin: 'GOOGLE' as const },
  { occurrenceId: 'occ-guest-2', date: guestAddDays(guestToday, -2), title: 'Design review', startTime: '15:00', endTime: '16:00', minutes: 60, category: 'WORK', origin: 'GOOGLE' as const },
  { occurrenceId: 'occ-guest-3', date: guestAddDays(guestToday, -3), title: 'Spring Boot reading', startTime: '19:30', endTime: '20:45', minutes: 75, category: 'LEARNING', origin: 'LOCAL' as const },
];

/** Fold minutes into the guest day bucket, creating the day when it is new. */
function guestAddFocus(date: string, minutes: number, kind: 'manualMinutes' | 'calendarMinutes') {
  const existing = guestFocusHistory.find(f => f.date === date);
  if (existing) {
    existing.totalMinutes += minutes;
    existing.sessions += 1;
    existing[kind] += minutes;
    return;
  }
  guestFocusHistory.push({
    date,
    totalMinutes: minutes,
    sessions: 1,
    timerMinutes: 0,
    manualMinutes: kind === 'manualMinutes' ? minutes : 0,
    calendarMinutes: kind === 'calendarMinutes' ? minutes : 0,
  });
}

let mindEntries: GuestMindEntry[] = [
  { id: 'mg-1', type: 'THOUGHT', text: "I'll never be good enough for a senior role.", status: 'OPEN', date: guestToday, createdAt: new Date().toISOString() },
  { id: 'mg-2', type: 'THOUGHT', text: 'Everyone at standup could tell I was nervous.', status: 'OPEN', date: guestToday, createdAt: new Date().toISOString() },
  { id: 'mg-3', type: 'THOUGHT', text: 'What if the calendar sync breaks in production?', status: 'CONVERTED', linkedTaskId: 'demo-task-1', date: guestToday, createdAt: new Date().toISOString(), resolvedAt: new Date().toISOString() },
  { id: 'mg-4', type: 'THOUGHT', text: 'I wasted the whole weekend.', reframedText: 'I rested — and rest is part of the work. I still logged two learnings.', distortionTag: 'All-or-nothing', status: 'RESOLVED', date: guestToday, createdAt: new Date().toISOString(), resolvedAt: new Date().toISOString() },
  { id: 'mg-5', type: 'THOUGHT', text: 'Am I falling behind my peers?', status: 'PARKED', reviewDate: guestAddDays(guestToday, 3), wasParked: true, date: guestToday, createdAt: new Date().toISOString() },
  { id: 'mg-6', type: 'THOUGHT', text: 'Did I say something wrong in that review comment?', status: 'PARKED', reviewDate: guestAddDays(guestToday, 1), wasParked: true, date: guestToday, createdAt: new Date().toISOString() },
  { id: 'mg-7', type: 'WIN', text: 'Fixed the recurrence bug everyone was avoiding.', status: 'OPEN', pinned: true, date: guestToday, createdAt: new Date().toISOString() },
  { id: 'mg-8', type: 'WIN', text: 'Ran 5k without stopping.', status: 'OPEN', date: guestToday, createdAt: new Date().toISOString() },
  { id: 'mg-9', type: 'GRATITUDE', text: 'A teammate covered for me without being asked.', status: 'OPEN', date: guestToday, createdAt: new Date().toISOString() },
  // Two weeks of Home anchors (INTENTION), so the anchor card's track has a
  // history to draw: a few landed, some partial, one miss, and gaps.
  ...([
    [0, 'Ship the Zustand store migration', null],
    [1, 'Finish the calendar sync tests', 'ACHIEVED'],
    [2, 'Draft the pursuits workspace spec', 'PARTIAL'],
    [3, 'Review the meal-analysis prompt', 'ACHIEVED'],
    [5, 'Clear the Google webhook backlog', 'MISSED'],
    [6, 'Run 5k before work', 'ACHIEVED'],
    [7, 'Write the dark-mode rollout notes', 'ACHIEVED'],
    [9, 'Refactor the recurrence engine', 'PARTIAL'],
    [10, 'Plan next week around the deadline', 'ACHIEVED'],
    [12, 'Read two chapters of DDIA', null],
  ] as const).map(([daysAgo, text, outcome], i): GuestMindEntry => ({
    id: `mg-anchor-${i}`,
    type: 'INTENTION',
    text,
    status: 'OPEN',
    outcome,
    date: guestAddDays(guestToday, -daysAgo),
    createdAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
  })),
];

export interface GuestRequest {
  /** Absolute request URL, including the query string. */
  url: string;
  /** Upper-case HTTP method. */
  method: string;
  /** Serialized JSON request body, when there is one. */
  body?: string;
}

export interface GuestResponse {
  status: number;
  body: unknown;
}

/**
 * Serves a request from the in-memory guest dataset. Returns `null` for requests that
 * must still reach the real network (the auth flow).
 */
export function resolveGuestRequest(request: GuestRequest): GuestResponse | null {
  const urlStr = request.url;
  const urlObj = new URL(urlStr, window.location.origin || 'http://localhost');

  if (urlStr.includes('/api/v1/auth/')) {
    return null;
  }

  const respondWith = (body: unknown): GuestResponse => ({ status: 200, body });

  // Finance ledger, budget, bills and the spending summary live in their own resolver.
  const finance = resolveGuestFinance(urlObj, (request.method || 'GET').toUpperCase(), request.body);
  if (finance) return finance;

  // Goals board, goals and check-ins (the GoalProgress rules, ported).
  const goalsResponse = resolveGuestGoals(urlObj, (request.method || 'GET').toUpperCase(), request.body);
  if (goalsResponse) return goalsResponse;

  // The shopping list (ShoppingListService's rules, ported).
  const shoppingResponse = resolveGuestShopping(urlObj, (request.method || 'GET').toUpperCase(), request.body);
  if (shoppingResponse) return shoppingResponse;
  const wishlistResponse = resolveGuestWishlist(urlObj, (request.method || 'GET').toUpperCase(), request.body);
  if (wishlistResponse) return wishlistResponse;

  const connectionsResponse = resolveGuestConnections(urlObj, (request.method || 'GET').toUpperCase());
  if (connectionsResponse) return connectionsResponse;

  // My Year: plan, races, hellos, Spanish (YearService's rules, ported).
  const yearResponse = resolveGuestYear(urlObj, (request.method || 'GET').toUpperCase(), request.body);
  if (yearResponse) return yearResponse;

  // The Lighthouse's program (ProgramController's storage rules, ported).
  const programResponse = resolveGuestProgram(urlObj, (request.method || 'GET').toUpperCase(), request.body);
  if (programResponse) return programResponse;

  // ── Notifications & Web Push ──────────────────────────────────────────
  // A guest has no account and therefore no device the backend could push to. These are
  // answered locally rather than falling through to the network, where they would 401 and
  // leave the client believing it had registered a subscription the server never stored.
  if (urlStr.includes('/api/v1/notifications')) {
    if ((request.method || 'GET').toUpperCase() === 'GET') {
      return respondWith({ data: [] });
    }
    return respondWith({ data: null });
  }

  if (urlStr.includes('/api/v1/push/')) {
    if (urlStr.includes('/push/status')) {
      return respondWith({ data: { registered: false, activeDeviceCount: 0 } });
    }
    // Deliberately a failure: guest mode must not look like alerts were switched on.
    return { status: 403, body: { data: { message: 'Alerts are not available in guest mode.' } } };
  }

  // ── Mind tab ──────────────────────────────────────────────────────────
  if (urlStr.includes('/api/v1/mind/')) {
    const method = (request.method || 'GET').toUpperCase();
    const bodyOf = () => JSON.parse(typeof request.body === 'string' ? request.body : '{}');

    if (urlStr.includes('/mind/mood')) {
      const body = bodyOf();
      return respondWith({ data: { moodScore: body.moodScore, moodNote: body.moodNote } });
    }

    if (urlStr.includes('/mind/summary')) {
      const thoughts = mindEntries.filter(e => e.type === 'THOUGHT');
      return respondWith({
        data: {
          focusMinutes: 312,
          tasksCompleted: 18,
          workouts: 4,
          learnings: 6,
          streakDays: 6,
          captured: thoughts.length,
          converted: thoughts.filter(e => e.status === 'CONVERTED').length,
          reframed: thoughts.filter(e => e.reframedText).length,
          released: thoughts.filter(e => e.status === 'RELEASED').length,
          moodScore: null,
        },
      });
    }

    if (urlStr.includes('/mind/noticed')) {
      const body = bodyOf();
      const text = (body.text || '').trim() || null;
      const entry: GuestMindEntry = {
        id: guestMindId(),
        type: 'THOUGHT',
        lane: 'INTRUSIVE',
        text,
        textSealed: !!text,
        intrusive: {
          category: (body.category || 'UNNAMED').toUpperCase(),
          intensity: body.intensity ?? null,
          urgeWaitedSeconds: body.urgeWaitedSeconds ?? null,
          urgeFaded: body.urgeFaded ?? null,
        },
        status: 'NOTICED',
        date: body.date || guestToday,
        createdAt: new Date().toISOString(),
        resolvedAt: new Date().toISOString(),
      };
      mindEntries.unshift(entry);
      return respondWith({ data: guestRedact(entry) });
    }

    if (urlStr.includes('/mind/worry-ledger')) {
      const predicted = mindEntries.filter(e => e.prediction);
      const resolved = predicted.map(e => e.prediction!).filter(pr => pr.outcome);
      const happened = resolved.filter(pr => pr.outcome === 'HAPPENED').length;
      const partly = resolved.filter(pr => pr.outcome === 'PARTLY').length;
      const probs = predicted
        .map(e => e.prediction!.predictedProbability)
        .filter((v): v is number => v != null);
      return respondWith({
        data: {
          totalPredicted: predicted.length,
          totalResolved: resolved.length,
          notHappened: resolved.filter(pr => pr.outcome === 'NOT_HAPPENED').length,
          partly,
          happened,
          meanPredictedProbability: probs.length ? probs.reduce((a, b) => a + b, 0) / probs.length : null,
          actualOccurrenceRate: resolved.length ? ((happened + partly / 2) / resolved.length) * 100 : null,
          copedBetter: resolved.filter(pr => pr.severity === 'BETTER').length,
          copedAsFeared: resolved.filter(pr => pr.severity === 'AS_FEARED').length,
          copedWorse: resolved.filter(pr => pr.severity === 'WORSE').length,
        },
      });
    }

    if (urlStr.includes('/mind/sealed')) {
      return respondWith({ data: mindEntries.filter(e => e.textSealed) });
    }

    if (urlStr.includes('/mind/spiral')) {
      const body = bodyOf();
      const entry: GuestMindEntry = {
        id: guestMindId(),
        type: 'SPIRAL',
        text: null,
        status: 'RESOLVED',
        spiral: {
          solvableIn24h: body.solvableIn24h ?? null,
          returnedToTaskId: body.returnedToTaskId ?? null,
          durationSeconds: body.durationSeconds ?? null,
        },
        date: body.date || guestToday,
        createdAt: new Date().toISOString(),
        resolvedAt: new Date().toISOString(),
      };
      mindEntries.unshift(entry);
      return respondWith({ data: entry });
    }

    if (urlStr.includes('/mind/loop-radar')) {
      const days = Number(urlObj.searchParams.get('days')) || 30;
      // Today comes from the real in-memory entries; earlier days are seeded demo
      // history, so guest mode can actually demonstrate the radar rules instead of
      // showing an empty panel. The seeded shape is deliberately mild — a real
      // tendency, not a dramatic one.
      const series = Array.from({ length: days }, (_, i) => {
        const date = guestAddDays(guestToday, -(days - 1 - i));
        const isToday = date === guestToday;
        const onDay = mindEntries.filter(e => e.date === date);
        const laneCount = (lane: string) =>
          onDay.filter(e => e.type === 'THOUGHT' && e.lane === lane).length;

        const shortSleep = i % 5 === 0 || i % 7 === 3;
        const workedOut = !shortSleep && i % 3 === 0;
        const seededLoops = shortSleep ? 4 + (i % 3) : workedOut ? 1 : 2 + (i % 2);
        // Triage rate climbs across the window — the recognition rule reads this.
        const triagedShare = i / days;

        return {
          date,
          problems: isToday ? laneCount('PROBLEM') : Math.round(seededLoops * triagedShare * 0.3),
          worries: isToday ? laneCount('WORRY') : Math.round(seededLoops * triagedShare * 0.4),
          intrusive: isToday ? laneCount('INTRUSIVE') : Math.round(seededLoops * triagedShare * 0.3),
          untriaged: isToday
            ? onDay.filter(e => e.type === 'THOUGHT' && !e.lane).length
            : Math.max(0, seededLoops - Math.round(seededLoops * triagedShare)),
          spirals: onDay.filter(e => e.type === 'SPIRAL').length,
          sleepHours: shortSleep ? 5.2 + (i % 3) * 0.2 : 7.1 + (i % 4) * 0.2,
          focusMinutes: workedOut ? 120 + (i % 4) * 20 : (i * 23) % 110,
          tasksCompleted: (i * 3) % 7,
          workouts: workedOut ? 1 : 0,
          moodScore: shortSleep ? 2 : 4,
        };
      });
      return respondWith({ data: series });
    }

    const laneMatch = urlStr.match(/\/mind\/entries\/([^/?]+)\/lane/);
    if (laneMatch) {
      const entry = mindEntries.find(e => e.id === laneMatch[1]);
      const body = bodyOf();
      if (entry) {
        entry.lane = (body.lane || '').toUpperCase();
        if (entry.lane === 'INTRUSIVE' && entry.text) entry.textSealed = true;
      }
      return respondWith({ data: entry ? guestRedact(entry) : null });
    }

    const predictionMatch = urlStr.match(/\/mind\/entries\/([^/?]+)\/prediction/);
    if (predictionMatch) {
      const entry = mindEntries.find(e => e.id === predictionMatch[1]);
      const body = bodyOf();
      if (entry) {
        entry.prediction = {
          ...(entry.prediction ?? {}),
          fearedOutcome: body.fearedOutcome ?? entry.prediction?.fearedOutcome ?? null,
          predictedProbability: body.predictedProbability ?? entry.prediction?.predictedProbability ?? null,
        };
        if (!entry.lane) entry.lane = 'WORRY';
      }
      return respondWith({ data: entry ? guestRedact(entry) : null });
    }

    const verdictMatch = urlStr.match(/\/mind\/entries\/([^/?]+)\/verdict/);
    if (verdictMatch) {
      const entry = mindEntries.find(e => e.id === verdictMatch[1]);
      const body = bodyOf();
      if (entry) {
        const outcome = (body.outcome || '').toUpperCase();
        entry.prediction = {
          ...(entry.prediction ?? {}),
          outcome,
          severity: outcome === 'NOT_HAPPENED' ? null : (body.severity || null),
          recordedAt: new Date().toISOString(),
        };
        entry.status = 'RESOLVED';
        entry.reviewDate = null;
        entry.resolvedAt = new Date().toISOString();
      }
      return respondWith({ data: entry ? guestRedact(entry) : null });
    }

    const convertMatch = urlStr.match(/\/mind\/entries\/([^/?]+)\/convert/);
    if (convertMatch) {
      const entry = mindEntries.find(e => e.id === convertMatch[1]);
      if (entry) {
        entry.status = 'CONVERTED';
        entry.linkedTaskId = `task-guest-${Date.now()}`;
        entry.resolvedAt = new Date().toISOString();
      }
      return respondWith({ data: entry ?? null });
    }

    const statusMatch = urlStr.match(/\/mind\/entries\/([^/?]+)\/status/);
    if (statusMatch) {
      const entry = mindEntries.find(e => e.id === statusMatch[1]);
      const body = bodyOf();
      if (entry) {
        entry.status = body.status;
        if (body.status === 'PARKED') {
          entry.reviewDate = body.reviewDate ?? null;
          entry.wasParked = true;
        }
        if (body.status === 'OPEN') { entry.reviewDate = null; entry.resolvedAt = null; }
        if (body.status === 'RESOLVED') {
          if (body.reframedText != null) entry.reframedText = body.reframedText;
          if (body.distortionTag != null) entry.distortionTag = body.distortionTag;
          entry.resolvedAt = new Date().toISOString();
        }
        if (body.status === 'RELEASED') entry.resolvedAt = new Date().toISOString();
        if (body.pinned != null) entry.pinned = body.pinned;
      }
      return respondWith({ data: entry ?? null });
    }

    const entryMatch = urlStr.match(/\/mind\/entries\/([^/?]+)(?:\?|$)/);
    if (entryMatch) {
      const id = entryMatch[1];
      if (method === 'DELETE') {
        mindEntries = mindEntries.filter(e => e.id !== id);
        return respondWith({ data: null });
      }
      if (method === 'PUT') {
        const body = bodyOf();
        const entry = mindEntries.find(e => e.id === id);
        if (entry) {
          entry.text = body.text ?? entry.text;
          if (body.type) entry.type = body.type;
          if (body.valueTag !== undefined) entry.valueTag = body.valueTag;
          if (body.pinned !== undefined) entry.pinned = body.pinned;
          if (body.note !== undefined) entry.note = body.note?.trim() || null;
          if (body.outcome !== undefined) entry.outcome = body.outcome ? String(body.outcome).toUpperCase() : null;
        }
        return respondWith({ data: entry ?? null });
      }
    }

    if (urlStr.includes('/mind/entries')) {
      if (method === 'POST') {
        const body = bodyOf();
        const entry: GuestMindEntry = {
          id: guestMindId(),
          type: (body.type || 'THOUGHT').toUpperCase(),
          text: (body.text || '').trim(),
          status: 'OPEN',
          valueTag: body.valueTag ?? null,
          pinned: body.pinned ?? false,
          note: body.note?.trim() || null,
          outcome: body.outcome ? String(body.outcome).toUpperCase() : null,
          date: body.date || guestToday,
          createdAt: new Date().toISOString(),
        };
        mindEntries.unshift(entry);
        return respondWith({ data: entry });
      }

      // GET — resurface any parked worry whose review date has arrived.
      mindEntries.forEach(e => {
        if (e.status === 'PARKED' && e.reviewDate && e.reviewDate <= guestToday) {
          if (e.prediction && !e.prediction.outcome) {
            // Keeps reviewDate so the verdict prompt can say when it was parked.
            e.status = 'VERDICT_DUE';
          } else {
            e.status = 'OPEN';
            e.reviewDate = null;
          }
        }
      });
      const typeParam = urlObj.searchParams.get('type');
      const statusParam = urlObj.searchParams.get('status');
      let result = [...mindEntries];
      if (typeParam) result = result.filter(e => e.type === typeParam);
      if (statusParam) result = result.filter(e => e.status === statusParam);
      return respondWith({ data: result.map(guestRedact) });
    }
  }

  // User Profile API intercept
  if (urlStr.includes('/api/v1/users/profile')) {
    const method = (request.method || 'GET').toUpperCase();
    
    let profile = JSON.parse(localStorage.getItem('guest_user_profile') || 'null');
    if (!profile) {
      profile = {
        id: 'guest-user',
        displayName: 'Guest User',
        avatarUrl: 'luffy',
        email: 'guest@example.com',
        bio: 'Exploring the dashboard in guest mode.',
        timezone: 'GMT-8',
        workingHours: '10 AM - 6 PM',
        title: 'Guest Explorer',
        status: 'Online',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        physicalMetrics: {
          age: 28,
          gender: 'MALE',
          height: 180,
          weight: 75,
        },
        activityLevel: 'MODERATELY_ACTIVE',
        fitnessGoal: 'MAINTAIN_WEIGHT',
        medicalConditions: ['Vegetarian'],
        bmi: 23.1,
        bmr: 1750,
        tdee: 2700,
        dynamicTargets: {
          calculatedCalories: 2700,
          calculatedProtein: 150,
          calculatedCarbs: 335,
          calculatedFat: 85,
        }
      };
      localStorage.setItem('guest_user_profile', JSON.stringify(profile));
    }

    if (method === 'PUT' && urlStr.includes('/protein-target')) {
      // Mirrors HealthEngineService: override (or 2 g/kg) for protein, carbs take the rest.
      const { grams } = JSON.parse(typeof request.body === 'string' ? request.body : '{}') as { grams: number | null };
      const targets = profile.dynamicTargets ?? {};
      const protein = grams ?? Math.round(2 * (profile.physicalMetrics?.weight ?? 75));
      const calories = targets.calculatedCalories ?? 2000;
      const fat = targets.calculatedFat ?? Math.round((calories * 0.25) / 9);
      profile = {
        ...profile,
        proteinTargetOverride: grams,
        targetProtein: protein,
        dynamicTargets: { ...targets, calculatedProtein: protein, calculatedCarbs: Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4)) },
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem('guest_user_profile', JSON.stringify(profile));
      return respondWith({ data: profile });
    }

    if (method === 'PUT') {
      const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
      profile = { ...profile, ...body, updatedAt: new Date().toISOString() };
      
      if (body.physicalMetrics) {
         const height = body.physicalMetrics.height || profile.physicalMetrics.height;
         const weight = body.physicalMetrics.weight || profile.physicalMetrics.weight;
         if (height && weight) {
            profile.bmi = parseFloat((weight / ((height / 100) * (height / 100))).toFixed(1));
         }
      }
      localStorage.setItem('guest_user_profile', JSON.stringify(profile));
    }

    return respondWith({ data: profile });
  }

  // Google Calendar API intercept
  if (urlStr.includes('/api/v1/google-calendar/auth/status')) {
    return respondWith({
      data: {
        connected: false,
        accounts: []
      }
    });
  }

  if (urlStr.includes('/api/v1/google-calendar/auth/url')) {
    return respondWith({
      data: {
        url: 'https://accounts.google.com/o/oauth2/v2/auth?dummy'
      }
    });
  }

  if (urlStr.includes('/api/v1/google-calendar/auth/disconnect')) {
    return respondWith({ data: { status: 'disconnected' } });
  }

  if (urlStr.includes('/api/v1/google-calendar/sync')) {
    return respondWith({ data: { status: 'synced' } });
  }

  // Google Tasks API intercept. Guests have no Google account to mirror into, so the
  // status reports "not connected" and the card renders its explanatory empty state
  // rather than erroring; the write endpoints are accepted and do nothing.
  if (urlStr.includes('/api/v1/google-tasks/status')) {
    return respondWith({
      data: {
        connected: false,
        anyEnabled: false,
        accounts: []
      }
    });
  }

  // The tasks route fires this on arrival; guests have nothing to pull, and `applied: 0`
  // tells the page not to bother re-reading its list.
  if (urlStr.includes('/api/v1/google-tasks/refresh')) {
    return respondWith({ data: { enabled: false, applied: 0, skipped: true } });
  }

  if (
    urlStr.includes('/api/v1/google-tasks/enable') ||
    urlStr.includes('/api/v1/google-tasks/disable') ||
    urlStr.includes('/api/v1/google-tasks/sync')
  ) {
    return respondWith({ data: { status: 'ok', byAccount: {} } });
  }

  // GitHub API intercept
  if (urlStr.includes('api.github.com/users/Eccentric-Harry/repos')) {
    return respondWith(dummyGithubRepos);
  }
  if (urlStr.includes('api.github.com/users/Eccentric-Harry')) {
    return respondWith(dummyGithubProfile);
  }

  // LeetCode API intercept
  if (urlStr.includes('leetcode-api-faisalshohag.vercel.app')) {
    return respondWith(dummyLeetcodeStats);
  }
  if (urlStr.includes('alfa-leetcode-api.onrender.com')) {
    return respondWith(dummyLeetcodeProfile);
  }

  // Local API intercept
  if (urlStr.includes('/api/v1/dashboard/learnings-summary')) {
    return respondWith({ data: dummyLearningsSummary });
  }
  if (urlStr.includes('/api/v1/learnings/tasks')) {
    let tasks = [...dummyTasks];
    const tasksDateParam = urlObj.searchParams.get('date');
    const tasksStartDate = urlObj.searchParams.get('startDate');
    const tasksEndDate = urlObj.searchParams.get('endDate');

    if (tasksDateParam) {
      tasks = tasks.filter(t => t.date === tasksDateParam);
    } else if (tasksStartDate && tasksEndDate) {
      tasks = tasks.filter(t => t.date >= tasksStartDate && t.date <= tasksEndDate);
    }

    return respondWith({ data: tasks });
  }
  if (urlStr.includes('/api/v1/dashboard') && !urlStr.includes('-summary')) {
    const dateParam = urlObj.searchParams.get('date');
    const targetDate = dateParam || new Date().toISOString().split('T')[0];
    const dayData = dummyNutritionHistory.find(d => d.date === targetDate) || dummyNutritionHistory[dummyNutritionHistory.length - 1];

    // Map dynamic deep data back into expected standard dashboard shape
    const mappedHealth = {
      ...dummyDashboardData.health,
      dailyFood: { calories: dayData.dailyMetrics.caloriesConsumed, calorieGoal: dayData.dailyMetrics.calorieGoal },
      circularGoals: [
        { label: 'Protein', value: dayData.dailyMetrics.macroBreakdown.protein.logged, target: dayData.dailyMetrics.macroBreakdown.protein.target, unit: 'g' },
        { label: 'Carbs', value: dayData.dailyMetrics.macroBreakdown.carbs.logged, target: dayData.dailyMetrics.macroBreakdown.carbs.target, unit: 'g' },
        { label: 'Fat', value: dayData.dailyMetrics.macroBreakdown.fat.logged, target: dayData.dailyMetrics.macroBreakdown.fat.target, unit: 'g' }
      ],
      foodEntries: dayData.additionalInfo.mealLogs.map((m, mIdx) => ({
        id: m.id,
        description: m.mealName,
        mealType: m.type,
        proteinGrams: m.proteinGrams,
        calories: m.calories,
        ...enrichGuestMeal(m, mIdx, dummyNutritionHistory.indexOf(dayData))
      })),
      deepAnalysis: dayData // Attached for deep UI components to consume
    };

    return respondWith({ data: { ...dummyDashboardData, health: mappedHealth } });
  }
  if (urlStr.includes('/api/v1/workouts/activities/stats')) {
     return respondWith({ data: dummyStravaStats });
  }
  if (urlStr.includes('/api/v1/workouts/activities')) {
     return respondWith({ data: dummyStravaActivities });
  }
  if (urlStr.includes('/api/v1/workouts/featured-embed')) {
     return respondWith({ data: { id: '18760429131', token: 'mJPz6Bth1sW7HIfIaScppJ6ntZVYan_ASUFl2sV_px4' } });
  }
  if (urlStr.includes('/api/v1/workouts') && !urlStr.includes('activities')) {
    return respondWith({ data: dummyWorkoutsData });
  }
  
  // Nutrition: trend summary (ProteinTrendCard + Home hero via fetchNutritionSummary)
  if (urlStr.includes('/api/v1/dashboard/nutrition-summary')) {
    const dailyProtein: Record<string, number> = {};
    const dailyCalories: Record<string, number> = {};
    // Same per-day grade aggregate the real DashboardService folds in, built from
    // the same rotating qualities the /health/food mock hands out — so guest mode
    // exercises the day loop's fuel row instead of leaving it permanently empty.
    const dailyMealQuality: Record<string, GuestMealQuality> = {};
    dummyNutritionHistory.forEach((day, dayIdx) => {
      dailyProtein[day.date] = day.dailyMetrics.macroBreakdown.protein.logged;
      dailyCalories[day.date] = day.dailyMetrics.caloriesConsumed;
      dailyMealQuality[day.date] = guestMealQuality(day.additionalInfo.mealLogs.length, dayIdx);
    });
    const summaryDate = urlObj.searchParams.get('date') || guestToday;
    const summaryDay = dummyNutritionHistory.find(d => d.date === summaryDate) || dummyNutritionHistory[dummyNutritionHistory.length - 1];
    return respondWith({
      data: {
        date: summaryDate,
        dailyProtein,
        dailyCalories,
        mealTypeBreakdown: {},
        todayTotalCalories: summaryDay.dailyMetrics.caloriesConsumed,
        todayTotalProtein: summaryDay.dailyMetrics.macroBreakdown.protein.logged,
        calorieGoal: summaryDay.dailyMetrics.calorieGoal,
        proteinGoal: summaryDay.dailyMetrics.macroBreakdown.protein.target,
        dailyMealQuality,
        todayMealQuality: dailyMealQuality[summaryDate] ?? guestMealQuality(0, 0),
      },
    });
  }

  // Health: Food entries (used by FoodLogCard, MacroBalanceCard, NutritionHeader via fetchFoodEntries)
  if (urlStr.includes('/api/v1/health/food')) {
    const method = (request.method || 'GET').toUpperCase();

    if (method === 'POST') {
      const bodyStr = typeof request.body === 'string' ? request.body : '{}';
      return respondWith({ data: { id: `meal-guest-${Date.now()}`, ...JSON.parse(bodyStr) } });
    }
    if (method === 'DELETE' || method === 'PUT') {
      return respondWith({ success: true });
    }

    const daysParam = urlObj.searchParams.get('days');
    const startDate = urlObj.searchParams.get('startDate');
    const endDate = urlObj.searchParams.get('endDate');

    let entries = dummyNutritionHistory.flatMap((day, dayIdx) =>
      day.additionalInfo.mealLogs.map((m, mIdx) => ({
        id: m.id,
        description: m.mealName,
        mealType: m.type,
        proteinGrams: m.proteinGrams,
        calories: m.calories,
        date: day.date,
        ...enrichGuestMeal(m, mIdx, dayIdx)
      }))
    );

    if (startDate && endDate) {
      entries = entries.filter(e => e.date >= startDate && e.date <= endDate);
    } else if (daysParam) {
      const days = parseInt(daysParam, 10);
      if (!isNaN(days)) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - days);
        entries = entries.filter(e => e.date >= cutoff.toISOString().split('T')[0]);
      }
    }

    return respondWith({ data: entries });
  }

  // Meal Templates / Presets (directory of json items)
  if (urlStr.includes('/meals/templates')) {
    const method = (request.method || 'GET').toUpperCase();
    if (urlStr.includes('/log')) {
      const date = urlObj.searchParams.get('date') || new Date().toISOString().split('T')[0];
      const mealType = urlObj.searchParams.get('mealType') || 'Breakfast';
      return respondWith({
        data: {
          id: `meal-template-log-${Date.now()}`,
          date,
          mealType,
          description: 'Logged Meal from Preset',
          calories: 500,
          proteinGrams: 35,
        },
      });
    }
    if (method === 'POST') {
      const bodyStr = typeof request.body === 'string' ? request.body : '{}';
      const parsed = JSON.parse(bodyStr);
      const id = urlObj.searchParams.get('id') || (parsed.description || 'custom-template').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const newTemplate = {
        id,
        description: parsed.description || 'Custom Preset',
        calories: parsed.calories || 0,
        proteinGrams: parsed.proteinGrams || 0,
        mealType: parsed.mealType || 'Breakfast',
        mealQuality: parsed.mealQuality || 'B',
        itemCount: Array.isArray(parsed.mealItems) ? parsed.mealItems.length : 0,
        data: parsed,
      };
      return respondWith({ data: newTemplate });
    }
    return respondWith({
      data: [
        {
          id: 'protein-oats-with-milk',
          description: 'Protein oats with milk',
          calories: 682,
          proteinGrams: 42,
          mealType: 'Breakfast',
          mealQuality: 'B',
          itemCount: 2,
          data: {
            description: 'Protein oats with milk',
            calories: 682,
            proteinGrams: 42,
            mealQuality: 'B',
            mealType: 'Breakfast',
            date: '2026-10-01',
            mealItems: [
              {
                name: 'Pintola High Protein Oats, Dark Chocolate',
                serving_size: '100.0g',
                confidence: 'high',
                calories: 392.0,
                protein: 26.0,
                carbs: 54.6,
                fat: 7.8,
                fiber: 9.6,
                sugar: 14.0,
                sodium: 130.0,
                saturated_fat: 2.1,
                is_hidden: false,
                clinical_item_flags: ['FORTIFIED_FUNCTIONAL', 'HIGH_PROTEIN', 'HIGH_FIBER', 'HIGH_GL'],
              },
              {
                name: 'Toned milk',
                serving_size: '500.0ml',
                confidence: 'high',
                calories: 290.0,
                protein: 15.5,
                carbs: 24.0,
                fat: 15.0,
                fiber: 0.0,
                sugar: 24.0,
                sodium: 220.0,
                saturated_fat: 9.5,
                is_hidden: false,
                clinical_item_flags: ['WHOLE_FOOD', 'HIGH_PROTEIN', 'HIGH_SAT_FAT', 'INTRINSIC_SUGAR'],
              },
            ],
            totalSummary: {
              calories_kcal: 682.0,
              protein_g: 41.5,
              carbs_g: 78.6,
              fat_g: 22.8,
              fiber_g: 9.6,
              sugar_g: 38.0,
              free_sugar_g: 9.5,
              sodium_mg: 350.0,
              saturated_fat_g: 11.6,
              whole_food_pct: 74.4,
            },
            glycaemicAssessment: {
              total_meal_glycaemic_load: 34.2,
              gl_adjusted: 24.4,
              gl_classification: 'High (GL≥20)',
              insulin_impact_summary: 'Oats and lactose give raw GL 34.2, and 6.2 of it is jaggery that no co-ingestion can blunt. Fibre, protein and fat cut the rest by 35%, leaving 24.4.',
            },
          },
        },
        {
          id: 'protein-bread-peanut-butter',
          description: 'Protein bread peanut butter sandwich',
          calories: 393,
          proteinGrams: 30,
          mealType: 'Breakfast',
          mealQuality: 'B',
          itemCount: 2,
          data: {
            description: 'Protein bread peanut butter sandwich',
            calories: 393,
            proteinGrams: 30,
            mealQuality: 'B',
            mealType: 'Breakfast',
            date: '2026-09-20',
            mealItems: [
              {
                name: 'Protein Chef Double Protein Bread, 3 slices',
                serving_size: '81.0g',
                confidence: 'high',
                calories: 218.9,
                protein: 19.0,
                carbs: 26.1,
                fat: 4.3,
                fiber: 10.4,
                sugar: 3.6,
                sodium: 353.0,
                saturated_fat: 0.4,
                is_hidden: false,
                clinical_item_flags: ['FORTIFIED_FUNCTIONAL', 'HIGH_PROTEIN', 'HIGH_FIBER'],
              },
              {
                name: 'Pintola High Protein Peanut Butter, crunchy, unsweetened',
                serving_size: '30.0g',
                confidence: 'medium',
                calories: 174.0,
                protein: 11.1,
                carbs: 5.4,
                fat: 12.6,
                fiber: 2.4,
                sugar: 0.9,
                sodium: 16.5,
                saturated_fat: 2.1,
                is_hidden: false,
                clinical_item_flags: ['FORTIFIED_FUNCTIONAL', 'HIGH_OMEGA6'],
              },
            ],
            totalSummary: {
              calories_kcal: 392.9,
              protein_g: 30.1,
              carbs_g: 31.5,
              fat_g: 16.9,
              fiber_g: 12.8,
              sugar_g: 4.5,
              free_sugar_g: 3.6,
              sodium_mg: 369.5,
              saturated_fat_g: 2.5,
              whole_food_pct: 38.1,
            },
            glycaemicAssessment: {
              total_meal_glycaemic_load: 8.3,
              gl_adjusted: 6.2,
              gl_classification: 'Low (GL<10)',
              insulin_impact_summary: 'Only 15.7 g available carbs, carried on 23% protein whole-wheat bread. Fat, protein and 12.8 g fibre cut the reducible load by the full 35%, leaving a flat glucose curve.',
            },
          },
        },
      ],
    });
  }

  // Health: Hydration range (used by the nutrition insights engine via fetchHydrationRange)
  if (urlStr.includes('/api/v1/health/hydration/range')) {
    const overrides: Record<string, number> = JSON.parse(localStorage.getItem('guest_hydration_overrides') || '{}');
    const daysParam = urlObj.searchParams.get('days');
    const startDate = urlObj.searchParams.get('startDate');
    const endDate = urlObj.searchParams.get('endDate');

    let history = dummyNutritionHistory;
    if (startDate) {
      history = history.filter((d) => d.date >= startDate && (!endDate || d.date <= endDate));
    } else if (daysParam) {
      const n = parseInt(daysParam, 10);
      if (!isNaN(n)) history = history.slice(-n);
    } else {
      history = history.slice(-14);
    }

    const records = history.map((day) => {
      const baseMl = day.additionalInfo.hydrationLogs.reduce((sum, log) => sum + log.amountOunces * 29.5735, 0);
      const totalMl = Math.max(0, baseMl + (overrides[day.date] || 0));
      return {
        date: day.date,
        waterIntakeMl: Math.round(totalMl),
        targetMl: 3000,
        progress: Math.min(100, Math.round((totalMl / 3000) * 100)),
      };
    });

    return respondWith({ data: records });
  }

  // Health: Hydration (used by HydrationCard via fetchHydration)
  if (urlStr.includes('/api/v1/health/hydration')) {
    const method = (request.method || 'GET').toUpperCase();

    const getOverride = () => JSON.parse(localStorage.getItem('guest_hydration_overrides') || '{}');
    const setOverride = (overrides: Record<string, number>) => localStorage.setItem('guest_hydration_overrides', JSON.stringify(overrides));

    if (method === 'POST') {
      const amountStr = urlObj.searchParams.get('amount');
      const dateForAdd = urlObj.searchParams.get('date') || new Date().toISOString().split('T')[0];
      const amount = parseInt(amountStr || '0', 10);
      if (!isNaN(amount) && amount !== 0) {
        const overrides = getOverride();
        overrides[dateForAdd] = (overrides[dateForAdd] || 0) + amount;
        setOverride(overrides);
      }
      return respondWith({ success: true });
    }

    const dateParam = urlObj.searchParams.get('date') || new Date().toISOString().split('T')[0];
    const dayData = dummyNutritionHistory.find(d => d.date === dateParam) || dummyNutritionHistory[dummyNutritionHistory.length - 1];
    const baseMl = dayData.additionalInfo.hydrationLogs.reduce((sum, log) => sum + (log.amountOunces * 29.5735), 0);
    const overrides = getOverride();
    const totalMl = Math.max(0, baseMl + (overrides[dateParam] || 0));
    return respondWith({
      data: {
        waterIntakeMl: Math.round(totalMl),
        targetMl: 3000,
        date: dateParam,
        progress: Math.min(100, Math.round((totalMl / 3000) * 100))
      }
    });
  }

  // ── Home route: sleep, mood range, focus history ─────────────────────
  if (urlStr.includes('/api/v1/sleep')) {
    const method = (request.method || 'GET').toUpperCase();
    const bodyOf = () => JSON.parse(typeof request.body === 'string' ? request.body : '{}');

    if (method === 'POST' || method === 'PUT') {
      const body = bodyOf();
      const duration = guestSleepDuration(body.bedtime, body.wakeTime);
      const existing = guestSleepEntries.find(e => e.date === body.date);
      if (existing) {
        Object.assign(existing, body, { durationMinutes: duration, source: body.source || 'manual' });
        return respondWith({ data: existing });
      }
      const entry = {
        id: `sleep-guest-${Date.now()}`,
        date: body.date,
        bedtime: body.bedtime,
        wakeTime: body.wakeTime,
        durationMinutes: duration,
        quality: body.quality ?? null,
        note: body.note ?? null,
        source: body.source || 'manual',
      };
      guestSleepEntries.push(entry);
      guestSleepEntries.sort((a, b) => a.date.localeCompare(b.date));
      return respondWith({ data: entry });
    }
    if (method === 'DELETE') {
      const idMatch = urlStr.match(/\/sleep\/([^/?]+)/);
      guestSleepEntries = guestSleepEntries.filter(e => e.id !== idMatch?.[1]);
      return respondWith({ data: null });
    }
    const start = urlObj.searchParams.get('startDate') || '0000-01-01';
    const end = urlObj.searchParams.get('endDate') || '9999-12-31';
    return respondWith({ data: guestSleepEntries.filter(e => e.date >= start && e.date <= end) });
  }

  if (urlStr.includes('/api/v1/daily-log/range')) {
    const start = urlObj.searchParams.get('startDate') || '0000-01-01';
    const end = urlObj.searchParams.get('endDate') || '9999-12-31';
    return respondWith({ data: guestMoodLogs.filter(m => m.date >= start && m.date <= end) });
  }

  if (urlStr.includes('/api/v1/focus/history')) {
    const start = urlObj.searchParams.get('startDate') || '0000-01-01';
    const end = urlObj.searchParams.get('endDate') || '9999-12-31';
    return respondWith({ data: guestFocusHistory.filter(f => f.date >= start && f.date <= end) });
  }

  if (urlStr.includes('/api/v1/focus/calendar-suggestions')) {
    const start = urlObj.searchParams.get('startDate') || '0000-01-01';
    const end = urlObj.searchParams.get('endDate') || '9999-12-31';
    return respondWith({ data: guestFocusSuggestions.filter(s => s.date >= start && s.date <= end) });
  }

  if (urlStr.includes('/api/v1/focus/log')) {
    const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
    guestAddFocus(body.date, Number(body.minutes) || 0, 'manualMinutes');
    return respondWith({
      data: {
        id: `focus-manual-guest-${Date.now()}`,
        activePursuit: body.activePursuit || 'Deep work',
        durationMinutes: Number(body.minutes) || 0,
        status: 'COMPLETED',
        source: 'MANUAL',
      },
    });
  }

  if (urlStr.includes('/api/v1/focus/import')) {
    const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
    const wanted: string[] = body.occurrenceIds || [];
    const taken = guestFocusSuggestions.filter(s => wanted.includes(s.occurrenceId));
    taken.forEach(s => guestAddFocus(s.date, s.minutes, 'calendarMinutes'));
    // Imported blocks stop being suggestions — same dedupe the server enforces.
    guestFocusSuggestions = guestFocusSuggestions.filter(s => !wanted.includes(s.occurrenceId));
    return respondWith({
      data: taken.map(s => ({
        id: `focus-cal-guest-${s.occurrenceId}`,
        activePursuit: s.title,
        durationMinutes: s.minutes,
        status: 'COMPLETED',
        source: 'CALENDAR',
        sourceRefId: s.occurrenceId,
      })),
    });
  }

  // Learnings: logs (used by LearningsLogCard, CategoryBreakdownCard, LearningsHeader, CalendarSelectorCard)
  if (urlStr.includes('/api/v1/learnings') && !urlStr.includes('/tasks') && !urlStr.includes('/pursuits')) {
    const method = (request.method || 'GET').toUpperCase();

    if (method === 'POST') {
      const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
      return respondWith({ data: { id: `ll-guest-${Date.now()}`, ...body, createdAt: new Date().toISOString() } });
    }
    if (method === 'PUT' || method === 'DELETE') {
      return respondWith({ success: true });
    }

    let logs = [...dummyLearningLogs];
    const dateParam = urlObj.searchParams.get('date');
    const startDate = urlObj.searchParams.get('startDate');
    const endDate = urlObj.searchParams.get('endDate');

    if (dateParam) {
      logs = logs.filter(l => l.date === dateParam);
    } else if (startDate && endDate) {
      logs = logs.filter(l => l.date >= startDate && l.date <= endDate);
    }
    // Return sorted newest first for the log card
    logs.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    return respondWith({ data: logs });
  }

  // Learnings: pursuits (used by ActiveStudyQueue)
  if (urlStr.includes('/api/v1/pursuits')) {
    const method = (request.method || 'GET').toUpperCase();

    if (method === 'GET') {
      return respondWith({ data: dummyPursuits });
    }

    const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
    let idSeq = 0;
    const guestId = () => `ps-guest-${Date.now()}-${idSeq++}`;
    const stepMatch = urlStr.match(/\/pursuits\/([^/?]+)\/steps(?:\/([^/?]+))?/);
    const stepPursuit = stepMatch ? dummyPursuits.find(p => p.id === stepMatch[1]) : undefined;

    // Guest edits live in the in-memory dataset for the session, so the re-fetch after a
    // mutation shows them. A finished pursuit leaves the queue, as it does on the server.
    const promoteGuestPrimary = () => {
      if (dummyPursuits.length > 0 && !dummyPursuits.some(p => p.isPrimary)) dummyPursuits[0].isPrimary = true;
    };
    const commitGuestPursuit = (updated: LearningPursuit) => {
      const index = dummyPursuits.findIndex(p => p.id === updated.id);
      if (index >= 0) {
        if (updated.status === 'COMPLETED') dummyPursuits.splice(index, 1);
        else dummyPursuits[index] = updated;
        promoteGuestPrimary();
      }
      return updated;
    };

    // Add a step / sub-step
    if (method === 'POST' && stepMatch) {
      if (!stepPursuit) return respondWith({ data: dummyPursuits[0] });
      const step = { id: guestId(), text: String(body.text || '').trim(), isCompleted: false, children: [] };
      return respondWith({ data: commitGuestPursuit(addStepInPursuit(stepPursuit, step, body.parentId || undefined)) });
    }

    if (method === 'POST') {
      // Old flat payloads sent plain strings; nested ones send { text, note, children }.
      const inputs: PursuitStepInput[] = (body.steps || []).map((s: string | PursuitStepInput) =>
        typeof s === 'string' ? { text: s } : s
      );
      const newPursuit = {
        id: `p-guest-${Date.now()}`,
        title: body.title || 'New Pursuit',
        category: body.category || 'Development',
        notionUrl: 'https://notion.so/guest-pursuit',
        status: 'ACTIVE' as const,
        goal: body.goal || null,
        isPrimary: !dummyPursuits.some(p => p.isPrimary),
        steps: stepsFromInputs(inputs, guestId),
      };
      dummyPursuits.push(newPursuit);
      return respondWith({ data: newPursuit });
    }

    if (method === 'PATCH') {
      // Toggle step completion — return the pursuit to match API contract
      if (stepPursuit && stepMatch?.[2]) {
        return respondWith({ data: commitGuestPursuit(toggleStepInPursuit(stepPursuit, stepMatch[2])) });
      }
      return respondWith({ data: dummyPursuits[0] });
    }

    if (method === 'DELETE' && stepPursuit && stepMatch?.[2]) {
      return respondWith({ data: commitGuestPursuit(deleteStepInPursuit(stepPursuit, stepMatch[2])) });
    }

    // Main pursuit — kept on the in-memory dataset so GET reflects it for the session.
    const primaryMatch = urlStr.match(/\/pursuits\/([^/?]+)\/primary/);
    if (method === 'PUT' && primaryMatch) {
      dummyPursuits.forEach(p => { p.isPrimary = p.id === primaryMatch[1]; });
      return respondWith({ data: dummyPursuits.find(p => p.id === primaryMatch[1]) ?? dummyPursuits[0] });
    }

    // Partial step update: text / estimate (0 clears) / resume note / takeaways ('' clears)
    if (method === 'PUT' && stepPursuit && stepMatch?.[2]) {
      const patch: Partial<PursuitStep> = {};
      if (typeof body.text === 'string') patch.text = body.text.trim();
      if (typeof body.estimateMinutes === 'number') patch.estimateMinutes = body.estimateMinutes || null;
      if (typeof body.resumeNote === 'string') patch.resumeNote = body.resumeNote.trim() || null;
      if (typeof body.takeaways === 'string') patch.takeaways = body.takeaways.trim() || null;
      return respondWith({ data: commitGuestPursuit(patchStepInPursuit(stepPursuit, stepMatch[2], patch)) });
    }

    const pursuitIdMatch = urlStr.match(/\/pursuits\/([^/?]+)/);
    const targetPursuit = pursuitIdMatch ? dummyPursuits.find(p => p.id === pursuitIdMatch[1]) : undefined;

    if (method === 'PUT') {
      if (!targetPursuit) return respondWith({ data: { ...dummyPursuits[0], ...body } });
      return respondWith({
        data: commitGuestPursuit({
          ...targetPursuit,
          title: body.title ?? targetPursuit.title,
          category: body.category ?? targetPursuit.category,
          goal: body.goal !== undefined ? body.goal || null : targetPursuit.goal,
        }),
      });
    }

    if (method === 'DELETE') {
      const index = targetPursuit ? dummyPursuits.indexOf(targetPursuit) : -1;
      if (index >= 0) {
        dummyPursuits.splice(index, 1);
        promoteGuestPrimary();
      }
      return respondWith({ success: true });
    }

    return respondWith({ data: dummyPursuits });
  }

  // Focus session (used by FocusBlockWidget via FocusContext)
  if (urlStr.includes('/api/v1/focus')) {
    const method = (request.method || 'GET').toUpperCase();
    const LS_KEY = 'guest_focus_session';

    const getSession = () => {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : null;
    };
    const saveSession = (s: unknown) => localStorage.setItem(LS_KEY, JSON.stringify(s));

    if (method === 'GET' && urlStr.includes('/current')) {
      return respondWith({ data: getSession() });
    }

    if (method === 'POST' && urlStr.includes('/start')) {
      const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
      const durationMs = (body.durationMinutes || 25) * 60000;
      const now = new Date();
      const session = {
        id: `focus-guest-${Date.now()}`,
        activePursuit: body.activePursuit || 'Coding',
        pursuitId: body.pursuitId ?? null,
        stepId: body.stepId ?? null,
        durationMinutes: body.durationMinutes || 25,
        status: 'RUNNING',
        startTime: now.toISOString(),
        endTime: new Date(now.getTime() + durationMs).toISOString(),
      };
      saveSession(session);
      return respondWith({ data: session });
    }

    if (method === 'POST' && urlStr.includes('/pause')) {
      const stored = getSession();
      if (stored && stored.endTime) {
        const remainingSec = Math.max(0, Math.round((new Date(stored.endTime).getTime() - Date.now()) / 1000));
        const session = { ...stored, status: 'PAUSED', endTime: undefined, remainingSecondsOnPause: remainingSec };
        saveSession(session);
        return respondWith({ data: session });
      }
      return respondWith({ data: null });
    }

    if (method === 'POST' && urlStr.includes('/resume')) {
      const stored = getSession();
      if (stored && stored.remainingSecondsOnPause != null) {
        const remainingMs = stored.remainingSecondsOnPause * 1000;
        const now = new Date();
        const session = {
          ...stored,
          status: 'RUNNING',
          endTime: new Date(now.getTime() + remainingMs).toISOString(),
          remainingSecondsOnPause: undefined,
        };
        saveSession(session);
        return respondWith({ data: session });
      }
      return respondWith({ data: null });
    }

    if (method === 'POST' && urlStr.includes('/cancel')) {
      localStorage.removeItem(LS_KEY);
      return respondWith({ success: true });
    }

    if (method === 'POST' && urlStr.includes('/complete')) {
      const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
      const stored = getSession();
      const early = Number(body.minutes);
      const session = stored
        ? {
            ...stored,
            status: 'COMPLETED',
            durationMinutes: early > 0 ? Math.max(1, Math.min(early, stored.durationMinutes)) : stored.durationMinutes,
          }
        : null;
      // Same credit the server gives a step-linked session, on the in-memory dataset.
      if (session?.pursuitId && session.stepId) {
        const pursuit = dummyPursuits.find(p => p.id === session.pursuitId);
        const step = pursuit ? findStepById(pursuit.steps, session.stepId) : null;
        if (step) step.spentMinutes = (step.spentMinutes ?? 0) + session.durationMinutes;
      }
      localStorage.removeItem(LS_KEY);
      return respondWith({ data: session });
    }

    return respondWith({ data: null });
  }

  // Calendar: range GET
  if (urlStr.includes('/api/v1/calendar/items/range')) {
    const startDate = urlObj.searchParams.get('startDate');
    const endDate = urlObj.searchParams.get('endDate');
    let filtered = [...calendarItems];
    if (startDate && endDate) {
      filtered = filtered.filter(item => item.date >= startDate && item.date <= endDate);
    }
    return respondWith({ data: filtered });
  }

  // Calendar: toggle PATCH
  const toggleMatch = urlStr.match(/\/api\/v1\/calendar\/items\/([^/]+)\/toggle/);
  if (toggleMatch) {
    const id = toggleMatch[1];
    const dateParam = urlObj.searchParams.get('date');
    const item = calendarItems.find(i => i.id === id);
    if (item) {
      if (dateParam && item.recurrenceFrequency && item.recurrenceFrequency !== 'NONE') {
        const toggleKey = `guest_calendar_toggle_${id}_${dateParam}`;
        const toggled = localStorage.getItem(toggleKey) === 'true';
        localStorage.setItem(toggleKey, String(!toggled));
        return respondWith({ data: { ...item, completed: !toggled, date: dateParam } });
      }
      item.completed = !item.completed;
      return respondWith({ data: item });
    }
    return respondWith({ data: null });
  }

  // Calendar: PUT/DELETE by ID
  const itemMatch = urlStr.match(/\/api\/v1\/calendar\/items\/([^/?]+)(?:\?|$)/);
  if (itemMatch) {
    const id = itemMatch[1];
    const method = (request.method || 'GET').toUpperCase();

    if (method === 'DELETE') {
      const dateParam = urlObj.searchParams.get('date');
      if (dateParam) {
        const delKey = `guest_calendar_deleted_${id}_${dateParam}`;
        localStorage.setItem(delKey, 'true');
        return respondWith({ success: true });
      }
      calendarItems = calendarItems.filter(i => i.id !== id);
      return respondWith({ success: true });
    }

    if (method === 'PUT') {
      const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
      const index = calendarItems.findIndex(i => i.id === id);
      if (index !== -1) {
        calendarItems[index] = { ...calendarItems[index], ...body };
        return respondWith({ data: calendarItems[index] });
      }
      return respondWith({ data: null });
    }
  }

  // Calendar: POST new item
  if (urlStr.includes('/api/v1/calendar/items') && (request.method || 'GET').toUpperCase() === 'POST') {
    const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
    const newItem = {
      ...body,
      id: `ci-guest-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    calendarItems.push(newItem);
    return respondWith({ data: newItem });
  }

  // Finance: slice repayments GET
  if (urlStr.includes('/api/v1/finance/slice-repayments')) {
    return respondWith({ data: dummySliceRepayments });
  }

  // Finance: lending CRUD
  const lendingToggleMatch = urlStr.match(/\/api\/v1\/finance\/lending\/([^/]+)\/toggle/);
  if (lendingToggleMatch) {
    const id = lendingToggleMatch[1];
    const record = lendingRecords.find(r => r.id === id);
    if (record) {
      record.status = record.status === 'Pending' ? 'Repaid' : 'Pending';
      return respondWith({ data: record });
    }
    return respondWith({ data: null });
  }

  const lendingMatch = urlStr.match(/\/api\/v1\/finance\/lending\/([^/]+)/);
  if (lendingMatch) {
    const id = lendingMatch[1];
    const method = (request.method || 'GET').toUpperCase();

    if (method === 'DELETE') {
      lendingRecords = lendingRecords.filter(r => r.id !== id);
      return respondWith({ success: true });
    }

    if (method === 'PUT') {
      const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
      const index = lendingRecords.findIndex(r => r.id === id);
      if (index !== -1) {
        lendingRecords[index] = { ...lendingRecords[index], ...body };
        return respondWith({ data: lendingRecords[index] });
      }
      return respondWith({ data: null });
    }
  }

  if (urlStr.includes('/api/v1/finance/lending')) {
    const method = (request.method || 'GET').toUpperCase();

    if (method === 'GET') {
      return respondWith({ data: lendingRecords });
    }

    if (method === 'POST') {
      const body = JSON.parse(typeof request.body === 'string' ? request.body : '{}');
      const newRecord = {
        id: `lr-guest-${Date.now()}`,
        borrower: body.borrower,
        amount: body.amount,
        date: body.date || new Date().toISOString().split('T')[0],
        dueDate: body.dueDate,
        status: 'Pending' as const,
        notes: body.notes,
      };
      lendingRecords.push(newRecord);
      return respondWith({ data: newRecord });
    }
  }

  // Fallback
  if (request.method === 'GET' || !request.method) {
    return respondWith({ data: [] });
  }
  return respondWith({ success: true, data: {} });
}
