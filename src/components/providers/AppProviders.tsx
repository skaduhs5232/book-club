"use client";

import React from "react";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ClubProvider } from "@/components/providers/ClubProvider";
import { PwaAndNotificationsProvider } from "@/components/providers/PwaAndNotificationsProvider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <ClubProvider>
            <PwaAndNotificationsProvider>{children}</PwaAndNotificationsProvider>
          </ClubProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
