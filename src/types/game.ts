export type StaffRole = 'admin' | 'teacher';
export type RawProfileRole = 'admin' | 'manager' | 'teacher' | 'parent';

export interface StaffProfile {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  rawRole: RawProfileRole;
}

export interface EventConfig {
  title: string;
  dateRange: string;
  galaTime: string;
  zaloGroupUrl: string;
  budgetNote: string;
}

export type PhotoSpotStatus = 'locked' | 'open' | 'completed';

export interface PhotoSpot {
  id: number;
  title: string;
  subtitle: string;
  imageUrl: string;
  points: number;
  hint: string;
  status: PhotoSpotStatus;
  isSpecialSlot: boolean;
  completedByTeams: string[];
}

export interface SecretMission {
  id: string;
  title: string;
  unlocked: boolean;
  unlockTime: string;
  targetScope: string;
  description: string;
  points: number;
}

export type GrillCategory = 'bus' | 'meal' | 'gala' | 'general';

export interface GrillPrompt {
  id: string;
  category: GrillCategory;
  prompt: string;
}

export interface Team {
  id: string;
  name: string;
  colorHex: string;
  score: number;
  members: string[];
}

export interface Prize {
  id: string;
  name: string;
  badge: string;
  reward: string;
}

export interface CheckinItem {
  id: string;
  spotId: number;
  teamId: string;
  userId: string;
  submittedByName: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface GameData {
  event: EventConfig;
  photoGrid: PhotoSpot[];
  secretMissions: SecretMission[];
  grillMePrompts: GrillPrompt[];
  teams: Team[];
  prizes: Prize[];
  checkins: CheckinItem[];
  source: 'supabase' | 'local';
}
