export type User = {
  id: string;
  handle: string;
  displayName: string;
  bio: string;
  links?: string[];
  avatarUrl: string | null;
  createdAt: string;
  role?: Role | null;
  admin?: boolean;
  automated?: boolean;
  category?: string;
  followers?: number;
  following?: number;
  viewer?: { following: boolean; blocked: boolean; muted: boolean };
};

export type Suggestion = User & { reason: string };
export type FeedMode = "all" | "following";
export type UserPage = { users: User[]; cursor: string | null };

export type Proof = { sha256: string; signedAt: string; signer: string };

export type Media = {
  id: string;
  kind: "image" | "video";
  contentType: string;
  width: number;
  height: number;
  url: string;
  posterUrl?: string | null;
  captionsUrl?: string | null;
  alt?: string;
  sha256: string;
  proof: Proof;
};

export type Post = {
  id: string;
  author: User;
  caption: string;
  media: Media[];
  createdAt: string;
  editedAt?: string | null;
  via?: "app" | "agent";
  url: string;
  likeCount: number;
  commentCount: number;
  viewCount: number;
  repostCount: number;
  viewer: { liked: boolean; saved: boolean; reposted: boolean };
  why?: { rule: string; text: string };
  repostedBy?: { handle: string; name: string };
  labels: { aiMade: boolean; sensitive: boolean };
};

export type FeedRule = { id: string; template: string; source: string; emittedBy: "api" | "app" };

export type ViewLedger = {
  postId: string;
  viewCount: number;
  plays: number;
  followers: number;
  newAccounts: number;
  sameDevice: number;
  sameNetwork: number;
  rule: string;
  ledger: { viewer: string; hour: string; follower: boolean; accountAge: string; plays: number; sameDevice: boolean; sameNetwork: boolean }[];
  more: boolean;
};

export type Comment = { id: string; postId: string; parentId: string | null; author: User; body: string; createdAt: string; replies: Comment[] };

export type NotificationKind = "like" | "comment" | "reply" | "follow" | "spotted" | "checked" | "mention" | "repost" | "mod_action";

export type Notification = {
  id: string;
  kind: NotificationKind;
  actor: User;
  count: number;
  postId: string | null;
  thumbUrl: string | null;
  commentId: string | null;
  modActionId?: string | null;
  preview: string | null;
  createdAt: string;
  read: boolean;
};

export type AppealStatus = "open" | "upheld" | "reversed";

export type ModAction = {
  id: string;
  action: "remove_post" | "appeal_upheld" | "appeal_reversed";
  targetKind: string;
  target: string;
  rule: string;
  reason: string;
  moderator: string;
  createdAt: string;
  appealOf: string | null;
  appeal: { status: AppealStatus; decidedAt: string | null } | null;
};

export type Invite = {
  code: string;
  url: string;
  uses: number;
  maxUses: number;
  createdAt: string;
  joined: { handle: string; displayName: string }[];
};

export type ProtectPlan = { plan: "free" | "creator" | "pro"; planUntil: string | null; optedIn: boolean; split: 50 | 80; instagramUrl?: string | null; note?: string | null };
export type ProtectOptInInput = { instagramUrl?: string; note?: string };

export type SpottedCopy = {
  id: string;
  postId: string;
  url: string;
  email: string | null;
  status: "new" | "filed" | "dismissed";
  reportId: string | null;
  createdAt: string;
  updatedAt: string | null;
  thumbUrl: string | null;
};

export type FoundCopy = {
  id: string;
  postId: string;
  url: string;
  title: string;
  site: string;
  thumbnail: string | null;
  reason: string;
  status: "new" | "reported" | "dismissed";
  reportId: string | null;
  foundAt: string;
};

export type TakedownStatus = "ready" | "sent" | "removed" | "still_up" | "counter_notice" | "rejected";

export type Takedown = {
  id: string;
  reportId: string;
  postId: string;
  url: string;
  site: string;
  method: "form" | "email";
  status: TakedownStatus;
  rejectReason: string | null;
  createdAt: string;
  sentAt: string | null;
  removedAt: string | null;
  daysToRemoval: number | null;
  receiptUrl: string | null;
};

export type TakedownPreview = {
  takedown: Takedown | null;
  authorization: { required: boolean; version: string; text: string; name: string | null };
  recipient: { site: string; method: "form" | "email" };
  notice: string;
};

export type TakedownSignature = { name: string; agree: true; version: string };

export type FlagReason = "spam" | "harassment" | "hate" | "violence" | "nudity" | "self_harm" | "impersonation" | "scam" | "other";

export type SearchKind = "people" | "posts";

export type Role = "admin" | "mod" | "creator";
export type SettableRole = "member" | "mod" | "creator";
export type ChatUser = { id: string; handle: string | null; displayName: string; avatarUrl: string | null; role?: Role | null };
export type ChatMessage = { id: string; user: ChatUser; body: string; createdAt: string; mine: boolean; deleted: boolean; postId?: string | null; post?: Post | null };
export type Channel = { id: string; name: string; topic: string; slowSeconds: number; unread: boolean };
export type DmThread = { id: string; with: ChatUser; accepted: boolean; theyAccepted: boolean; muted?: boolean; lastAt: string; last: { body: string; mine: boolean; deleted: boolean } | null; unread: boolean };
export type ChatPage = { messages: ChatMessage[]; before: string | null; latest: string | null; moderator?: boolean; thread?: DmThread };
export type ChatRoomRef = { kind: "channel" | "dm"; id: string };
export type DmFrom = "everyone" | "following" | "nobody";
export type ChatSettings = { dmFrom: DmFrom; channelsHidden: boolean };
export type DmWith = { user: ChatUser; thread: DmThread | null; canMessage: boolean; reason: string | null };

export type PickedFile = { uri: string; mimeType: string; fileSize: number; width: number; height: number; kind: "image" | "video"; seconds?: number };

export class ApiError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export interface Sponsor {
  name: string;
  url: string | null;
  line: string | null;
}

export interface FundCards {
  banners: Sponsor[];
  feedCards: { on: boolean; posts: number; needed: number; every: number };
}

export interface Backend {
  authStart(email: string, invite?: string): Promise<void>;
  authVerify(email: string, code: string): Promise<{ token: string; user: User; isNew: boolean }>;
  setHandle(input: { handle: string; displayName: string }): Promise<User>;
  me(): Promise<User>;
  adminUsers(q: string): Promise<User[]>;
  setRole(handle: string, role: SettableRole): Promise<User>;
  logout(): Promise<void>;
  deleteAccount(): Promise<void>;
  exportData(): Promise<{ filename: string; json: string }>;
  feed(cursor?: string | null, mode?: FeedMode): Promise<{ posts: Post[]; cursor: string | null }>;
  post(id: string): Promise<Post>;
  updatePost(id: string, caption: string): Promise<Post>;
  deletePost(id: string): Promise<void>;
  tag(tag: string, cursor?: string | null): Promise<{ posts: Post[]; cursor: string | null }>;
  profile(handle: string, cursor?: string | null): Promise<{ user: User; posts: Post[]; cursor: string | null }>;
  uploadMedia(file: PickedFile, onProgress?: (share: number) => void): Promise<Media>;
  createPost(input: { mediaIds: string[]; caption: string; alt?: Record<string, string>; aiMade?: boolean; sensitive?: boolean; draft?: boolean }): Promise<Post>;
  setPostLabels(id: string, labels: { aiMade?: boolean; sensitive?: boolean }): Promise<Post>;
  drafts(): Promise<Post[]>;
  publishDraft(id: string, caption?: string): Promise<Post>;
  listInvites(): Promise<{ invites: Invite[]; limit: number; open?: boolean }>;
  createInvite(maxUses?: number): Promise<{ code: string; url: string }>;
  report(input: { postId: string; url: string; note: string }): Promise<{ id: string }>;
  takedownPreview(reportId: string): Promise<TakedownPreview>;
  confirmTakedown(reportId: string, authorization?: TakedownSignature): Promise<Takedown>;
  takedowns(): Promise<Takedown[]>;
  protectMe(): Promise<ProtectPlan>;
  protectOptIn(input?: ProtectOptInInput): Promise<ProtectPlan>;
  protectOptOut(): Promise<ProtectPlan>;
  foundCopies(): Promise<FoundCopy[]>;
  dismissCopy(id: string): Promise<void>;
  takedownCopy(id: string): Promise<FoundCopy>;
  scanNow(): Promise<void>;
  spotted(): Promise<SpottedCopy[]>;
  spotCopy(postId: string, url: string): Promise<{ duplicate: boolean }>;
  handleSpotted(id: string, action: "file" | "dismiss"): Promise<SpottedCopy>;
  proof(postId: string): Promise<PostProof>;
  reports(): Promise<CopyReport[]>;
  modReports(): Promise<CopyReport[]>;
  setReportStatus(id: string, status: ReportStatus): Promise<CopyReport>;
  suggestions(): Promise<Suggestion[]>;
  modLog(cursor?: string | null): Promise<{ actions: ModAction[]; cursor: string | null }>;
  modAction(id: string): Promise<{ action: ModAction; canAppeal: boolean }>;
  appealModAction(id: string, text: string): Promise<void>;
  follow(handle: string): Promise<User>;
  unfollow(handle: string): Promise<User>;
  followers(handle: string, cursor?: string | null): Promise<UserPage>;
  following(handle: string, cursor?: string | null): Promise<UserPage>;
  block(handle: string): Promise<User>;
  unblock(handle: string): Promise<User>;
  mute(handle: string): Promise<User>;
  unmute(handle: string): Promise<User>;
  blocks(cursor?: string | null): Promise<UserPage>;
  mutes(cursor?: string | null): Promise<UserPage>;
  like(postId: string): Promise<{ liked: boolean; likeCount: number }>;
  unlike(postId: string): Promise<{ liked: boolean; likeCount: number }>;
  save(postId: string): Promise<{ saved: boolean }>;
  unsave(postId: string): Promise<{ saved: boolean }>;
  saved(cursor?: string | null): Promise<{ posts: Post[]; cursor: string | null }>;
  repost(postId: string): Promise<{ reposted: boolean; repostCount: number }>;
  unrepost(postId: string): Promise<{ reposted: boolean; repostCount: number }>;
  view(postId: string, device?: string): Promise<{ viewCount: number }>;
  views(postId: string): Promise<ViewLedger>;
  comments(postId: string, cursor?: string | null): Promise<{ comments: Comment[]; cursor: string | null; total: number }>;
  addComment(input: { postId: string; body: string; parentId?: string }): Promise<Comment>;
  deleteComment(id: string): Promise<void>;
  notifications(cursor?: string | null): Promise<{ notifications: Notification[]; cursor: string | null; unread: number }>;
  unreadCount(): Promise<number>;
  markNotificationsRead(ids?: string[]): Promise<number>;
  search(q: string, kind: SearchKind, cursor?: string | null): Promise<{ users: User[]; posts: Post[]; cursor: string | null }>;
  updateProfile(input: { displayName?: string; bio?: string; links?: string[]; avatarMediaId?: string | null; automated?: boolean }): Promise<User>;
  fund(): Promise<FundCards | null>;
  feedRules(): Promise<FeedRule[]>;
  flag(input: { targetType: "post" | "user"; targetId: string; reason: FlagReason; note: string }): Promise<void>;
  channels(): Promise<Channel[]>;
  roomMessages(room: ChatRoomRef, page?: { after?: string | null; before?: string | null }): Promise<ChatPage>;
  sendMessage(room: ChatRoomRef, body: string, postId?: string): Promise<ChatMessage>;
  deleteMessage(room: ChatRoomRef, messageId: string): Promise<void>;
  markRoomRead(room: ChatRoomRef): Promise<void>;
  flagMessage(input: { kind: "channel" | "dm"; messageId: string; reason: FlagReason; note: string }): Promise<void>;
  threads(box: "inbox" | "requests"): Promise<DmThread[]>;
  startThread(handle: string, body: string, postId?: string): Promise<{ thread: DmThread; message: ChatMessage }>;
  acceptThread(id: string): Promise<DmThread>;
  hideThread(id: string): Promise<void>;
  dmUnread(): Promise<{ inbox: number; requests: number }>;
  importPreview(from: string): Promise<{ label: string; items: ImportItem[] }>;
  connectors(): Promise<{ connectors: ImportConnector[]; locked: { name: string; why: string }[] }>;
  importPosts(input: { from: string; limit?: number; only?: string[]; autoPost?: boolean; rules?: ImportRules }): Promise<{ imported: number; skipped: { item: string; why: string }[] }>;
  sources(): Promise<ImportSource[]>;
  setSource(from: string, autoPost: boolean, rules?: ImportRules): Promise<ImportSource>;
  removeSource(id: string): Promise<void>;
  liveUrl(room: ChatRoomRef | { kind: "me"; id?: string }): Promise<string | null>;
  chatSettings(): Promise<ChatSettings>;
  saveChatSettings(input: Partial<ChatSettings>): Promise<ChatSettings>;
  dmWith(handle: string): Promise<DmWith>;
  muteThread(id: string, muted: boolean): Promise<DmThread>;
  fundPage(): Promise<Fund>;
  fundMonth(month: string): Promise<FundStatement>;
  earnings(): Promise<Earnings>;
  watch(postId: string, seconds: number): Promise<number>;
}

export type ImportItem = { id: string; url: string; date: string | null; caption: string; photos: number; videos: number; thumb: string | null; onEmera: string | null };
export type ImportConnector = { id: string; name: string; example: string };
export type ImportRules = { media: "any" | "photos" | "videos"; tag?: string };
export type ImportSource = { id: string; from: string; kind: string; label: string; autoPost: boolean; rules: ImportRules; since: string; lastChecked: string | null; lastError: string | null };

export type FundRules = { version: string; creatorShare: number; photoCapS: number; videoCapS: number; creatorCapS: number; minViewerAgeH: number; heartbeatMaxS: number; payoutMinCents: number; closeDay: number };

export type FundMonth = {
  month: string;
  status: "open" | "closed";
  sponsoredCents: number;
  carryInCents: number;
  creatorPoolCents: number;
  emeraCents: number;
  totalSeconds: number;
  creators: number;
  sponsors: number;
  closedAt: string | null;
  sha256: string | null;
};

export type FundSponsor = { name: string; url: string | null; amountCents: number };

export type Sponsorship = { id: string; sponsorName: string; sponsorUrl: string | null; month: string; amountCents: number; status: "pledged" | "paid" | "refunded"; createdAt: string };

export type FundShare = { handle: string | null; seconds: number; sharePpm: number; amountCents: number };

export type FundStatement = FundMonth & { rulesVersion: string; sponsorships: Sponsorship[]; shares: FundShare[]; carryOutCents: number };

export type Fund = { rules: FundRules; month: FundMonth; sponsors: FundSponsor[]; history: FundMonth[] };

export type Earnings = {
  rules: FundRules;
  thisMonth: { month: string; seconds: number; totalSeconds: number; sharePpm: number; estimateCents: number };
  months: { month: string; seconds: number; sharePpm: number; amountCents: number }[];
  balanceCents: number;
  topPosts: { post: Post; seconds: number }[];
};

export type ReportStatus = "sent" | "filing" | "taken_down" | "not_removed";
export type CopyReport = { id: string; postId: string; url: string; note: string; status: ReportStatus; createdAt: string; updatedAt: string; thumbUrl: string | null; reporter?: string };
export type PostProof = {
  postId: string;
  author: { handle: string | null; displayName: string; role: Role | null; verifiedBy: "email"; automated?: boolean };
  via?: "app" | "agent";
  firstPostedAt: string;
  files: { total: number; intact: number };
  aiMade?: boolean;
  imported: { from: string | null; link: string | null; originalDate: string } | null;
};
