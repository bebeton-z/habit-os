/**
 * Bundled exercise catalog. Static and fully offline (no fetch, no JSON request).
 * ~114 essential movements across Home, Gym, and Stretches. Users can always add
 * their own exercises; those live in IndexedDB and are marked `isCustom`.
 */

import type { ExerciseMode } from '../db/types';

export type ExerciseCategory = 'Home' | 'Gym' | 'Stretches';

export interface Exercise {
  exerciseId: string;
  name: string;
  category: ExerciseCategory;
  equipment: string;
  primaryMuscles: string[];
  isCustom?: boolean;
  /** Hidden from the picker; past logs and existing blocks stay untouched. */
  hidden?: boolean;
  /** Default tracking mode for new blocks built from this exercise. */
  mode?: ExerciseMode;
  /** Default weight in kg (`null` = bodyweight). */
  weightKg?: number | null;
}

const HOME: Exercise[] = [
  { exerciseId: 'home-push-up', name: 'Push-up', category: 'Home', equipment: 'None', primaryMuscles: ['Chest', 'Triceps', 'Core'] },
  { exerciseId: 'home-knee-push-up', name: 'Knee Push-up', category: 'Home', equipment: 'None', primaryMuscles: ['Chest', 'Triceps'] },
  { exerciseId: 'home-wall-push-up', name: 'Wall Push-up', category: 'Home', equipment: 'Wall', primaryMuscles: ['Chest', 'Triceps'] },
  { exerciseId: 'home-incline-push-up', name: 'Incline Push-up', category: 'Home', equipment: 'Chair', primaryMuscles: ['Chest', 'Triceps'] },
  { exerciseId: 'home-decline-push-up', name: 'Decline Push-up', category: 'Home', equipment: 'Chair', primaryMuscles: ['Chest', 'Shoulders'] },
  { exerciseId: 'home-diamond-push-up', name: 'Diamond Push-up', category: 'Home', equipment: 'None', primaryMuscles: ['Triceps', 'Chest'] },
  { exerciseId: 'home-wide-push-up', name: 'Wide Push-up', category: 'Home', equipment: 'None', primaryMuscles: ['Chest'] },
  { exerciseId: 'home-pike-push-up', name: 'Pike Push-up', category: 'Home', equipment: 'None', primaryMuscles: ['Shoulders', 'Triceps'] },
  { exerciseId: 'home-bodyweight-squat', name: 'Bodyweight Squat', category: 'Home', equipment: 'None', primaryMuscles: ['Quads', 'Glutes'] },
  { exerciseId: 'home-jump-squat', name: 'Jump Squat', category: 'Home', equipment: 'None', primaryMuscles: ['Quads', 'Glutes'] },
  { exerciseId: 'home-split-squat', name: 'Split Squat', category: 'Home', equipment: 'None', primaryMuscles: ['Quads', 'Glutes'] },
  { exerciseId: 'home-bulgarian-split-squat', name: 'Bulgarian Split Squat', category: 'Home', equipment: 'Chair', primaryMuscles: ['Quads', 'Glutes'] },
  { exerciseId: 'home-forward-lunge', name: 'Forward Lunge', category: 'Home', equipment: 'None', primaryMuscles: ['Quads', 'Glutes'] },
  { exerciseId: 'home-reverse-lunge', name: 'Reverse Lunge', category: 'Home', equipment: 'None', primaryMuscles: ['Quads', 'Glutes'] },
  { exerciseId: 'home-lateral-lunge', name: 'Lateral Lunge', category: 'Home', equipment: 'None', primaryMuscles: ['Quads', 'Adductors'] },
  { exerciseId: 'home-cossack-squat', name: 'Cossack Squat', category: 'Home', equipment: 'None', primaryMuscles: ['Quads', 'Adductors'] },
  { exerciseId: 'home-glute-bridge', name: 'Glute Bridge', category: 'Home', equipment: 'Mat', primaryMuscles: ['Glutes', 'Hamstrings'] },
  { exerciseId: 'home-single-leg-glute-bridge', name: 'Single-leg Glute Bridge', category: 'Home', equipment: 'Mat', primaryMuscles: ['Glutes', 'Hamstrings'] },
  { exerciseId: 'home-hip-thrust', name: 'Hip Thrust', category: 'Home', equipment: 'Mat', primaryMuscles: ['Glutes'] },
  { exerciseId: 'home-donkey-kick', name: 'Donkey Kick', category: 'Home', equipment: 'Mat', primaryMuscles: ['Glutes'] },
  { exerciseId: 'home-fire-hydrant', name: 'Fire Hydrant', category: 'Home', equipment: 'Mat', primaryMuscles: ['Glutes', 'Hips'] },
  { exerciseId: 'home-bird-dog', name: 'Bird Dog', category: 'Home', equipment: 'Mat', primaryMuscles: ['Core', 'Back'] },
  { exerciseId: 'home-dead-bug', name: 'Dead Bug', category: 'Home', equipment: 'Mat', primaryMuscles: ['Core'] },
  { exerciseId: 'home-plank', name: 'Plank', category: 'Home', equipment: 'Mat', primaryMuscles: ['Core', 'Shoulders'] },
  { exerciseId: 'home-side-plank', name: 'Side Plank', category: 'Home', equipment: 'Mat', primaryMuscles: ['Core', 'Obliques'] },
  { exerciseId: 'home-hollow-hold', name: 'Hollow Hold', category: 'Home', equipment: 'Mat', primaryMuscles: ['Core'] },
  { exerciseId: 'home-mountain-climber', name: 'Mountain Climber', category: 'Home', equipment: 'None', primaryMuscles: ['Core', 'Cardio'] },
  { exerciseId: 'home-bicycle-crunch', name: 'Bicycle Crunch', category: 'Home', equipment: 'Mat', primaryMuscles: ['Core', 'Obliques'] },
  { exerciseId: 'home-crunch', name: 'Crunch', category: 'Home', equipment: 'Mat', primaryMuscles: ['Core'] },
  { exerciseId: 'home-reverse-crunch', name: 'Reverse Crunch', category: 'Home', equipment: 'Mat', primaryMuscles: ['Core'] },
  { exerciseId: 'home-leg-raise', name: 'Leg Raise', category: 'Home', equipment: 'Mat', primaryMuscles: ['Core', 'Hip Flexors'] },
  { exerciseId: 'home-russian-twist', name: 'Russian Twist', category: 'Home', equipment: 'Mat', primaryMuscles: ['Core', 'Obliques'] },
  { exerciseId: 'home-superman', name: 'Superman', category: 'Home', equipment: 'Mat', primaryMuscles: ['Back', 'Glutes'] },
  { exerciseId: 'home-wall-sit', name: 'Wall Sit', category: 'Home', equipment: 'Wall', primaryMuscles: ['Quads'] },
  { exerciseId: 'home-step-up', name: 'Step-up', category: 'Home', equipment: 'Chair', primaryMuscles: ['Quads', 'Glutes'] },
  { exerciseId: 'home-chair-dip', name: 'Chair Dip', category: 'Home', equipment: 'Chair', primaryMuscles: ['Triceps', 'Chest'] },
  { exerciseId: 'home-calf-raise', name: 'Calf Raise', category: 'Home', equipment: 'None', primaryMuscles: ['Calves'] },
  { exerciseId: 'home-burpee', name: 'Burpee', category: 'Home', equipment: 'None', primaryMuscles: ['Full Body', 'Cardio'] },
  { exerciseId: 'home-jumping-jack', name: 'Jumping Jack', category: 'Home', equipment: 'None', primaryMuscles: ['Cardio', 'Shoulders'] },
  { exerciseId: 'home-bear-crawl', name: 'Bear Crawl', category: 'Home', equipment: 'None', primaryMuscles: ['Core', 'Shoulders'] },
  { exerciseId: 'home-frog-pump', name: 'Frog Pump', category: 'Home', equipment: 'Mat', primaryMuscles: ['Glutes'] },
  { exerciseId: 'home-standing-good-morning', name: 'Standing Good Morning', category: 'Home', equipment: 'None', primaryMuscles: ['Hamstrings', 'Back'] }
];

const GYM: Exercise[] = [
  { exerciseId: 'gym-barbell-back-squat', name: 'Barbell Back Squat', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Quads', 'Glutes'] },
  { exerciseId: 'gym-front-squat', name: 'Front Squat', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Quads', 'Core'] },
  { exerciseId: 'gym-goblet-squat', name: 'Goblet Squat', category: 'Gym', equipment: 'Dumbbell', primaryMuscles: ['Quads', 'Glutes'] },
  { exerciseId: 'gym-leg-press', name: 'Leg Press', category: 'Gym', equipment: 'Machine', primaryMuscles: ['Quads', 'Glutes'] },
  { exerciseId: 'gym-romanian-deadlift', name: 'Romanian Deadlift', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Hamstrings', 'Glutes'] },
  { exerciseId: 'gym-conventional-deadlift', name: 'Conventional Deadlift', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Back', 'Hamstrings', 'Glutes'] },
  { exerciseId: 'gym-sumo-deadlift', name: 'Sumo Deadlift', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Glutes', 'Adductors'] },
  { exerciseId: 'gym-barbell-hip-thrust', name: 'Barbell Hip Thrust', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Glutes'] },
  { exerciseId: 'gym-leg-extension', name: 'Leg Extension', category: 'Gym', equipment: 'Machine', primaryMuscles: ['Quads'] },
  { exerciseId: 'gym-leg-curl', name: 'Leg Curl', category: 'Gym', equipment: 'Machine', primaryMuscles: ['Hamstrings'] },
  { exerciseId: 'gym-standing-calf-raise', name: 'Standing Calf Raise', category: 'Gym', equipment: 'Machine', primaryMuscles: ['Calves'] },
  { exerciseId: 'gym-seated-calf-raise', name: 'Seated Calf Raise', category: 'Gym', equipment: 'Machine', primaryMuscles: ['Calves'] },
  { exerciseId: 'gym-bench-press', name: 'Bench Press', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Chest', 'Triceps'] },
  { exerciseId: 'gym-incline-bench-press', name: 'Incline Bench Press', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Chest', 'Shoulders'] },
  { exerciseId: 'gym-dumbbell-bench-press', name: 'Dumbbell Bench Press', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Chest', 'Triceps'] },
  { exerciseId: 'gym-incline-dumbbell-press', name: 'Incline Dumbbell Press', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Chest', 'Shoulders'] },
  { exerciseId: 'gym-dumbbell-fly', name: 'Dumbbell Fly', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Chest'] },
  { exerciseId: 'gym-cable-fly', name: 'Cable Fly', category: 'Gym', equipment: 'Cable machine', primaryMuscles: ['Chest'] },
  { exerciseId: 'gym-overhead-press', name: 'Overhead Press', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Shoulders', 'Triceps'] },
  { exerciseId: 'gym-dumbbell-shoulder-press', name: 'Dumbbell Shoulder Press', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Shoulders', 'Triceps'] },
  { exerciseId: 'gym-lateral-raise', name: 'Lateral Raise', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Shoulders'] },
  { exerciseId: 'gym-front-raise', name: 'Front Raise', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Shoulders'] },
  { exerciseId: 'gym-rear-delt-fly', name: 'Rear Delt Fly', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Shoulders', 'Back'] },
  { exerciseId: 'gym-face-pull', name: 'Face Pull', category: 'Gym', equipment: 'Cable machine', primaryMuscles: ['Shoulders', 'Back'] },
  { exerciseId: 'gym-pull-up', name: 'Pull-up', category: 'Gym', equipment: 'Pull-up bar', primaryMuscles: ['Back', 'Biceps'] },
  { exerciseId: 'gym-chin-up', name: 'Chin-up', category: 'Gym', equipment: 'Pull-up bar', primaryMuscles: ['Back', 'Biceps'] },
  { exerciseId: 'gym-lat-pulldown', name: 'Lat Pulldown', category: 'Gym', equipment: 'Cable machine', primaryMuscles: ['Back', 'Biceps'] },
  { exerciseId: 'gym-barbell-row', name: 'Barbell Row', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Back', 'Biceps'] },
  { exerciseId: 'gym-dumbbell-row', name: 'Dumbbell Row', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Back', 'Biceps'] },
  { exerciseId: 'gym-seated-cable-row', name: 'Seated Cable Row', category: 'Gym', equipment: 'Cable machine', primaryMuscles: ['Back', 'Biceps'] },
  { exerciseId: 'gym-t-bar-row', name: 'T-Bar Row', category: 'Gym', equipment: 'Machine', primaryMuscles: ['Back'] },
  { exerciseId: 'gym-shrug', name: 'Shrug', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Traps'] },
  { exerciseId: 'gym-barbell-curl', name: 'Barbell Curl', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Biceps'] },
  { exerciseId: 'gym-dumbbell-curl', name: 'Dumbbell Curl', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Biceps'] },
  { exerciseId: 'gym-hammer-curl', name: 'Hammer Curl', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Biceps', 'Forearms'] },
  { exerciseId: 'gym-preacher-curl', name: 'Preacher Curl', category: 'Gym', equipment: 'Machine', primaryMuscles: ['Biceps'] },
  { exerciseId: 'gym-cable-triceps-pushdown', name: 'Cable Triceps Pushdown', category: 'Gym', equipment: 'Cable machine', primaryMuscles: ['Triceps'] },
  { exerciseId: 'gym-overhead-triceps-extension', name: 'Overhead Triceps Extension', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Triceps'] },
  { exerciseId: 'gym-skull-crusher', name: 'Skull Crusher', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Triceps'] },
  { exerciseId: 'gym-dip', name: 'Dip', category: 'Gym', equipment: 'Dip bars', primaryMuscles: ['Triceps', 'Chest'] },
  { exerciseId: 'gym-cable-crunch', name: 'Cable Crunch', category: 'Gym', equipment: 'Cable machine', primaryMuscles: ['Core'] },
  { exerciseId: 'gym-hanging-leg-raise', name: 'Hanging Leg Raise', category: 'Gym', equipment: 'Pull-up bar', primaryMuscles: ['Core', 'Hip Flexors'] },
  { exerciseId: 'gym-back-extension', name: 'Back Extension', category: 'Gym', equipment: 'Machine', primaryMuscles: ['Back', 'Glutes'] },
  { exerciseId: 'gym-kettlebell-swing', name: 'Kettlebell Swing', category: 'Gym', equipment: 'Kettlebell', primaryMuscles: ['Glutes', 'Hamstrings', 'Core'] },
  { exerciseId: 'gym-farmer-carry', name: 'Farmer Carry', category: 'Gym', equipment: 'Dumbbells', primaryMuscles: ['Grip', 'Core'] },
  { exerciseId: 'gym-hip-abduction', name: 'Hip Abduction', category: 'Gym', equipment: 'Machine', primaryMuscles: ['Glutes', 'Hips'] },
  { exerciseId: 'gym-pec-deck', name: 'Pec Deck', category: 'Gym', equipment: 'Machine', primaryMuscles: ['Chest'] },
  { exerciseId: 'gym-upright-row', name: 'Upright Row', category: 'Gym', equipment: 'Barbell', primaryMuscles: ['Shoulders', 'Traps'] }
];

const STRETCHES: Exercise[] = [
  { exerciseId: 'stretch-neck', name: 'Neck Stretch', category: 'Stretches', equipment: 'None', primaryMuscles: ['Neck'] },
  { exerciseId: 'stretch-cross-body-shoulder', name: 'Cross-body Shoulder Stretch', category: 'Stretches', equipment: 'None', primaryMuscles: ['Shoulders'] },
  { exerciseId: 'stretch-doorway-chest', name: 'Doorway Chest Stretch', category: 'Stretches', equipment: 'Wall', primaryMuscles: ['Chest'] },
  { exerciseId: 'stretch-overhead-triceps', name: 'Overhead Triceps Stretch', category: 'Stretches', equipment: 'None', primaryMuscles: ['Triceps'] },
  { exerciseId: 'stretch-wrist-flexor', name: 'Wrist Flexor Stretch', category: 'Stretches', equipment: 'None', primaryMuscles: ['Forearms'] },
  { exerciseId: 'stretch-cat-cow', name: 'Cat-Cow', category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Spine', 'Core'] },
  { exerciseId: 'stretch-child-pose', name: "Child's Pose", category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Back', 'Shoulders'] },
  { exerciseId: 'stretch-thoracic-rotation', name: 'Thoracic Rotation', category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Spine'] },
  { exerciseId: 'stretch-lat', name: 'Lat Stretch', category: 'Stretches', equipment: 'Wall', primaryMuscles: ['Lats'] },
  { exerciseId: 'stretch-side-bend', name: 'Standing Side Bend', category: 'Stretches', equipment: 'None', primaryMuscles: ['Obliques'] },
  { exerciseId: 'stretch-hip-flexor', name: 'Hip Flexor Stretch', category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Hip Flexors'] },
  { exerciseId: 'stretch-pigeon', name: 'Pigeon Pose', category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Glutes', 'Hips'] },
  { exerciseId: 'stretch-butterfly', name: 'Butterfly Stretch', category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Adductors'] },
  { exerciseId: 'stretch-figure-four', name: 'Figure-four Stretch', category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Glutes'] },
  { exerciseId: 'stretch-seated-hamstring', name: 'Seated Hamstring Stretch', category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Hamstrings'] },
  { exerciseId: 'stretch-standing-hamstring', name: 'Standing Hamstring Stretch', category: 'Stretches', equipment: 'None', primaryMuscles: ['Hamstrings'] },
  { exerciseId: 'stretch-calf', name: 'Calf Stretch', category: 'Stretches', equipment: 'Wall', primaryMuscles: ['Calves'] },
  { exerciseId: 'stretch-quad', name: 'Quad Stretch', category: 'Stretches', equipment: 'None', primaryMuscles: ['Quads'] },
  { exerciseId: 'stretch-glute', name: 'Glute Stretch', category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Glutes'] },
  { exerciseId: 'stretch-it-band', name: 'IT Band Stretch', category: 'Stretches', equipment: 'None', primaryMuscles: ['Hips'] },
  { exerciseId: 'stretch-ankle-mobility', name: 'Ankle Mobility', category: 'Stretches', equipment: 'Wall', primaryMuscles: ['Ankles'] },
  { exerciseId: 'stretch-deep-squat-hold', name: 'Deep Squat Hold', category: 'Stretches', equipment: 'None', primaryMuscles: ['Hips', 'Quads'] },
  { exerciseId: 'stretch-cobra', name: 'Cobra Stretch', category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Core', 'Spine'] },
  { exerciseId: 'stretch-spinal-twist', name: 'Lying Spinal Twist', category: 'Stretches', equipment: 'Mat', primaryMuscles: ['Spine', 'Glutes'] }
];

export const EXERCISES: Exercise[] = [...HOME, ...GYM, ...STRETCHES];

export const EXERCISE_CATEGORIES: readonly ExerciseCategory[] = ['Home', 'Gym', 'Stretches'];

export function findCatalogExercise(exerciseId: string): Exercise | undefined {
  return EXERCISES.find((exercise) => exercise.exerciseId === exerciseId);
}

/** Case-insensitive instant search over name, muscles, and equipment. */
export function searchExercises(
  pool: Exercise[],
  query: string,
  category: ExerciseCategory | 'All'
): Exercise[] {
  const needle = query.trim().toLowerCase();
  return pool.filter((exercise) => {
    if (category !== 'All' && exercise.category !== category) return false;
    if (!needle) return true;
    return (
      exercise.name.toLowerCase().includes(needle) ||
      exercise.equipment.toLowerCase().includes(needle) ||
      exercise.primaryMuscles.some((muscle) => muscle.toLowerCase().includes(needle))
    );
  });
}
