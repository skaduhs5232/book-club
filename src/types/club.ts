export type ThemeId =
  | "biblioteca-classica"
  | "cafe-literario"
  | "jardim-botanico"
  | "noite-de-leitura"
  | "caderno-minimal"
  | "lavanda-poetica"
  | "oceano-profundo"
  | "rose-vintage"
  | "floresta-noturna";

export type VibeTagId =
  | "flowing"
  | "impacted"
  | "steady"
  | "ready_for_meeting";

export type ReactionKey = "clap" | "coffee" | "heart" | "fire";

export type BookSource = "openlibrary" | "brasilapi" | "inventaire" | "manual";

export interface BookMetadata {
  title: string;
  author: string;
  totalPages: number;
  coverUrl?: string | null;
  isbn?: string | null;
  publishedYear?: number | null;
  publisher?: string | null;
  source: BookSource;
}

export interface MeetingInfo {
  dateIso: string;
  timeLabel: string;
  locationOrLink: string;
  notes?: string;
}

export interface CurrentReadingCycle {
  cycleId: string;
  book: BookMetadata;
  startDateIso: string;
  deadlineDateIso: string;
  meeting: MeetingInfo;
}

export interface RouletteSpinState {
  spinId: string;
  seed: number;
  slicesOrder: string[];
  winnerBookId: string;
  winnerIndex: number;
  spunByUid: string;
  spunByName: string;
  spunAtIso: string;
}

export interface Club {
  id: string;
  name: string;
  description: string;
  coverUrl?: string | null;
  inviteCode: string;
  creatorId: string;
  leaderUids?: string[];
  memberUids: string[];
  memberCount: number;
  maxBooksPerMember: number;
  currentCycle: CurrentReadingCycle | null;
  activeRouletteSpin?: RouletteSpinState | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ClubMember {
  uid: string;
  displayName: string;
  photoURL?: string | null;
  avatarColor: string;
  role: "creator" | "leader" | "member";
  currentPage: number;
  progressPercent: number;
  lastVibe?: VibeTagId | null;
  lastCheckinAtIso?: string | null;
  joinedAtIso: string;
}

export interface ProgressCheckin {
  id: string;
  cycleId: string;
  uid: string;
  memberName: string;
  memberPhoto?: string | null;
  memberColor: string;
  previousPage: number;
  newPage: number;
  progressPercent: number;
  vibeTag?: VibeTagId | null;
  reactions: Record<ReactionKey, string[]>;
  createdAtIso: string;
}

export interface ExtensionRequest {
  id: string;
  cycleId: string;
  requestedByUid: string;
  requestedByName: string;
  requestedExtraDays: number;
  previousDeadlineIso: string;
  proposedDeadlineIso: string;
  proposedMeetingDateIso?: string | null;
  reason?: string;
  supporterUids: string[];
  status: "pending" | "approved" | "dismissed";
  resolvedBy?: "majority" | "creator" | null;
  createdAtIso: string;
  resolvedAtIso?: string | null;
}

export interface WishlistBook {
  id: string;
  title: string;
  author: string;
  totalPages: number;
  coverUrl?: string | null;
  isbn?: string | null;
  source: BookSource;
  addedByUid: string;
  addedByName: string;
  addedByPhoto?: string | null;
  addedByColor: string;
  status: "active" | "reading" | "read";
  createdAtIso: string;
}

export interface ArchivedCycle {
  id: string;
  book: BookMetadata;
  startedAtIso: string;
  finishedAtIso: string;
  completedCount: number;
  memberCountAtFinish: number;
  averageProgressPercent: number;
}

export interface InvitePreview {
  inviteCode: string;
  clubId: string;
  clubName: string;
  description: string;
  coverUrl?: string | null;
  creatorId: string;
  memberCount: number;
  updatedAtIso: string;
}

export const VIBE_OPTIONS: Array<{
  id: VibeTagId;
  label: string;
  shortLabel: string;
}> = [
  {
    id: "flowing",
    label: "Leitura fluindo rápido",
    shortLabel: "Fluindo rápido",
  },
  {
    id: "impacted",
    label: "Impactado(a) com a história",
    shortLabel: "Impactado(a)",
  },
  {
    id: "steady",
    label: "Lendo aos poucos no meu ritmo",
    shortLabel: "No meu ritmo",
  },
  {
    id: "ready_for_meeting",
    label: "Guardando tudo para o encontro!",
    shortLabel: "Pronto pro encontro",
  },
];
