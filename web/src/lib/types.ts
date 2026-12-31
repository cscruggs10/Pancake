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

export type EditDTO = {
  id: string;
  clipId: string;
  gameId: string;
  status: string;
  progress: number;
  error: string | null;
  aspect: "wide" | "vertical";
  framing: string;
  title: string | null;
  startSec: number;
  endSec: number;
  durationSec: number;
  videoUrl: string | null;
  posterUrl: string | null;
  sourcePosterUrl: string | null;
  downloadUrl: string | null;
  downloadName: string;
  createdAt: string;
  activities: ClipActivityDTO[];
  source: {
    setNumber: number;
    scoreFor: number;
    scoreAgainst: number;
    actionLabel: string | null;
    note: string | null;
    playerName: string | null;
  };
};

export type ClipActivityDTO = {
  id: string;
  kind: string;
  platform: string | null;
  actorName: string;
  createdAt: string;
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
  stage: string;
  startOffset: number;
  endOffset: number;
  editAspect: string | null;
  editScoreStrip: boolean;
  editFraming: string | null;
  editCaption: string | null;
  editUrl: string | null;
  rawUrl: string | null;
  thumbUrl: string | null;
  posterUrl: string | null;
  previewUrl: string | null;
  previewStartSec: number | null;
  downloadUrl: string | null;
  downloadName: string;
  outputs: OutputDTO[];
  activities: ClipActivityDTO[];
  work?: WorkDTO | null;
};

export type WorkDTO = {
  jobId: string;
  status: string;
  progress: number;
  message: string | null;
  createdAt: string;
  heartbeatAt: string;
};

export type TournamentDTO = {
  id: string;
  name: string;
  startsOn: string | null;
  endsOn: string | null;
  location: string | null;
  createdAt: string;
};

export type GameDTO = {
  id: string;
  tournamentId: string | null;
  playerId: string;
  teamName: string | null;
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
  previewUrls: string[];
  previewIndex: number;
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
