"use client";

import React from "react";
import { BookOpen, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useClub } from "@/components/providers/ClubProvider";
import { LandingAuthScreen } from "@/components/auth/LandingAuthScreen";
import { FirstClubOnboarding } from "@/components/clubs/FirstClubOnboarding";
import { AppShell } from "@/components/layout/AppShell";

export default function HomePage() {
  const { user, loading: authLoading, signOut } = useAuth();
  const { clubs, clubsLoading, firestoreError, setActiveClubId } = useClub();

  if (authLoading || (user && clubsLoading)) {
    return (
      <main
        id="main-content"
        className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[var(--bg)] text-ink"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)] text-accent-contrast shadow-sm">
          <BookOpen className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="flex items-center gap-2 text-sm font-medium text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
          <span>Abrindo seu Clube do Livro...</span>
        </div>
      </main>
    );
  }

  if (!user) {
    return <LandingAuthScreen />;
  }

  if (clubs.length === 0) {
    return (
      <FirstClubOnboarding
        user={user}
        firestoreError={firestoreError}
        onClubReady={(clubId) => setActiveClubId(clubId)}
        onSignOut={signOut}
      />
    );
  }

  return <AppShell user={user} />;
}
