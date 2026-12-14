export type PlayInput = {
  clientId: string;
  setNumber: number;
  scoreFor: number;
  scoreAgainst: number;
  actionLabel: string | null;
  note: string | null;
  wallClock: string;
  updatedAt: string;
  deleted?: boolean;
  pending?: boolean;
  gameId?: string;
};

export type OutputDTO = {
  id: string;
  kind: string;
  status: string;
  progress: number;
  error: string | null;
  url: string | null;
  width: number | null;
  height: number | null;
  keyframes: { t: number; x: number; preset?: string }[] | null;
};

export type ClipDTO = {
  id: string;
  clientId: string;
  gameId: string;
  setNumber: number;
  scoreFor: number;
  scoreAgainst: number;
  actionLabel: string | null;
  note: string | null;
  wallClock: string;
  updatedAt: string;
  isAnchor: boolean;
  anchorVideoSec: number | null;
  status: string;
  statusLabel: string;
  error: string | null;
  matchKind: string | null;
  matchNote: string | null;
  matchedFor: number | null;
  matchedAgainst: number | null;
  matchedSet: number | null;
  scoreAt: number | null;
  actionAt: number | null;
  startSec: number | null;
  endSec: number | null;
  contextStart: number | null;
  contextEnd: number | null;
  reviewStatus: string;
  rawUrl: string | null;
  thumbUrl: string | null;
  downloadName: string;
  outputs: OutputDTO[];
};

export type GameDTO = {
  id: string;
  playerId: string;
  opponent: string | null;
  gameDate: string | null;
  title: string | null;
  jerseyNumber: number;
  uniformColor: string;
  teamSide: "left" | "right";
  status: string;
  statusLabel: string;
  statusDetail: string | null;
  error: string | null;
  hasVideo: boolean;
  durationSec: number | null;
  width: number | null;
  height: number | null;
  previewUrl: string | null;
  videoUrl: string | null;
  scoreboard: { x: number; y: number; w: number; h: number } | null;
  awaitingScoreboard: boolean;
  playerName: string;
  position: string;
};

export type PlayerDTO = {
  id: string;
  name: string;
  jerseyNumber: number;
  uniformColor: string;
  position: string;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  facebookUrl: string | null;
  xUrl: string | null;
  youtubeUrl: string | null;
  gameCount: number;
};
