import {
  getCountryName,
  getProfileLabel,
  isProfessionalProfile,
  PROFILES,
} from "@/lib/options";
import { FAIR_DATES, nowMadagascarIso } from "@/lib/time";
import type {
  BreakdownItem,
  DailyStat,
  DashboardMetrics,
  DashboardPayload,
  EventConfig,
  ProfileId,
  RegistrationRecord,
  RegistrationType,
} from "@/lib/types";

export function computeMetrics(
  registrations: RegistrationRecord[],
): DashboardMetrics {
  let totalPeople = 0;
  let individualCount = 0;
  let groupCount = 0;
  let companionsCount = 0;
  let professionalVisitorsCount = 0;
  let professionalRegistrationsCount = 0;

  for (const reg of registrations) {
    totalPeople += reg.totalPeople;
    companionsCount += reg.companionsCount;

    if (reg.type === "individual") {
      individualCount += 1;
    } else {
      groupCount += 1;
    }

    if (isProfessionalProfile(reg.representative.profile)) {
      professionalVisitorsCount += 1;
      professionalRegistrationsCount += 1;
    }

    for (const companion of reg.companions) {
      if (companion.profile && isProfessionalProfile(companion.profile)) {
        professionalVisitorsCount += 1;
      }
    }
  }

  return {
    totalPeople,
    totalRegistrations: registrations.length,
    individualCount,
    groupCount,
    companionsCount,
    professionalVisitorsCount,
    professionalRegistrationsCount,
  };
}

export function computeDailyStats(
  registrations: RegistrationRecord[],
): DailyStat[] {
  const buckets = new Map<string, DailyStat>();

  for (const fairDay of FAIR_DATES) {
    buckets.set(fairDay.date, {
      date: fairDay.date,
      label: fairDay.shortLabel,
      registrations: 0,
      individuals: 0,
      groups: 0,
      companions: 0,
      totalPeople: 0,
    });
  }

  for (const reg of registrations) {
    let bucket = buckets.get(reg.visitDate);
    if (!bucket) {
      bucket = {
        date: reg.visitDate,
        label: reg.visitDate,
        registrations: 0,
        individuals: 0,
        groups: 0,
        companions: 0,
        totalPeople: 0,
      };
      buckets.set(reg.visitDate, bucket);
    }

    bucket.registrations += 1;
    if (reg.type === "individual") {
      bucket.individuals += 1;
    } else {
      bucket.groups += 1;
    }
    bucket.companions += reg.companionsCount;
    bucket.totalPeople += reg.totalPeople;
  }

  return Array.from(buckets.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function computeProfileBreakdown(
  registrations: RegistrationRecord[],
): BreakdownItem[] {
  const counts = new Map<string, { registrations: number; people: number }>();
  for (const p of PROFILES) {
    counts.set(p.id, { registrations: 0, people: 0 });
  }

  let totalPeopleAll = 0;

  for (const reg of registrations) {
    totalPeopleAll += reg.totalPeople;
    const repEntry = counts.get(reg.representative.profile) ?? {
      registrations: 0,
      people: 0,
    };
    repEntry.registrations += 1;
    repEntry.people += 1;
    counts.set(reg.representative.profile, repEntry);

    for (const comp of reg.companions) {
      const compProfile = comp.profile || "other";
      const compEntry = counts.get(compProfile) ?? {
        registrations: 0,
        people: 0,
      };
      compEntry.people += 1;
      counts.set(compProfile, compEntry);
    }
  }

  return Array.from(counts.entries())
    .map(([key, val]) => ({
      key,
      label: getProfileLabel(key),
      registrations: val.registrations,
      people: val.people,
      percentage:
        totalPeopleAll > 0
          ? Math.round((val.people / totalPeopleAll) * 1000) / 10
          : 0,
    }))
    .filter((item) => item.people > 0 || item.registrations > 0)
    .sort((a, b) => b.people - a.people);
}

export function computeCountryBreakdown(
  registrations: RegistrationRecord[],
): BreakdownItem[] {
  const counts = new Map<string, { registrations: number; people: number }>();
  let totalPeopleAll = 0;

  for (const reg of registrations) {
    totalPeopleAll += reg.totalPeople;
    const code = reg.representative.country;
    const entry = counts.get(code) ?? { registrations: 0, people: 0 };
    entry.registrations += 1;
    entry.people += reg.totalPeople;
    counts.set(code, entry);
  }

  return Array.from(counts.entries())
    .map(([key, val]) => ({
      key,
      label: getCountryName(key),
      registrations: val.registrations,
      people: val.people,
      percentage:
        totalPeopleAll > 0
          ? Math.round((val.people / totalPeopleAll) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.people - a.people);
}

export function buildDashboardPayload(
  event: EventConfig,
  registrations: RegistrationRecord[],
): DashboardPayload {
  const metrics = computeMetrics(registrations);
  const dailyStats = computeDailyStats(registrations);
  const byProfile = computeProfileBreakdown(registrations);
  const byCountry = computeCountryBreakdown(registrations);

  let individualPeople = 0;
  let groupPeople = 0;
  for (const reg of registrations) {
    if (reg.type === "individual") {
      individualPeople += reg.totalPeople;
    } else {
      groupPeople += reg.totalPeople;
    }
  }

  const recentRegistrations = [...registrations]
    .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt))
    .slice(0, 10)
    .map((r) => ({
      id: r.id,
      fullName: r.representative.fullName,
      type: r.type,
      totalPeople: r.totalPeople,
      country: r.representative.country,
      profile: r.representative.profile,
      registeredAt: r.registeredAt,
      visitDate: r.visitDate,
    }));

  return {
    event,
    metrics,
    dailyStats,
    byProfile,
    byCountry,
    byType: {
      individual: {
        registrations: metrics.individualCount,
        people: individualPeople,
      },
      group: {
        registrations: metrics.groupCount,
        people: groupPeople,
      },
    },
    recentRegistrations,
    generatedAt: nowMadagascarIso(),
  };
}

export interface RegistrationFilterParams {
  search?: string;
  date?: string;
  country?: string;
  profile?: ProfileId | "";
  type?: RegistrationType | "";
  sort?: "newest" | "oldest" | "people_desc";
  page?: number;
  pageSize?: number;
}

export function filterAndPaginateRegistrations(
  registrations: RegistrationRecord[],
  params: RegistrationFilterParams,
): {
  items: RegistrationRecord[];
  totalItems: number;
  totalPages: number;
  page: number;
  pageSize: number;
  summary: DashboardMetrics;
} {
  const searchNorm = (params.search ?? "").trim().toLowerCase();

  const filtered = registrations.filter((reg) => {
    if (params.date && reg.visitDate !== params.date) return false;
    if (params.country && reg.representative.country !== params.country) {
      return false;
    }
    if (params.profile && reg.representative.profile !== params.profile) {
      return false;
    }
    if (params.type && reg.type !== params.type) return false;

    if (searchNorm) {
      const haystack = [
        reg.id,
        reg.representative.fullName,
        reg.representative.organization,
        reg.representative.email,
        reg.representative.phone,
        ...reg.companions.map((c) => c.fullName),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(searchNorm)) return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (params.sort === "oldest") {
      return a.registeredAt.localeCompare(b.registeredAt);
    }
    if (params.sort === "people_desc") {
      return (
        b.totalPeople - a.totalPeople ||
        b.registeredAt.localeCompare(a.registeredAt)
      );
    }
    return b.registeredAt.localeCompare(a.registeredAt);
  });

  const pageSize = Math.max(1, Math.min(100, params.pageSize ?? 20));
  const totalItems = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.max(1, Math.min(totalPages, params.page ?? 1));
  const start = (page - 1) * pageSize;

  return {
    items: sorted.slice(start, start + pageSize),
    totalItems,
    totalPages,
    page,
    pageSize,
    summary: computeMetrics(filtered),
  };
}
