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

export interface SpotDecoderGame {
  question: string;
  options: string[];
  correctIndex: number;
  decodedClue: string;
}

export interface PhotoSpot {
  id: number;
  /** Hiển thị cho người chơi (không lộ tên địa điểm) */
  title: string;
  subtitle: string;
  /** Chỉ Admin (sangdd.frankie@gmail.com) mới nhìn thấy đáp án địa điểm thật */
  secretLocation: string;
  imageUrl: string;
  points: number;
  /** Yêu cầu tạo dáng / chụp ảnh (không tiết lộ tên địa điểm) */
  hint: string;
  /** Mini-game giải mã tọa độ để nhận manh mối mơ hồ */
  decoderGame?: SpotDecoderGame;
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

export interface LateArrivalMember {
  name: string;
  department: string;
  note: string;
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
  photoUrl: string;
  note: string;
  bonusPoints: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface GameData {
  event: EventConfig;
  photoGrid: PhotoSpot[];
  secretMissions: SecretMission[];
  grillMePrompts: GrillPrompt[];
  teams: Team[];
  lateArrivals: LateArrivalMember[];
  prizes: Prize[];
  checkins: CheckinItem[];
  source: 'supabase' | 'local';
}
