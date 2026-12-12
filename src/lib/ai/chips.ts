import type { ThreadType } from '../db/types';

export interface QuickChip {
  label: string;
  prompt: string;
}

/**
 * Quick audit chips shown above the composer. Each one sends immediately and
 * forces the stored record into the request, so an audit never depends on the
 * user remembering the right wording. Chips follow the thread's data scope.
 */
export const QUICK_CHIPS: Record<ThreadType, QuickChip[]> = {
  habits: [
    {
      label: 'Audit my week',
      prompt:
        'Audit my week. Review my habit results by date, what I completed, what I missed, and the smallest changes that would improve next week.'
    },
    {
      label: 'Habit consistency',
      prompt:
        'How consistent have I been with my habits over the last 7 days? Use exact dates and numbers, and call out the weakest habit.'
    },
    {
      label: 'Streaks & friction',
      prompt:
        'Where do I keep breaking my habit streaks, and what friction should I remove first? Use the last 7 days of records.'
    }
  ],
  body: [
    {
      label: 'Audit my week',
      prompt:
        'Audit my last 7 days of workouts, stretches, sleep, energy, focus, stress, and weight. Use exact dates and numbers.'
    },
    {
      label: 'Workout progress',
      prompt:
        'Review my workout and stretch progress over the last 7 days, including completed sets, reps or time, and weights.'
    },
    {
      label: 'Sleep & energy patterns',
      prompt:
        'Review my sleep, wake state, energy, focus, and stress patterns over the last 7 days and explain how they connect.'
    }
  ],
  weekly_brief: [
    {
      label: 'Audit my week',
      prompt:
        'Audit my week across habits, workouts, sleep, energy, focus, stress, and weight. Use exact dates and numbers.'
    },
    {
      label: 'Workout progress',
      prompt:
        'Review my workout and stretch progress over the last 7 days, including completed sets, reps or time, and weights.'
    },
    {
      label: 'Sleep & energy patterns',
      prompt:
        'Review my sleep, wake state, energy, focus, and stress patterns over the last 7 days and explain how they connect to my habits.'
    }
  ]
};
