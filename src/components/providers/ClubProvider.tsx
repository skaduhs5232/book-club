"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  isMemberClubLeader,
  subscribeToClubSubcollections,
  subscribeToUserClubs,
  syncUserProfile,
} from "@/lib/firebase/clubs-service";
import type {
  ArchivedCycle,
  Club,
  ClubMember,
  ExtensionRequest,
  ProgressCheckin,
  WishlistBook,
} from "@/types/club";

const ACTIVE_CLUB_STORAGE_KEY = "bookclub_active_club_v1";

interface ClubContextValue {
  clubs: Club[];
  clubsLoading: boolean;
  firestoreError: string | null;
  activeClub: Club | null;
  setActiveClubId: (clubId: string) => void;
  members: ClubMember[];
  currentMember: ClubMember | null;
  isCreator: boolean;
  isLeader: boolean;
  wishlist: WishlistBook[];
  checkins: ProgressCheckin[];
  extensions: ExtensionRequest[];
  archivedCycles: ArchivedCycle[];
}

const ClubContext = createContext<ClubContextValue>({
  clubs: [],
  clubsLoading: true,
  firestoreError: null,
  activeClub: null,
  setActiveClubId: () => {},
  members: [],
  currentMember: null,
  isCreator: false,
  isLeader: false,
  wishlist: [],
  checkins: [],
  extensions: [],
  archivedCycles: [],
});

export function ClubProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [clubs, setClubs] = useState<Club[]>([]);
  const [clubsLoading, setClubsLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);

  const [members, setMembers] = useState<ClubMember[]>([]);
  const [wishlist, setWishlist] = useState<WishlistBook[]>([]);
  const [checkins, setCheckins] = useState<ProgressCheckin[]>([]);
  const [extensions, setExtensions] = useState<ExtensionRequest[]>([]);
  const [archivedCycles, setArchivedCycles] = useState<ArchivedCycle[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ACTIVE_CLUB_STORAGE_KEY);
      if (saved) setSelectedClubId(saved);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setClubs([]);
      setClubsLoading(false);
      setFirestoreError(null);
      return;
    }

    setClubsLoading(true);
    const unsub = subscribeToUserClubs(
      user.uid,
      (nextClubs) => {
        setClubs(nextClubs);
        setClubsLoading(false);
        setFirestoreError(null);
      },
      (err) => {
        setClubsLoading(false);
        setFirestoreError(err.message);
      }
    );

    return () => unsub();
  }, [user]);

  const activeClub = useMemo(() => {
    if (clubs.length === 0) return null;
    return clubs.find((c) => c.id === selectedClubId) ?? clubs[0];
  }, [clubs, selectedClubId]);

  useEffect(() => {
    if (!activeClub) {
      setMembers([]);
      setWishlist([]);
      setCheckins([]);
      setExtensions([]);
      setArchivedCycles([]);
      return;
    }

    const unsub = subscribeToClubSubcollections(activeClub.id, {
      onMembers: setMembers,
      onWishlist: setWishlist,
      onCheckins: setCheckins,
      onExtensions: setExtensions,
      onArchivedCycles: setArchivedCycles,
      onError: (err) => setFirestoreError(err.message),
    });

    return () => unsub();
  }, [activeClub?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const setActiveClubId = useCallback(
    (clubId: string) => {
      setSelectedClubId(clubId);
      try {
        window.localStorage.setItem(ACTIVE_CLUB_STORAGE_KEY, clubId);
      } catch {
        // ignore
      }
      if (user) {
        syncUserProfile(user, { lastActiveClubId: clubId }).catch(() => {});
      }
    },
    [user]
  );

  const currentMember = useMemo(
    () => members.find((m) => m.uid === user?.uid) ?? null,
    [members, user?.uid]
  );

  const isCreator = Boolean(
    user && activeClub && activeClub.creatorId === user.uid
  );

  const isLeader = useMemo(
    () => isMemberClubLeader(activeClub, user?.uid, currentMember),
    [activeClub, user?.uid, currentMember]
  );

  const value = useMemo<ClubContextValue>(
    () => ({
      clubs,
      clubsLoading,
      firestoreError,
      activeClub,
      setActiveClubId,
      members,
      currentMember,
      isCreator,
      isLeader,
      wishlist,
      checkins,
      extensions,
      archivedCycles,
    }),
    [
      clubs,
      clubsLoading,
      firestoreError,
      activeClub,
      setActiveClubId,
      members,
      currentMember,
      isCreator,
      isLeader,
      wishlist,
      checkins,
      extensions,
      archivedCycles,
    ]
  );

  return <ClubContext.Provider value={value}>{children}</ClubContext.Provider>;
}

export function useClub() {
  return useContext(ClubContext);
}
