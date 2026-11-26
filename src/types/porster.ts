export type PorsterTheme = 'black' | 'white' | 'beige' | 'blue';

export type GameGenre =
  | 'Action'
  | 'Adventure'
  | 'Puzzle'
  | 'Strategy'
  | 'Racing'
  | 'Arcade'
  | 'RPG'
  | 'Simulation';

export const GAME_GENRES: GameGenre[] = [
  'Action',
  'Adventure',
  'Puzzle',
  'Strategy',
  'Racing',
  'Arcade',
  'RPG',
  'Simulation',
];

export type GameVisibility = 'public' | 'private';

export interface GameRecord {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  genre: GameGenre;
  tags: string[];
  developerUid: string;
  developerName: string;
  coverUrl: string;
  logoUrl?: string;
  trailerUrl?: string;
  iconCode: string;
  bundleId: string;
  entryUrl: string;
  archiveKey?: string;
  fileCount: number;
  totalBytes: number;
  version: string;
  priceCents: number;
  visibility: GameVisibility;
  scanStatus?: 'accepted' | 'rejected';
  ratingAvg: number;
  ratingCount: number;
  playCount: number;
  featured: boolean;
  trending: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  isBuiltIn?: boolean;
}

export interface GameReview {
  id: string;
  gameId: string;
  authorUid: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAtMs: number;
}

export interface LibraryEntry {
  id: string;
  uid: string;
  gameId: string;
  favorite: boolean;
  playCount: number;
  lastPlayedAtMs: number;
}

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio?: string;
  isDeveloper: boolean;
  studioName?: string;
  followersCount: number;
  publishedCount: number;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  emailVerified: boolean;
  preferredLanguage: string;
  theme?: PorsterTheme;
  publishLockedUntilMs?: number;
}

export type CommunityCategory = 'Devlog' | 'Showcase' | 'Feedback' | 'Tournament';

export interface CommunityPost {
  id: string;
  authorUid: string;
  authorName: string;
  category: CommunityCategory;
  title: string;
  body: string;
  gameId?: string;
  likesCount: number;
  createdAtMs: number;
}

export interface PorsterNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAtMs: number;
}

export interface LocalHtmlGame {
  id: string;
  name: string;
  relativePath: string;
  sizeBytes: number;
  htmlContent: string;
}
