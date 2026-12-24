"use client";

import React, { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  BookOpen,
  BookmarkCheck,
  CalendarClock,
  Check,
  ChevronDown,
  Dices,
  LogOut,
  Share2,
  Users,
} from "lucide-react";
import type { User } from "firebase/auth";
import type { BookMetadata, Club } from "@/types/club";
import { useClub } from "@/components/providers/ClubProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { MemberAvatar } from "@/components/ui/MemberAvatar";
import { NotificationsAndPwaPopover } from "@/components/layout/NotificationsAndPwaPopover";
import { ClubDashboardView } from "@/components/dashboard/ClubDashboardView";
import { ScheduleAndExtensionsView } from "@/components/schedule/ScheduleAndExtensionsView";
import { WishlistAndRouletteView } from "@/components/roulette/WishlistAndRouletteView";
import { ClubsAndAppearanceView } from "@/components/clubs/ClubsAndAppearanceView";
import { UpdatePageDialog } from "@/components/progress/UpdatePageDialog";
import { BookSearchModal } from "@/components/books/BookSearchModal";
import { cn } from "@/lib/utils";

export type AppNavTab = "dashboard" | "schedule" | "roulette" | "clubs";

export function AppShell({ user }: { user: User }) {
  const { signOut } = useAuth();
  const { notify } = useToast();
  const {
    clubs,
    activeClub,
    setActiveClubId,
    members,
    currentMember,
    isLeader,
    wishlist,
    checkins,
    extensions,
    archivedCycles,
  } = useClub();

  const [activeTab, setActiveTab] = useState<AppNavTab>("dashboard");
  const [updatePageOpen, setUpdatePageOpen] = useState(false);

  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [bookModalIntent, setBookModalIntent] = useState<
    "new_cycle" | "edit_current" | "wishlist_add"
  >("new_cycle");
  const [prefillBook, setPrefillBook] = useState<BookMetadata | null>(null);
  const [winningWishlistId, setWinningWishlistId] = useState<string | null>(
    null
  );

  if (!activeClub) return null;

  const pendingExtensionsCount = extensions.filter(
    (e) =>
      e.status === "pending" &&
      e.cycleId === activeClub.currentCycle?.cycleId
  ).length;

  const activeWishlistCount = wishlist.filter(
    (b) => b.status === "active"
  ).length;
  const rouletteReadyToDraw =
    !activeClub.currentCycle && activeWishlistCount > 0;

  const openCycleSetup = (mode: "new_cycle" | "edit_current") => {
    setPrefillBook(null);
    setWinningWishlistId(null);
    setBookModalIntent(mode);
    setBookModalOpen(true);
  };

  const openWishlistAdd = () => {
    setPrefillBook(null);
    setWinningWishlistId(null);
    setBookModalIntent("wishlist_add");
    setBookModalOpen(true);
  };

  const handleAdoptWinningBook = (book: BookMetadata, wishlistId: string) => {
    setPrefillBook(book);
    setWinningWishlistId(wishlistId);
    setBookModalIntent("new_cycle");
    setBookModalOpen(true);
  };

  const handleCopyInvite = async (club: Club) => {
    const link = `${window.location.origin}/convite/${club.inviteCode}`;
    try {
      await navigator.clipboard.writeText(link);
      notify({
        tone: "success",
        title: "Convite copiado!",
        description: `Código ${club.inviteCode} copiado para a área de transferência.`,
      });
    } catch {
      notify({
        tone: "info",
        title: `Código: ${club.inviteCode}`,
        description: link,
      });
    }
  };

  const navItems: Array<{
    id: AppNavTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    dot?: boolean;
  }> = [
    {
      id: "dashboard",
      label: "Leitura",
      Icon: BookOpen,
    },
    {
      id: "schedule",
      label: "Encontro",
      Icon: CalendarClock,
      badge: pendingExtensionsCount,
    },
    {
      id: "roulette",
      label: "Lista",
      Icon: Dices,
      dot: rouletteReadyToDraw,
    },
    {
      id: "clubs",
      label: "Grupo",
      Icon: Users,
    },
  ];

  return (
    <div className="min-h-dvh pb-26 text-ink md:pb-12">
      {/* Uncluttered Single-Line Responsive Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/88 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Clean Club Switcher (non-modal: avoids scroll-lock layout shift) */}
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label={`Clube ativo: ${activeClub.name}`}
                className="inline-flex min-h-[42px] min-w-0 max-w-[190px] items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1.5 pr-3 pl-2 text-left transition-colors hover:bg-[var(--surface-alt)] sm:max-w-[230px]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-accent-contrast">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="font-display truncate text-sm font-bold text-ink">
                  {activeClub.name}
                </span>
                <ChevronDown
                  className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                  aria-hidden="true"
                />
              </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="start"
                sideOffset={8}
                className="editorial-card z-50 w-64 p-1.5 shadow-xl"
              >
                {clubs.map((c) => (
                  <DropdownMenu.Item
                    key={c.id}
                    onSelect={() => setActiveClubId(c.id)}
                    className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-ink outline-none hover:bg-[var(--surface-alt)]"
                  >
                    <span className="truncate">{c.name}</span>
                    {c.id === activeClub.id && (
                      <Check
                        className="h-4 w-4 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                    )}
                  </DropdownMenu.Item>
                ))}
                <DropdownMenu.Separator className="my-1 h-px bg-[var(--border)]" />
                <DropdownMenu.Item
                  onSelect={() => handleCopyInvite(activeClub)}
                  className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink outline-none hover:bg-[var(--surface-alt)]"
                >
                  <Share2 className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                  <span>Copiar convite ({activeClub.inviteCode})</span>
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => setActiveTab("clubs")}
                  className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-accent-text outline-none hover:bg-[var(--surface-alt)]"
                >
                  + Criar ou trocar de grupo
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          {/* Center: Clean Single-Word Segmented Pill Nav (never wraps!) */}
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 p-1 md:flex"
          >
            {navItems.map(({ id, label, Icon, badge, dot }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors lg:px-4 lg:text-sm",
                    active
                      ? "bg-[var(--accent)] text-accent-contrast shadow-2xs"
                      : "text-ink-muted hover:text-ink"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                  {Boolean(badge && badge > 0) && (
                    <span
                      className={cn(
                        "flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] font-bold",
                        active
                          ? "bg-[var(--surface)] text-ink"
                          : "bg-[var(--accent)] text-accent-contrast"
                      )}
                    >
                      {badge}
                    </span>
                  )}
                  {dot && !badge && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        active ? "bg-[var(--surface)]" : "bg-[var(--secondary)]"
                      )}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Bell/PWA + Avatar (themes live in Grupo > Aparência) */}
          <div className="flex shrink-0 items-center gap-2">
            <NotificationsAndPwaPopover />

            <DropdownMenu.Root modal={false}>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label="Menu da sua conta"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5 transition-opacity hover:opacity-90"
                >
                  <MemberAvatar
                    name={user.displayName || "Leitor"}
                    photoURL={user.photoURL}
                    size="sm"
                  />
                </button>
              </DropdownMenu.Trigger>

              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  className="editorial-card z-50 w-56 p-1.5 shadow-xl"
                >
                  <div className="px-2.5 py-2">
                    <p className="truncate text-sm font-bold text-ink">
                      {user.displayName || "Leitor(a)"}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      {user.email}
                    </p>
                  </div>
                  <DropdownMenu.Separator className="my-1 h-px bg-[var(--border)]" />
                  <DropdownMenu.Item
                    onSelect={() => signOut()}
                    className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 outline-none hover:bg-red-500/10 dark:text-red-400"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sair da conta</span>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main id="main-content" className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
        {activeTab === "dashboard" && (
          <ClubDashboardView
            club={activeClub}
            members={members}
            currentMember={currentMember}
            isLeader={isLeader}
            wishlist={wishlist}
            checkins={checkins}
            onOpenUpdatePage={() => setUpdatePageOpen(true)}
            onOpenSetupBook={openCycleSetup}
            onOpenAddWishlist={openWishlistAdd}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === "schedule" && (
          <ScheduleAndExtensionsView
            club={activeClub}
            currentMember={currentMember}
            isCreator={isLeader}
            extensions={extensions}
            onEditCycle={() => openCycleSetup("edit_current")}
          />
        )}

        {activeTab === "roulette" && (
          <WishlistAndRouletteView
            club={activeClub}
            members={members}
            currentMember={currentMember}
            isLeader={isLeader}
            wishlist={wishlist}
            onOpenAddWishlist={openWishlistAdd}
            onAdoptWinningBook={(book, id) => {
              handleAdoptWinningBook(book, id);
              setActiveTab("dashboard");
            }}
          />
        )}

        {activeTab === "clubs" && (
          <ClubsAndAppearanceView
            user={user}
            clubs={clubs}
            activeClub={activeClub}
            onSelectClub={(id) => {
              setActiveClubId(id);
              setActiveTab("dashboard");
            }}
            members={members}
            isLeader={isLeader}
            archivedCycles={archivedCycles}
          />
        )}
      </main>

      {/* Mobile Floating Page Update Pill (on secondary tabs) */}
      {activeClub.currentCycle && currentMember && activeTab !== "dashboard" && (
        <div className="fixed right-4 bottom-20 z-30 md:hidden">
          <button
            type="button"
            onClick={() => setUpdatePageOpen(true)}
            aria-label="Atualizar minha página atual"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-accent-contrast shadow-lg"
          >
            <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            <span>Pág. {currentMember.currentPage}</span>
          </button>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação inferior"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-4">
          {navItems.map(({ id, label, Icon, badge, dot }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-semibold transition-colors",
                  active ? "text-accent-text" : "text-ink-muted"
                )}
              >
                <span className="relative">
                  <Icon
                    className={cn("h-5 w-5", active ? "text-accent" : "")}
                    aria-hidden="true"
                  />
                  {Boolean(badge && badge > 0) && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-accent-contrast">
                      {badge}
                    </span>
                  )}
                  {dot && !badge && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full bg-[var(--secondary)]"
                    />
                  )}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {activeClub.currentCycle && currentMember && (
        <UpdatePageDialog
          open={updatePageOpen}
          onOpenChange={setUpdatePageOpen}
          club={activeClub}
          member={currentMember}
        />
      )}

      <BookSearchModal
        open={bookModalOpen}
        onOpenChange={setBookModalOpen}
        intent={bookModalIntent}
        club={activeClub}
        members={members}
        currentMember={currentMember}
        wishlist={wishlist}
        prefillBook={prefillBook}
        winningWishlistBookId={winningWishlistId}
      />
    </div>
  );
}
