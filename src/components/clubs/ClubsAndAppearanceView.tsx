"use client";

import React, { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Library,
  Loader2,
  LogIn,
  Plus,
  Settings2,
  ShieldPlus,
  Smartphone,
  Users,
} from "lucide-react";
import type { User } from "firebase/auth";
import {
  createClub,
  isMemberClubLeader,
  joinClubByInviteCode,
  setMemberLeadership,
  syncUserProfile,
  updateClubSettings,
} from "@/lib/firebase/clubs-service";
import type {
  ArchivedCycle,
  Club,
  ClubMember,
  ThemeId,
} from "@/types/club";
import { usePwaAndNotifications } from "@/components/providers/PwaAndNotificationsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { ThemeQuickSwitcher } from "@/components/ui/ThemeQuickSwitcher";
import { EditorialBookCover } from "@/components/ui/EditorialBookCover";
import { MemberAvatar } from "@/components/ui/MemberAvatar";
import { cn, formatShortDate } from "@/lib/utils";

interface ClubsAndAppearanceViewProps {
  user: User;
  clubs: Club[];
  activeClub: Club | null;
  onSelectClub: (clubId: string) => void;
  members: ClubMember[];
  isLeader: boolean;
  archivedCycles: ArchivedCycle[];
}

export function ClubsAndAppearanceView({
  user,
  clubs,
  activeClub,
  onSelectClub,
  members,
  isLeader,
  archivedCycles,
}: ClubsAndAppearanceViewProps) {
  const { notify } = useToast();
  const {
    isStandalone,
    isIosBrowser,
    promptInstallPwa,
    notificationsEnabled,
    enableNotifications,
    disableNotifications,
    sendTestNotification,
  } = usePwaAndNotifications();

  const [clubFormMode, setClubFormMode] = useState<
    "none" | "create" | "join" | "settings"
  >("none");
  const [updatingRoleUid, setUpdatingRoleUid] = useState<string | null>(null);

  // Create club form
  const [newClubName, setNewClubName] = useState("");
  const [newClubDesc, setNewClubDesc] = useState("");
  const [creating, setCreating] = useState(false);

  // Join by code form
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);

  // Active club settings (leaders)
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editQuota, setEditQuota] = useState(3);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (activeClub) {
      setEditName(activeClub.name);
      setEditDesc(activeClub.description);
      setEditQuota(activeClub.maxBooksPerMember);
    }
  }, [activeClub]);

  const handleThemePersist = (nextTheme: ThemeId) => {
    syncUserProfile(user, { preferredTheme: nextTheme }).catch(() => {});
  };

  const handleInstallPwa = async () => {
    const res = await promptInstallPwa();
    if (res === "ios-guide") {
      notify({
        tone: "info",
        title: "Instalar no iPhone / iPad",
        description:
          'Toque em "Compartilhar" no Safari e selecione "Adicionar à Tela de Início".',
      });
    } else if (res === "unavailable") {
      notify({
        tone: "info",
        title: "Instalar no dispositivo",
        description:
          'Clique no ícone de instalar na barra de endereço do navegador (Chrome/Edge) ou no menu "Adicionar à tela inicial".',
      });
    }
  };

  const handleToggleLeader = async (member: ClubMember, makeLeader: boolean) => {
    if (!activeClub || !isLeader) return;
    setUpdatingRoleUid(member.uid);
    try {
      await setMemberLeadership({
        club: activeClub,
        targetMember: member,
        makeLeader,
      });
      notify({
        tone: "success",
        title: makeLeader
          ? `${member.displayName} agora é líder do grupo!`
          : `Liderança de ${member.displayName} removida`,
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Não foi possível alterar liderança",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setUpdatingRoleUid(null);
    }
  };

  const handleCreateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClubName.trim()) return;
    setCreating(true);
    try {
      const created = await createClub({
        user,
        name: newClubName,
        description: newClubDesc,
        maxBooksPerMember: 3,
      });
      setNewClubName("");
      setNewClubDesc("");
      setClubFormMode("none");
      onSelectClub(created.id);
      notify({
        tone: "success",
        title: `Clube "${created.name}" criado!`,
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Erro ao criar clube",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleJoinClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    try {
      const clubId = await joinClubByInviteCode({
        rawCode: joinCode,
        user,
      });
      setJoinCode("");
      setClubFormMode("none");
      onSelectClub(clubId);
      notify({
        tone: "success",
        title: "Você entrou no clube!",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Código não encontrado",
        description: err instanceof Error ? err.message : "Confira o código.",
      });
    } finally {
      setJoining(false);
    }
  };

  const handleSaveClubSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClub || !isLeader || !editName.trim()) return;
    setSavingSettings(true);
    try {
      await updateClubSettings({
        club: activeClub,
        name: editName,
        description: editDesc,
        coverUrl: activeClub.coverUrl,
        maxBooksPerMember: editQuota,
      });
      setClubFormMode("none");
      notify({
        tone: "success",
        title: "Ajustes do clube salvos!",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Erro ao salvar ajustes",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const copyInviteLink = async (code: string) => {
    const link = `${window.location.origin}/convite/${code}`;
    try {
      await navigator.clipboard.writeText(link);
      notify({
        tone: "success",
        title: "Convite copiado!",
        description: link,
      });
    } catch {
      notify({
        tone: "info",
        title: `Código: ${code}`,
        description: link,
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Pure Color-Dot Theme Bar + PWA Install + Notifications */}
      <section className="editorial-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink">App e avisos</p>

          {/* PWA + Notifications Compact Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {isStandalone ? (
              <span className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--surface-alt)] px-3.5 py-2 text-xs font-semibold text-secondary">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>App instalado</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-accent-contrast shadow-2xs hover:opacity-95"
              >
                {isIosBrowser ? (
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Baixar App (PWA)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                notificationsEnabled
                  ? disableNotifications()
                  : enableNotifications()
              }
              className={cn(
                "inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
                notificationsEnabled
                  ? "border-[var(--secondary)] bg-[var(--secondary)] text-secondary-contrast"
                  : "border-[var(--border)] bg-[var(--surface)] text-ink hover:bg-[var(--surface-alt)]"
              )}
            >
              {notificationsEnabled ? (
                <>
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  <span>Notificações ativas</span>
                </>
              ) : (
                <>
                  <BellOff className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  <span>Ativar notificações</span>
                </>
              )}
            </button>

            {notificationsEnabled && (
              <button
                type="button"
                onClick={sendTestNotification}
                className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink"
              >
                Testar alerta
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Active Club Members & Co-Leaders Management */}
      {activeClub && (
        <section
          aria-labelledby="club-members-heading"
          className="editorial-card p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1
                id="club-members-heading"
                className="font-display text-xl font-bold text-ink sm:text-2xl"
              >
                {activeClub.name}
              </h1>
              {activeClub.description && (
                <p className="mt-0.5 text-sm text-ink-muted">
                  {activeClub.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyInviteLink(activeClub.inviteCode)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3.5 py-2 text-xs font-semibold text-ink hover:opacity-90"
              >
                <Copy className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Convidar ({activeClub.inviteCode})</span>
              </button>

              {isLeader && (
                <button
                  type="button"
                  onClick={() =>
                    setClubFormMode((m) =>
                      m === "settings" ? "none" : "settings"
                    )
                  }
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ajustes</span>
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Club Settings for Leaders */}
          {clubFormMode === "settings" && isLeader && (
            <form
              onSubmit={handleSaveClubSettings}
              className="mt-4 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/50 p-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="edit-club-name"
                    className="block text-xs font-semibold text-ink"
                  >
                    Nome do clube
                  </label>
                  <input
                    id="edit-club-name"
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-ink"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-club-quota"
                    className="block text-xs font-semibold text-ink"
                  >
                    Livros por pessoa na lista
                  </label>
                  <select
                    id="edit-club-quota"
                    value={editQuota}
                    onChange={(e) => setEditQuota(Number(e.target.value))}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-ink"
                  >
                    <option value={1}>Até 1 livro</option>
                    <option value={2}>Até 2 livros</option>
                    <option value={3}>Até 3 livros</option>
                    <option value={5}>Até 5 livros</option>
                    <option value={0}>Sem limite</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-club-desc"
                  className="block text-xs font-semibold text-ink"
                >
                  Descrição curta
                </label>
                <input
                  id="edit-club-desc"
                  type="text"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-ink"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setClubFormMode("none")}
                  className="min-h-[40px] rounded-xl px-3 text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-accent-contrast"
                >
                  {savingSettings && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  )}
                  <span>Salvar</span>
                </button>
              </div>
            </form>
          )}

          {/* Member Rows with Co-Leader Promotion */}
          <div className="mt-5 space-y-2">
            <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Integrantes ({members.length})
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {members.map((m) => {
                const memberIsFounder = m.uid === activeClub.creatorId;
                const memberIsLeader = isMemberClubLeader(activeClub, m.uid, m);
                const canToggleRole =
                  isLeader && !memberIsFounder && m.uid !== user.uid;
                const busy = updatingRoleUid === m.uid;

                return (
                  <div
                    key={m.uid}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <MemberAvatar
                        name={m.displayName}
                        photoURL={m.photoURL}
                        color={m.avatarColor}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {m.displayName}
                        </p>
                        <p className="flex items-center gap-1 text-xs text-ink-muted">
                          {memberIsLeader ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-accent-text">
                              <Crown className="h-3 w-3" aria-hidden="true" />
                              {memberIsFounder ? "Líder fundador(a)" : "Líder"}
                            </span>
                          ) : (
                            <span>Integrante</span>
                          )}
                        </p>
                      </div>
                    </div>

                    {canToggleRole && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleLeader(m, !memberIsLeader)}
                        className={cn(
                          "inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                          memberIsLeader
                            ? "border-[var(--border)] bg-[var(--surface-alt)] text-ink-muted hover:text-ink"
                            : "border-[var(--accent)]/40 bg-[var(--surface)] text-accent-text hover:bg-[var(--surface-alt)]"
                        )}
                      >
                        <ShieldPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {memberIsLeader ? "Remover líder" : "Tornar líder"}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 3. Estante do Clube (Finished Books) */}
      {activeClub && archivedCycles.length > 0 && (
        <section
          aria-labelledby="bookshelf-heading"
          className="editorial-card p-5 sm:p-6"
        >
          <div className="flex items-center gap-2">
            <Library className="h-5 w-5 text-secondary" aria-hidden="true" />
            <h2
              id="bookshelf-heading"
              className="font-display text-lg font-bold text-ink"
            >
              Estante de Livros Finalizados ({archivedCycles.length})
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {archivedCycles.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
              >
                <EditorialBookCover
                  title={item.book.title}
                  author={item.book.author}
                  coverUrl={item.book.coverUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="font-display truncate text-sm font-bold text-ink">
                    {item.book.title}
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {item.book.author}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-secondary">
                    {formatShortDate(item.finishedAtIso)} • {item.completedCount}/
                    {item.memberCountAtFinish} concluíram
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Clean Club Switcher & Collapsible Create/Join Actions */}
      <section
        aria-labelledby="my-clubs-heading"
        className="editorial-card p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="my-clubs-heading"
            className="font-display flex items-center gap-2 text-lg font-bold text-ink"
          >
            <Users className="h-5 w-5 text-accent" aria-hidden="true" />
            Meus Clubes ({clubs.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setClubFormMode((m) => (m === "join" ? "none" : "join"))
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-[var(--surface-alt)]"
            >
              <LogIn className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              <span>Entrar com código</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setClubFormMode((m) => (m === "create" ? "none" : "create"))
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-accent-contrast"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Novo clube</span>
            </button>
          </div>
        </div>

        {clubFormMode === "join" && (
          <form
            onSubmit={handleJoinClub}
            className="mt-4 flex flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/50 p-3.5 sm:flex-row"
          >
            <input
              type="text"
              maxLength={10}
              autoFocus
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Código do convite (ex.: L59FJD)"
              className="min-h-[44px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-sm font-bold tracking-wider text-ink uppercase"
            />
            <button
              type="submit"
              disabled={joining || !joinCode.trim()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--secondary)] px-5 text-sm font-bold text-secondary-contrast disabled:opacity-50"
            >
              {joining && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>Entrar</span>
            </button>
          </form>
        )}

        {clubFormMode === "create" && (
          <form
            onSubmit={handleCreateClub}
            className="mt-4 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/50 p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                autoFocus
                maxLength={80}
                value={newClubName}
                onChange={(e) => setNewClubName(e.target.value)}
                placeholder="Nome do novo clube *"
                className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-ink"
              />
              <input
                type="text"
                maxLength={140}
                value={newClubDesc}
                onChange={(e) => setNewClubDesc(e.target.value)}
                placeholder="Descrição curta (opcional)"
                className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-ink"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClubFormMode("none")}
                className="min-h-[40px] px-3 text-xs font-semibold text-ink-muted"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creating || !newClubName.trim()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-accent-contrast"
              >
                {creating && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>Criar clube</span>
              </button>
            </div>
          </form>
        )}

        {clubs.length > 1 && (
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {clubs.map((c) => {
              const isCurrent = c.id === activeClub?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectClub(c.id)}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors",
                    isCurrent
                      ? "border-[var(--accent)] bg-[var(--surface-alt)]/55"
                      : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]/40"
                  )}
                >
                  <div className="min-w-0">
                    <p className="font-display truncate text-sm font-bold text-ink">
                      {c.name}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {c.memberCount} integrante(s)
                    </p>
                  </div>
                  {isCurrent && (
                    <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[10px] font-bold text-accent-contrast">
                      Ativo
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Compact appearance picker (bottom, dots only) */}
      <section
        aria-label="Aparência"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/70 px-4 py-3"
      >
        <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          Aparência
        </p>
        <ThemeQuickSwitcher
          size="sm"
          variant="flat"
          onSelectExtra={handleThemePersist}
        />
      </section>
    </div>
  );
}
