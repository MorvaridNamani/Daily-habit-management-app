export type HabitIconType = 'leaf' | 'water' | 'dumbbell' | 'book' | 'sun' | 'moon' | 'star';

export type HabitCategory = 'health' | 'learning' | 'mindfulness' | 'creativity' | 'work';

export interface Habit {
  id: string;
  title: string;
  icon: HabitIconType;
  category: HabitCategory;
  color: string;
  frequency: string[]; // ['Mon', 'Tue', etc.]
  streak: number;
  completedDates: string[]; // ISO date strings (YYYY-MM-DD)
  reminderTime?: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  icon: string;
}

export interface UserProfile {
  name: string;
  avatar: string;
  city: string; // Added city field
  xp: number;
  level: number;
  achievements: Achievement[];
}

export type MoodType = 'happy' | 'neutral' | 'sad' | 'tired' | 'energetic';

export type ViewState = 'dashboard' | 'analytics' | 'profile' | 'calendar';