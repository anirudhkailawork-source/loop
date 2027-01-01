/** What the API sends to the browser. Dates arrive as text. */

export type Role = 'owner' | 'admin' | 'member';
export type Span = { start: number; end: number };
export type Line = { at: number; end: number; text: string };

export type Question = { at_ms: number; kind: 'approve' | 'choice' | 'text'; prompt: string; options: string[] };
export type Ask = Question & { id: string };
/** `person` tells two unnamed people apart. Only the sender gets it. */
export type Answer = { ask_id: string; author: string; choice: string | null; body: string; created_at: string; person?: number };
export type Comment = {
  id: string;
  parent_id: string | null;
  author: string;
  body: string;
  at_ms: number;
  resolved_at: string | null;
  created_at: string;
  mine: boolean;
};
export type Chapter = { id: string; at_ms: number; title: string };

/** One video with everything said about it. */
export type Watched = {
  video: {
    id: string;
    title: string;
    description: string;
    status: 'recording' | 'ready';
    duration_ms: number;
    width: number;
    height: number;
    has_poster: boolean;
    transcript: Line[];
    version: number;
    wanted: number;
    outcome: string | null;
    closed_at: string | null;
    created_at: string;
    updated_at: string;
    guest_name: string | null;
    visibility?: 'private' | 'workspace';
    folder_id?: string | null;
  };
  sender: string;
  owner: boolean;
  named: boolean;
  can_comment: boolean;
  can_download: boolean;
  asks: Ask[];
  answers: Answer[];
  comments: Comment[];
  chapters: Chapter[];
};

/** A video as the library lists it. */
export type VideoSummary = {
  id: string;
  title: string;
  status: 'recording' | 'ready';
  folder_id: string | null;
  duration_ms: number;
  has_poster: boolean;
  updated_at: string;
  created_at: string;
  closed_at: string | null;
  wanted: number;
  guest_name: string | null;
  mine: boolean;
  owner: string;
  words: string | null;
  asks: number;
  answered: number;
  owed: number;
  comments: number;
  stalled: boolean | null;
  pieces: number;
};
export type Member = { id: string; name: string; email: string; role: Role };
export type VideoRequest = { id: string; token: string; title: string; expires_at: string; replies: number };
export type Named = { id: string; name: string };

export type Workspace = {
  role: Role;
  me: string;
  space: Named & { invite: string | null };
  videos: VideoSummary[];
  members: Member[];
  requests: VideoRequest[];
  folders: Named[];
  spaces: Named[];
  used: number;
};

export type ShareLink = {
  id: string;
  token: string;
  label: string;
  locked: boolean;
  expires_at: string | null;
  max_views: number | null;
  ask_name: boolean;
  allow_comments: boolean;
  allow_download: boolean;
  revoked_at: string | null;
  views: number;
};
export type Viewing = { id: string; viewer: string; label: string | null; created_at: string; percent: number };
export type Insights = { links: ShareLink[]; views: Viewing[]; curve: number[] };
