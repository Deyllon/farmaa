"use client";

import { useEffect, useState } from "react";

import { AdminDashboard } from "@/components/admin-dashboard";
import { PharmacyDashboard } from "@/components/pharmacy-dashboard";
import { PublicHomeExperience } from "@/components/public-home-experience";
import { readJsonResponse } from "@/lib/http";
import type { AuthUserDto } from "@/shared/api.types";

import { shouldRenderAdminHome, shouldRenderPharmacyHome } from "./home-experience.logic";

export function HomeExperience() {
  const [authUser, setAuthUser] = useState<AuthUserDto | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const payload = (await readJsonResponse<{ user: AuthUserDto | null }>(response)) ?? { user: null };
        setAuthUser(payload.user);
      } finally {
        setLoaded(true);
      }
    };

    void load();
  }, []);

  if (!loaded) {
    return null;
  }

  if (shouldRenderAdminHome(loaded, authUser?.role)) {
    return <AdminDashboard />;
  }

  if (shouldRenderPharmacyHome(loaded, authUser?.role)) {
    return <PharmacyDashboard section="overview" />;
  }

  return <PublicHomeExperience />;
}
