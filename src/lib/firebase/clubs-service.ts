import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  limit,
  type Unsubscribe,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { getFirebaseDb } from "@/lib/firebase/client";
import {
  calculateProgressPercent,
  clampPage,
} from "@/lib/domain/pace";
import { buildInterleavedRoulette } from "@/lib/domain/roulette";
import { generateInviteCode, pickAvatarColor } from "@/lib/utils";
import type {
  ArchivedCycle,
  BookMetadata,
  Club,
  ClubMember,
  CurrentReadingCycle,
  ExtensionRequest,
  InvitePreview,
  MeetingInfo,
  ProgressCheckin,
  ReactionKey,
  RouletteSpinState,
  ThemeId,
  VibeTagId,
  WishlistBook,
} from "@/types/club";

export interface UserPreferencesDoc {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  preferredTheme?: ThemeId;
  lastActiveClubId?: string | null;
  updatedAtIso: string;
}

export async function syncUserProfile(
  user: User,
  patch?: Partial<Pick<UserPreferencesDoc, "preferredTheme" | "lastActiveClubId">>
): Promise<void> {
  const db = getFirebaseDb();
  const ref = doc(db, "users", user.uid);
  await setDoc(
    ref,
    {
      uid: user.uid,
      displayName: user.displayName || user.email?.split("@")[0] || "Leitor(a)",
      email: user.email || "",
      photoURL: user.photoURL || null,
      ...patch,
      updatedAtIso: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function getUserProfile(
  uid: string
): Promise<UserPreferencesDoc | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return snap.data() as UserPreferencesDoc;
}

export function subscribeToUserClubs(
  uid: string,
  onData: (clubs: Club[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(
    collection(db, "clubs"),
    where("memberUids", "array-contains", uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((docSnap) => ({ ...(docSnap.data() as Club), id: docSnap.id }))
        .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribeToClubSubcollections(
  clubId: string,
  handlers: {
    onMembers: (members: ClubMember[]) => void;
    onWishlist: (books: WishlistBook[]) => void;
    onCheckins: (checkins: ProgressCheckin[]) => void;
    onExtensions: (extensions: ExtensionRequest[]) => void;
    onArchivedCycles: (cycles: ArchivedCycle[]) => void;
    onError?: (err: Error) => void;
  }
): Unsubscribe {
  const db = getFirebaseDb();

  const unsubMembers = onSnapshot(
    collection(db, "clubs", clubId, "members"),
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as ClubMember)
        .sort((a, b) => b.progressPercent - a.progressPercent);
      handlers.onMembers(items);
    },
    (err) => handlers.onError?.(err)
  );

  const unsubWishlist = onSnapshot(
    query(
      collection(db, "clubs", clubId, "wishlist"),
      orderBy("createdAtIso", "asc")
    ),
    (snap) => {
      handlers.onWishlist(
        snap.docs.map((d) => ({ ...(d.data() as WishlistBook), id: d.id }))
      );
    },
    (err) => handlers.onError?.(err)
  );

  const unsubCheckins = onSnapshot(
    query(
      collection(db, "clubs", clubId, "checkins"),
      orderBy("createdAtIso", "desc"),
      limit(25)
    ),
    (snap) => {
      handlers.onCheckins(
        snap.docs.map((d) => ({ ...(d.data() as ProgressCheckin), id: d.id }))
      );
    },
    (err) => handlers.onError?.(err)
  );

  const unsubExtensions = onSnapshot(
    query(
      collection(db, "clubs", clubId, "extensions"),
      orderBy("createdAtIso", "desc"),
      limit(20)
    ),
    (snap) => {
      handlers.onExtensions(
        snap.docs.map((d) => ({ ...(d.data() as ExtensionRequest), id: d.id }))
      );
    },
    (err) => handlers.onError?.(err)
  );

  const unsubCycles = onSnapshot(
    query(
      collection(db, "clubs", clubId, "cycles"),
      orderBy("finishedAtIso", "desc"),
      limit(30)
    ),
    (snap) => {
      handlers.onArchivedCycles(
        snap.docs.map((d) => ({ ...(d.data() as ArchivedCycle), id: d.id }))
      );
    },
    (err) => handlers.onError?.(err)
  );

  return () => {
    unsubMembers();
    unsubWishlist();
    unsubCheckins();
    unsubExtensions();
    unsubCycles();
  };
}

export async function createClub(params: {
  user: User;
  name: string;
  description: string;
  coverUrl?: string | null;
  maxBooksPerMember?: number;
}): Promise<Club> {
  const db = getFirebaseDb();
  const { user, name, description, coverUrl = null, maxBooksPerMember = 3 } = params;

  // Ensure collision-free 6-char invite code
  let inviteCode = generateInviteCode(6);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const existing = await getDoc(doc(db, "invites", inviteCode));
    if (!existing.exists()) break;
    inviteCode = generateInviteCode(6);
  }

  const clubRef = doc(collection(db, "clubs"));
  const nowIso = new Date().toISOString();
  const displayName =
    user.displayName || user.email?.split("@")[0] || "Participante";

  const clubData: Club = {
    id: clubRef.id,
    name: name.trim(),
    description: description.trim(),
    coverUrl,
    inviteCode,
    creatorId: user.uid,
    leaderUids: [user.uid],
    memberUids: [user.uid],
    memberCount: 1,
    maxBooksPerMember,
    currentCycle: null,
    activeRouletteSpin: null,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  const creatorMember: ClubMember = {
    uid: user.uid,
    displayName,
    photoURL: user.photoURL || null,
    avatarColor: pickAvatarColor(user.uid),
    role: "creator",
    currentPage: 0,
    progressPercent: 0,
    lastVibe: null,
    lastCheckinAtIso: null,
    joinedAtIso: nowIso,
  };

  const inviteData: InvitePreview = {
    inviteCode,
    clubId: clubRef.id,
    clubName: clubData.name,
    description: clubData.description,
    coverUrl,
    creatorId: user.uid,
    memberCount: 1,
    updatedAtIso: nowIso,
  };

  const batch = writeBatch(db);
  batch.set(clubRef, clubData);
  batch.set(doc(db, "clubs", clubRef.id, "members", user.uid), creatorMember);
  batch.set(doc(db, "invites", inviteCode), inviteData);
  await batch.commit();

  return clubData;
}

export async function getInvitePreview(
  rawCode: string
): Promise<InvitePreview | null> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return null;
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "invites", code));
  if (!snap.exists()) return null;
  return snap.data() as InvitePreview;
}

export async function joinClubByInviteCode(params: {
  rawCode: string;
  user: User;
}): Promise<string> {
  const code = params.rawCode.trim().toUpperCase();
  if (!code) {
    throw new Error("Informe um código de convite válido.");
  }

  const db = getFirebaseDb();
  const inviteRef = doc(db, "invites", code);
  const inviteSnap = await getDoc(inviteRef);

  if (!inviteSnap.exists()) {
    throw new Error("Código de convite não encontrado. Confira com seu clube.");
  }

  const invite = inviteSnap.data() as InvitePreview;
  const clubRef = doc(db, "clubs", invite.clubId);
  const memberRef = doc(db, "clubs", invite.clubId, "members", params.user.uid);
  const nowIso = new Date().toISOString();

  await runTransaction(db, async (tx) => {
    const clubSnap = await tx.get(clubRef);
    if (!clubSnap.exists()) {
      throw new Error("Este clube não existe mais.");
    }
    const club = clubSnap.data() as Club;
    if (club.memberUids.includes(params.user.uid)) {
      return;
    }

    const nextUids = [...club.memberUids, params.user.uid];
    const displayName =
      params.user.displayName ||
      params.user.email?.split("@")[0] ||
      "Participante";

    const newMember: ClubMember = {
      uid: params.user.uid,
      displayName,
      photoURL: params.user.photoURL || null,
      avatarColor: pickAvatarColor(params.user.uid),
      role: "member",
      currentPage: 0,
      progressPercent: 0,
      lastVibe: null,
      lastCheckinAtIso: null,
      joinedAtIso: nowIso,
    };

    tx.update(clubRef, {
      memberUids: nextUids,
      memberCount: nextUids.length,
      updatedAtIso: nowIso,
    });
    tx.set(memberRef, newMember);
    tx.update(inviteRef, {
      memberCount: nextUids.length,
      updatedAtIso: nowIso,
    });
  });

  return invite.clubId;
}

export async function updateClubSettings(params: {
  club: Club;
  name: string;
  description: string;
  coverUrl?: string | null;
  maxBooksPerMember: number;
}): Promise<void> {
  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);
  const clubRef = doc(db, "clubs", params.club.id);
  const inviteRef = doc(db, "invites", params.club.inviteCode);

  batch.update(clubRef, {
    name: params.name.trim(),
    description: params.description.trim(),
    coverUrl: params.coverUrl ?? null,
    maxBooksPerMember: params.maxBooksPerMember,
    updatedAtIso: nowIso,
  });

  batch.update(inviteRef, {
    clubName: params.name.trim(),
    description: params.description.trim(),
    coverUrl: params.coverUrl ?? null,
    updatedAtIso: nowIso,
  });

  await batch.commit();
}

export async function startOrUpdateReadingCycle(params: {
  club: Club;
  members: ClubMember[];
  wishlist: WishlistBook[];
  book: BookMetadata;
  deadlineDateIso: string;
  meeting: MeetingInfo;
  mode: "new_cycle" | "edit_current";
  winningWishlistBookId?: string | null;
}): Promise<void> {
  const db = getFirebaseDb();
  const {
    club,
    members,
    wishlist,
    book,
    deadlineDateIso,
    meeting,
    mode,
    winningWishlistBookId,
  } = params;

  if (book.totalPages < 1) {
    throw new Error("O livro precisa ter pelo menos 1 página cadastrada.");
  }

  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);
  const clubRef = doc(db, "clubs", club.id);

  if (mode === "new_cycle" && club.currentCycle) {
    // Archive finished cycle to Estante do Clube
    const completedCount = members.filter((m) => m.progressPercent >= 100).length;
    const avgProgress =
      members.length > 0
        ? Math.round(
            members.reduce((acc, m) => acc + m.progressPercent, 0) /
              members.length
          )
        : 0;

    const archived: ArchivedCycle = {
      id: club.currentCycle.cycleId,
      book: club.currentCycle.book,
      startedAtIso: club.currentCycle.startDateIso,
      finishedAtIso: nowIso,
      completedCount,
      memberCountAtFinish: members.length,
      averageProgressPercent: avgProgress,
    };
    batch.set(
      doc(db, "clubs", club.id, "cycles", club.currentCycle.cycleId),
      archived
    );

    // Mark any previous wishlist item currently marked "reading" as "read"
    for (const item of wishlist) {
      if (item.status === "reading") {
        batch.update(doc(db, "clubs", club.id, "wishlist", item.id), {
          status: "read",
        });
      }
    }
  }

  const cycleId =
    mode === "edit_current" && club.currentCycle
      ? club.currentCycle.cycleId
      : `cycle-${Date.now()}`;

  const nextCycle: CurrentReadingCycle = {
    cycleId,
    book: {
      ...book,
      title: book.title.trim(),
      author: book.author.trim() || "Autor não informado",
      totalPages: Math.max(1, Math.round(book.totalPages)),
    },
    startDateIso:
      mode === "edit_current" && club.currentCycle
        ? club.currentCycle.startDateIso
        : nowIso,
    deadlineDateIso,
    meeting,
  };

  batch.update(clubRef, {
    currentCycle: nextCycle,
    activeRouletteSpin:
      mode === "new_cycle" ? null : club.activeRouletteSpin ?? null,
    updatedAtIso: nowIso,
  });

  if (winningWishlistBookId) {
    batch.update(doc(db, "clubs", club.id, "wishlist", winningWishlistBookId), {
      status: "reading",
    });
  }

  for (const member of members) {
    const memberRef = doc(db, "clubs", club.id, "members", member.uid);
    if (mode === "new_cycle" || !club.currentCycle) {
      batch.update(memberRef, {
        currentPage: 0,
        progressPercent: 0,
        lastVibe: null,
        lastCheckinAtIso: null,
      });
    } else {
      const clampedPage = clampPage(member.currentPage, nextCycle.book.totalPages);
      batch.update(memberRef, {
        currentPage: clampedPage,
        progressPercent: calculateProgressPercent(
          clampedPage,
          nextCycle.book.totalPages
        ),
      });
    }
  }

  await batch.commit();
}

export async function updateMemberProgress(params: {
  clubId: string;
  cycleId: string;
  totalPages: number;
  member: ClubMember;
  newPage: number;
  vibeTag?: VibeTagId | null;
}): Promise<{ clampedPage: number; progressPercent: number }> {
  const db = getFirebaseDb();
  const { clubId, cycleId, totalPages, member, newPage, vibeTag = null } = params;

  const clamped = clampPage(newPage, totalPages);
  const progressPercent = calculateProgressPercent(clamped, totalPages);
  const nowIso = new Date().toISOString();

  const batch = writeBatch(db);
  const memberRef = doc(db, "clubs", clubId, "members", member.uid);
  const checkinRef = doc(collection(db, "clubs", clubId, "checkins"));

  batch.update(memberRef, {
    currentPage: clamped,
    progressPercent,
    lastVibe: vibeTag,
    lastCheckinAtIso: nowIso,
  });

  const checkin: Omit<ProgressCheckin, "id"> = {
    cycleId,
    uid: member.uid,
    memberName: member.displayName,
    memberPhoto: member.photoURL ?? null,
    memberColor: member.avatarColor,
    previousPage: member.currentPage,
    newPage: clamped,
    progressPercent,
    vibeTag,
    reactions: {
      clap: [],
      coffee: [],
      heart: [],
      fire: [],
    },
    createdAtIso: nowIso,
  };

  batch.set(checkinRef, checkin);
  await batch.commit();

  return { clampedPage: clamped, progressPercent };
}

export async function toggleCheckinReaction(params: {
  clubId: string;
  checkinId: string;
  reaction: ReactionKey;
  uid: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const ref = doc(db, "clubs", params.clubId, "checkins", params.checkinId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const data = snap.data() as ProgressCheckin;
    const current = data.reactions?.[params.reaction] ?? [];
    const exists = current.includes(params.uid);
    const updatedList = exists
      ? current.filter((item) => item !== params.uid)
      : [...current, params.uid];

    tx.update(ref, {
      reactions: {
        clap: data.reactions?.clap ?? [],
        coffee: data.reactions?.coffee ?? [],
        heart: data.reactions?.heart ?? [],
        fire: data.reactions?.fire ?? [],
        [params.reaction]: updatedList,
      },
    });
  });
}

export async function requestDeadlineExtension(params: {
  club: Club;
  member: ClubMember;
  extraDays: number;
  proposedDeadlineIso: string;
  proposedMeetingDateIso?: string | null;
  reason?: string;
}): Promise<{ autoApproved: boolean }> {
  const {
    club,
    member,
    extraDays,
    proposedDeadlineIso,
    proposedMeetingDateIso = null,
    reason = "",
  } = params;

  if (!club.currentCycle) {
    throw new Error("Não há um ciclo de leitura ativo para prorrogar.");
  }

  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();
  const reachedImmediateMajority = 1 > Math.floor(club.memberCount / 2);

  const extRef = doc(collection(db, "clubs", club.id, "extensions"));
  const payload: Omit<ExtensionRequest, "id"> = {
    cycleId: club.currentCycle.cycleId,
    requestedByUid: member.uid,
    requestedByName: member.displayName,
    requestedExtraDays: extraDays,
    previousDeadlineIso: club.currentCycle.deadlineDateIso,
    proposedDeadlineIso,
    proposedMeetingDateIso,
    reason: reason.trim(),
    supporterUids: [member.uid],
    status: reachedImmediateMajority ? "approved" : "pending",
    resolvedBy: reachedImmediateMajority ? "majority" : null,
    createdAtIso: nowIso,
    resolvedAtIso: reachedImmediateMajority ? nowIso : null,
  };

  const batch = writeBatch(db);
  batch.set(extRef, payload);

  if (reachedImmediateMajority) {
    batch.update(doc(db, "clubs", club.id), {
      currentCycle: {
        ...club.currentCycle,
        deadlineDateIso: proposedDeadlineIso,
        meeting: {
          ...club.currentCycle.meeting,
          dateIso: proposedMeetingDateIso || club.currentCycle.meeting.dateIso,
        },
      },
      updatedAtIso: nowIso,
    });
  }

  await batch.commit();
  return { autoApproved: reachedImmediateMajority };
}

export async function supportOrApproveExtension(params: {
  clubId: string;
  extensionId: string;
  actorUid: string;
  forceCreatorApprove?: boolean;
  adjustedDeadlineIso?: string;
}): Promise<{ approvedNow: boolean }> {
  const db = getFirebaseDb();
  const clubRef = doc(db, "clubs", params.clubId);
  const extRef = doc(
    db,
    "clubs",
    params.clubId,
    "extensions",
    params.extensionId
  );

  let approvedNow = false;

  await runTransaction(db, async (tx) => {
    const [clubSnap, extSnap] = await Promise.all([
      tx.get(clubRef),
      tx.get(extRef),
    ]);
    if (!clubSnap.exists() || !extSnap.exists()) return;

    const club = clubSnap.data() as Club;
    const ext = extSnap.data() as ExtensionRequest;
    if (ext.status !== "pending" || !club.currentCycle) return;

    const nextSupporters = ext.supporterUids.includes(params.actorUid)
      ? ext.supporterUids
      : [...ext.supporterUids, params.actorUid];

    const isLeader =
      club.creatorId === params.actorUid ||
      Boolean(club.leaderUids?.includes(params.actorUid));
    const creatorAction = Boolean(params.forceCreatorApprove && isLeader);
    const majorityReached =
      nextSupporters.length > Math.floor(club.memberCount / 2);

    const nowIso = new Date().toISOString();
    const finalDeadline =
      params.adjustedDeadlineIso || ext.proposedDeadlineIso;

    if (creatorAction || majorityReached) {
      approvedNow = true;
      tx.update(extRef, {
        supporterUids: nextSupporters,
        proposedDeadlineIso: finalDeadline,
        status: "approved",
        resolvedBy: creatorAction ? "creator" : "majority",
        resolvedAtIso: nowIso,
      });

      tx.update(clubRef, {
        currentCycle: {
          ...club.currentCycle,
          deadlineDateIso: finalDeadline,
          meeting: {
            ...club.currentCycle.meeting,
            dateIso:
              params.adjustedDeadlineIso ||
              ext.proposedMeetingDateIso ||
              club.currentCycle.meeting.dateIso,
          },
        },
        updatedAtIso: nowIso,
      });
    } else {
      tx.update(extRef, {
        supporterUids: nextSupporters,
      });
    }
  });

  return { approvedNow };
}

export async function dismissExtensionRequest(params: {
  clubId: string;
  extensionId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(
    doc(db, "clubs", params.clubId, "extensions", params.extensionId),
    {
      status: "dismissed",
      resolvedAtIso: new Date().toISOString(),
    }
  );
}

export async function addWishlistBook(params: {
  club: Club;
  member: ClubMember;
  currentWishlist: WishlistBook[];
  book: BookMetadata;
}): Promise<void> {
  const { club, member, currentWishlist, book } = params;

  if (club.maxBooksPerMember > 0) {
    const activeByMember = currentWishlist.filter(
      (item) => item.addedByUid === member.uid && item.status === "active"
    ).length;
    if (activeByMember >= club.maxBooksPerMember) {
      throw new Error(
        `Você já tem ${activeByMember} indicações ativas na roleta (limite de ${club.maxBooksPerMember} por pessoa neste clube).`
      );
    }
  }

  const db = getFirebaseDb();
  const payload: Omit<WishlistBook, "id"> = {
    title: book.title.trim(),
    author: book.author.trim() || "Autor não informado",
    totalPages: Math.max(1, Math.round(book.totalPages || 1)),
    coverUrl: book.coverUrl ?? null,
    isbn: book.isbn ?? null,
    source: book.source,
    addedByUid: member.uid,
    addedByName: member.displayName,
    addedByPhoto: member.photoURL ?? null,
    addedByColor: member.avatarColor,
    status: "active",
    createdAtIso: new Date().toISOString(),
  };

  await setDoc(doc(collection(db, "clubs", club.id, "wishlist")), payload);
}

export async function updateWishlistBookStatus(params: {
  clubId: string;
  bookId: string;
  status: WishlistBook["status"];
}): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "clubs", params.clubId, "wishlist", params.bookId), {
    status: params.status,
  });
}

export async function removeWishlistBook(params: {
  clubId: string;
  bookId: string;
}): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, "clubs", params.clubId, "wishlist", params.bookId));
}

export async function triggerSynchronizedRouletteSpin(params: {
  clubId: string;
  activeBooks: WishlistBook[];
  actorUid: string;
  actorName: string;
}): Promise<RouletteSpinState> {
  const { clubId, activeBooks, actorUid, actorName } = params;
  if (activeBooks.length === 0) {
    throw new Error("Adicione pelo menos 1 livro ativo para girar a roleta.");
  }

  const randomArray = new Uint32Array(2);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(randomArray);
  } else {
    randomArray[0] = Math.floor(Math.random() * 1_000_000_000);
    randomArray[1] = Math.floor(Math.random() * 1_000_000_000);
  }

  const seed = randomArray[0] || Date.now();
  const interleaved = buildInterleavedRoulette(activeBooks, seed);
  const winnerIndex = randomArray[1] % interleaved.slices.length;
  const winner = interleaved.slices[winnerIndex];

  const spinState: RouletteSpinState = {
    spinId: `spin-${Date.now()}-${seed.toString(36)}`,
    seed,
    slicesOrder: interleaved.slices.map((item) => item.id),
    winnerBookId: winner.id,
    winnerIndex,
    spunByUid: actorUid,
    spunByName: actorName,
    spunAtIso: new Date().toISOString(),
  };

  const db = getFirebaseDb();
  await updateDoc(doc(db, "clubs", clubId), {
    activeRouletteSpin: spinState,
    updatedAtIso: spinState.spunAtIso,
  });

  return spinState;
}

export async function clearRouletteSpin(clubId: string): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "clubs", clubId), {
    activeRouletteSpin: null,
  });
}

export function isMemberClubLeader(
  club: Club | null | undefined,
  uid?: string | null,
  member?: ClubMember | null
): boolean {
  if (!club || !uid) return false;
  if (club.creatorId === uid) return true;
  if (club.leaderUids?.includes(uid)) return true;
  if (member && (member.role === "creator" || member.role === "leader")) {
    return true;
  }
  return false;
}

export async function setMemberLeadership(params: {
  club: Club;
  targetMember: ClubMember;
  makeLeader: boolean;
}): Promise<void> {
  const { club, targetMember, makeLeader } = params;
  if (targetMember.uid === club.creatorId && !makeLeader) {
    throw new Error("A pessoa que fundou o clube permanece sempre como líder.");
  }

  const db = getFirebaseDb();
  const baseLeaders = new Set<string>([
    club.creatorId,
    ...(club.leaderUids ?? []),
  ]);

  if (makeLeader) {
    baseLeaders.add(targetMember.uid);
  } else {
    baseLeaders.delete(targetMember.uid);
  }

  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  batch.update(doc(db, "clubs", club.id), {
    leaderUids: Array.from(baseLeaders),
    updatedAtIso: nowIso,
  });

  batch.update(doc(db, "clubs", club.id, "members", targetMember.uid), {
    role:
      targetMember.uid === club.creatorId
        ? "creator"
        : makeLeader
          ? "leader"
          : "member",
  });

  await batch.commit();
}

export async function completeMeetingAndUnlockRoulette(params: {
  club: Club;
  members: ClubMember[];
  wishlist: WishlistBook[];
}): Promise<void> {
  const { club, members, wishlist } = params;
  if (!club.currentCycle) return;

  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  const completedCount = members.filter((m) => m.progressPercent >= 100).length;
  const avgProgress =
    members.length > 0
      ? Math.round(
          members.reduce((acc, m) => acc + m.progressPercent, 0) / members.length
        )
      : 0;

  const archived: ArchivedCycle = {
    id: club.currentCycle.cycleId,
    book: club.currentCycle.book,
    startedAtIso: club.currentCycle.startDateIso,
    finishedAtIso: nowIso,
    completedCount,
    memberCountAtFinish: members.length,
    averageProgressPercent: avgProgress,
  };

  batch.set(
    doc(db, "clubs", club.id, "cycles", club.currentCycle.cycleId),
    archived
  );

  const currentTitleNorm = club.currentCycle.book.title.trim().toLowerCase();
  for (const item of wishlist) {
    if (
      item.status === "reading" ||
      (item.status === "active" &&
        item.title.trim().toLowerCase() === currentTitleNorm)
    ) {
      batch.update(doc(db, "clubs", club.id, "wishlist", item.id), {
        status: "read",
      });
    }
  }

  batch.update(doc(db, "clubs", club.id), {
    currentCycle: null,
    activeRouletteSpin: null,
    updatedAtIso: nowIso,
  });

  for (const member of members) {
    batch.update(doc(db, "clubs", club.id, "members", member.uid), {
      currentPage: 0,
      progressPercent: 0,
      lastVibe: null,
      lastCheckinAtIso: null,
    });
  }

  await batch.commit();
}
