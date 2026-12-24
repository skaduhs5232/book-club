"use client";

import React, { useState } from "react";
import {
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  HandHeart,
  Loader2,
  MapPin,
  PenSquare,
  XCircle,
} from "lucide-react";
import {
  dismissExtensionRequest,
  requestDeadlineExtension,
  supportOrApproveExtension,
} from "@/lib/firebase/clubs-service";
import type { Club, ClubMember, ExtensionRequest } from "@/types/club";
import { useToast } from "@/components/providers/ToastProvider";
import {
  cn,
  formatFullDate,
  formatRelativeTime,
  formatShortDate,
  isExternalUrl,
} from "@/lib/utils";

interface ScheduleAndExtensionsViewProps {
  club: Club;
  currentMember: ClubMember | null;
  isCreator: boolean;
  extensions: ExtensionRequest[];
  onEditCycle: () => void;
}

export function ScheduleAndExtensionsView({
  club,
  currentMember,
  isCreator,
  extensions,
  onEditCycle,
}: ScheduleAndExtensionsViewProps) {
  const { notify } = useToast();
  const cycle = club.currentCycle;

  const [presetDays, setPresetDays] = useState<number>(7);
  const [customDate, setCustomDate] = useState<string>("");
  const [reason, setReason] = useState<string>("");
  const [shiftMeetingToo, setShiftMeetingToo] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);

  if (!cycle) {
    return (
      <section className="editorial-card p-8 text-center">
        <Calendar
          className="mx-auto h-10 w-10 text-accent"
          aria-hidden="true"
        />
        <h2 className="font-display mt-3 text-2xl font-bold text-ink">
          Nenhum prazo ativo no momento
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
          Assim que o clube definir o livro atual, o cronograma do encontro e os pedidos de extensão aparecerão aqui.
        </p>
      </section>
    );
  }

  const startMs = new Date(cycle.startDateIso).getTime();
  const endMs = new Date(cycle.deadlineDateIso).getTime();
  const nowMs = Date.now();
  const elapsedPct =
    endMs > startMs
      ? Math.min(100, Math.max(0, Math.round(((nowMs - startMs) / (endMs - startMs)) * 100)))
      : 100;

  const majorityNeeded = Math.floor(club.memberCount / 2) + 1;

  const computeProposedIso = (): { deadlineIso: string; extraDays: number } => {
    const baseMs = Math.max(Date.now(), new Date(cycle.deadlineDateIso).getTime());
    if (presetDays === 0 && customDate) {
      const targetMs = new Date(`${customDate}T23:59:59`).getTime();
      const diffDays = Math.max(1, Math.round((targetMs - baseMs) / 86_400_000));
      return {
        deadlineIso: new Date(targetMs).toISOString(),
        extraDays: diffDays,
      };
    }
    const targetMs = baseMs + presetDays * 86_400_000;
    return {
      deadlineIso: new Date(targetMs).toISOString(),
      extraDays: presetDays,
    };
  };

  const handleRequestExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMember) return;
    if (presetDays === 0 && !customDate) {
      notify({
        tone: "error",
        title: "Selecione a nova data sugerida",
      });
      return;
    }

    setSubmitting(true);
    try {
      const { deadlineIso, extraDays } = computeProposedIso();
      const res = await requestDeadlineExtension({
        club,
        member: currentMember,
        extraDays,
        proposedDeadlineIso: deadlineIso,
        proposedMeetingDateIso: shiftMeetingToo ? deadlineIso : null,
        reason,
      });

      setReason("");
      notify({
        tone: "success",
        title: res.autoApproved
          ? "Prazo prorrogado!"
          : "Pedido enviado ao clube!",
        description: res.autoApproved
          ? `Novo prazo definido para ${formatShortDate(deadlineIso)}.`
          : `Assim que ${majorityNeeded} membros apoiarem (ou a pessoa criadora aprovar), a nova data entra em vigor.`,
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Erro ao solicitar mais tempo",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSupportOrApprove = async (
    ext: ExtensionRequest,
    forceCreator = false
  ) => {
    if (!currentMember) return;
    setActingId(ext.id);
    try {
      const res = await supportOrApproveExtension({
        clubId: club.id,
        extensionId: ext.id,
        actorUid: currentMember.uid,
        forceCreatorApprove: forceCreator,
      });
      notify({
        tone: "success",
        title: res.approvedNow
          ? "Nova data oficializada!"
          : "Seu apoio foi registrado!",
        description: res.approvedNow
          ? `O prazo agora vai até ${formatShortDate(ext.proposedDeadlineIso)}.`
          : "Os demais participantes já podem ver seu apoio.",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Não foi possível atualizar o pedido",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setActingId(null);
    }
  };

  const handleDismiss = async (extId: string) => {
    setActingId(extId);
    try {
      await dismissExtensionRequest({ clubId: club.id, extensionId: extId });
      notify({
        tone: "info",
        title: "Pedido encerrado",
      });
    } finally {
      setActingId(null);
    }
  };

  const cycleExtensions = extensions.filter((e) => e.cycleId === cycle.cycleId);

  return (
    <div className="space-y-6">
      {/* Meeting & Cycle Timeline */}
      <section
        aria-labelledby="meeting-schedule-heading"
        className="editorial-card p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1
              id="meeting-schedule-heading"
              className="font-display text-2xl font-bold text-ink"
            >
              Prazo & Encontro Final
            </h1>
            <p className="text-sm text-ink-muted">
              Ciclo atual: <strong className="text-ink">{cycle.book.title}</strong>
            </p>
          </div>
          {isCreator && (
            <button
              type="button"
              onClick={onEditCycle}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-ink hover:bg-[var(--surface-alt)]"
            >
              <PenSquare className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Editar encontro</span>
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/55 p-4">
            <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Data do encontro
            </p>
            <p className="font-display mt-1 flex items-center gap-2 text-lg font-bold text-ink">
              <Calendar className="h-4 w-4 text-accent" aria-hidden="true" />
              {formatFullDate(cycle.meeting.dateIso)}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/55 p-4">
            <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Horário combinado
            </p>
            <p className="font-display mt-1 flex items-center gap-2 text-lg font-bold text-ink">
              <Clock className="h-4 w-4 text-secondary" aria-hidden="true" />
              {cycle.meeting.timeLabel}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/55 p-4">
            <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Local / Chamada
            </p>
            <div className="mt-1 flex items-center gap-2 text-sm font-semibold text-ink">
              <MapPin className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              {isExternalUrl(cycle.meeting.locationOrLink) ? (
                <a
                  href={cycle.meeting.locationOrLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 truncate text-accent-text underline"
                >
                  Entrar na sala online
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                <span className="truncate">{cycle.meeting.locationOrLink}</span>
              )}
            </div>
          </div>
        </div>

        {/* Visual Cycle Timeline */}
        <div className="mt-6">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Início: {formatShortDate(cycle.startDateIso)}</span>
            <span>Tempo decorrido: {elapsedPct}%</span>
            <span className="text-ink">
              Prazo limite: {formatShortDate(cycle.deadlineDateIso)}
            </span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface-alt)]">
            <div
              className="h-full rounded-full bg-[var(--secondary)] transition-all duration-300"
              style={{ width: `${elapsedPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Request More Time Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="request-extension-heading"
          className="editorial-card p-5 sm:p-6 lg:col-span-5"
        >
          <h2
            id="request-extension-heading"
            className="font-display flex items-center gap-2 text-xl font-bold text-ink"
          >
            <CalendarPlus className="h-5 w-5 text-accent" aria-hidden="true" />
            Pedir mais tempo
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Semana corrida? Sugira estender o prazo. Com{" "}
            <strong className="text-ink">
              {majorityNeeded} {majorityNeeded === 1 ? "apoio" : "apoios"}
            </strong>{" "}
            (maioria do clube) ou confirmação de quem criou o clube, a data atualiza na hora.
          </p>

          <form onSubmit={handleRequestExtension} className="mt-4 space-y-4">
            <div
              role="group"
              aria-label="Opções de extensão de prazo"
              className="grid grid-cols-3 gap-2"
            >
              {[
                { days: 7, label: "+1 semana" },
                { days: 14, label: "+2 semanas" },
                { days: 0, label: "Outra data" },
              ].map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => setPresetDays(opt.days)}
                  className={cn(
                    "min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors",
                    presetDays === opt.days
                      ? "border-[var(--accent)] bg-[var(--accent)] text-accent-contrast"
                      : "border-[var(--border)] bg-[var(--surface)] text-ink hover:bg-[var(--surface-alt)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {presetDays === 0 && (
              <div>
                <label
                  htmlFor="custom-extension-date"
                  className="block text-xs font-semibold text-ink"
                >
                  Nova data sugerida *
                </label>
                <input
                  id="custom-extension-date"
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-ink"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="extension-reason"
                className="block text-xs font-semibold text-ink"
              >
                Motivo curto (opcional)
              </label>
              <input
                id="extension-reason"
                type="text"
                maxLength={120}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ex.: Semana de provas, faltam 80 páginas!"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-ink"
              />
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl bg-[var(--surface-alt)]/70 px-3.5 py-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={shiftMeetingToo}
                onChange={(e) => setShiftMeetingToo(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Mover a data do encontro final junto com o novo prazo</span>
            </label>

            <button
              type="submit"
              disabled={submitting || !currentMember}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-accent-contrast shadow-xs hover:opacity-95 disabled:opacity-50"
            >
              {submitting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>Enviar pedido ao grupo</span>
            </button>
          </form>
        </section>

        {/* Active & Historical Extension Requests */}
        <section
          aria-labelledby="extensions-list-heading"
          className="editorial-card p-5 sm:p-6 lg:col-span-7"
        >
          <h2
            id="extensions-list-heading"
            className="font-display text-xl font-bold text-ink"
          >
            Pedidos de Prorrogação do Ciclo
          </h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            Acompanhe ou apoie pedidos abertos pelos participantes
          </p>

          {cycleExtensions.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-ink-muted">
              Nenhum pedido de prorrogação neste livro até agora. Todo mundo seguindo no prazo original!
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {cycleExtensions.map((ext) => {
                const alreadySupported = Boolean(
                  currentMember && ext.supporterUids.includes(currentMember.uid)
                );
                const supportCount = ext.supporterUids.length;
                const isBusy = actingId === ext.id;

                return (
                  <li
                    key={ext.id}
                    className={cn(
                      "rounded-xl border p-4",
                      ext.status === "pending"
                        ? "border-[var(--accent)]/60 bg-[var(--surface-alt)]/45"
                        : "border-[var(--border)] bg-[var(--surface)]"
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">
                          {ext.requestedByName} sugeriu +{ext.requestedExtraDays}{" "}
                          dia(s) →{" "}
                          <span className="text-accent-text">
                            {formatShortDate(ext.proposedDeadlineIso)}
                          </span>
                        </p>
                        <p className="text-xs text-ink-muted">
                          Prazo anterior: {formatShortDate(ext.previousDeadlineIso)} •{" "}
                          {formatRelativeTime(ext.createdAtIso)}
                        </p>
                      </div>

                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          ext.status === "approved"
                            ? "bg-[var(--secondary)] text-secondary-contrast"
                            : ext.status === "dismissed"
                              ? "bg-[var(--surface-alt)] text-ink-muted"
                              : "bg-[var(--accent)] text-accent-contrast"
                        )}
                      >
                        {ext.status === "approved"
                          ? "Aprovado"
                          : ext.status === "dismissed"
                            ? "Arquivado"
                            : `${supportCount}/${majorityNeeded} apoios`}
                      </span>
                    </div>

                    {ext.reason && (
                      <p className="mt-2 rounded-lg bg-[var(--surface)] px-3 py-2 text-xs italic text-ink">
                        &ldquo;{ext.reason}&rdquo;
                      </p>
                    )}

                    {ext.status === "pending" && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={alreadySupported || isBusy}
                          onClick={() => handleSupportOrApprove(ext, false)}
                          className={cn(
                            "inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
                            alreadySupported
                              ? "border border-[var(--border)] bg-[var(--surface)] text-ink-muted"
                              : "bg-[var(--secondary)] text-secondary-contrast hover:opacity-95"
                          )}
                        >
                          {alreadySupported ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Você já apoiou</span>
                            </>
                          ) : (
                            <>
                              <HandHeart className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Eu também preciso / Apoiar</span>
                            </>
                          )}
                        </button>

                        {isCreator && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSupportOrApprove(ext, true)}
                              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-accent-contrast hover:opacity-95"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Aprovar agora</span>
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDismiss(ext.id)}
                              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
                            >
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Recusar</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
