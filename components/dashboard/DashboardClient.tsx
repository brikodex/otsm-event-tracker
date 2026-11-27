"use client";

import {
  Activity,
  Briefcase,
  ChevronRight,
  FileText,
  RefreshCw,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Button, Panel, Skeleton } from "@/components/ui/primitives";
import { getCountryName, getProfileLabel } from "@/lib/options";
import { formatMadagascarTime } from "@/lib/time";
import type { DashboardPayload } from "@/lib/types";

interface HealthSummary {
  status: string;
  registrationsCount: number;
  lastBackup: { createdAt: string } | null;
}

export function DashboardClient() {
  const [data, setData] = React.useState<DashboardPayload | null>(null);
  const [health, setHealth] = React.useState<HealthSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const [dashRes, healthRes] = await Promise.all([
        fetch("/api/admin/dashboard", { cache: "no-store" }),
        fetch("/api/admin/health", { cache: "no-store" }),
      ]);

      if (dashRes.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      if (!dashRes.ok) {
        throw new Error("Erreur de chargement des statistiques.");
      }

      const dashJson = (await dashRes.json()) as DashboardPayload;
      setData(dashJson);
      if (healthRes.ok) {
        setHealth((await healthRes.json()) as HealthSummary);
      }
      setError(null);
    } catch (err) {
      setError((err as Error).message || "Impossible d'actualiser.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData(false);
    const interval = setInterval(() => {
      void loadData(false);
    }, 8000);
    return () => clearInterval(interval);
  }, [loadData]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-10 w-32" />
        </div>
        <Skeleton className="h-36 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <Panel className="p-6 text-center space-y-3">
        <p className="text-sm text-danger">{error || "Données indisponibles."}</p>
        <Button onClick={() => loadData(true)}>Réessayer</Button>
      </Panel>
    );
  }

  const m = data.metrics;
  const kpis = [
    {
      label: "Total des personnes enregistrées",
      value: m.totalPeople,
      icon: Users,
      highlight: true,
    },
    {
      label: "Nombre d'inscriptions",
      value: m.totalRegistrations,
      icon: FileText,
    },
    {
      label: "Visiteurs individuels",
      value: m.individualCount,
      icon: UserCheck,
    },
    {
      label: "Groupes",
      value: m.groupCount,
      icon: Users,
    },
    {
      label: "Accompagnateurs déclarés",
      value: m.companionsCount,
      icon: UserPlus,
    },
    {
      label: "Visiteurs professionnels",
      value: m.professionalVisitorsCount,
      icon: Briefcase,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Vue générale</h1>
          <p className="text-sm text-slate mt-0.5">
            {data.event.name} · {data.event.location}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {health && (
            <Badge variant={health.status === "healthy" ? "success" : "warning"}>
              <Activity className="w-3 h-3" />
              <span>
                {health.status === "healthy"
                  ? "Stockage actif"
                  : "Vérifier stockage"}
              </span>
            </Badge>
          )}
          <span className="text-xs text-slate tabular-nums">
            MàJ {formatMadagascarTime(data.generatedAt)}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(true)}
            disabled={refreshing}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>Actualiser</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-warning/40 bg-[#FBF4E7] text-xs text-[#9A6B1F]">
          {error}
        </div>
      )}

      {/* Unified 6-KPI Panel */}
      <Panel className="overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x divide-border">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className={`p-4 sm:p-5 ${
                  kpi.highlight ? "bg-brand-tint/70" : "bg-surface"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-slate mb-2">
                  <span className="text-xs font-medium leading-tight">
                    {kpi.label}
                  </span>
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      kpi.highlight ? "text-brand" : "text-slate"
                    }`}
                  />
                </div>
                <p
                  className={`text-2xl sm:text-[28px] font-bold tabular-nums leading-none ${
                    kpi.highlight ? "text-brand-ink" : "text-ink"
                  }`}
                >
                  {kpi.value}
                </p>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Daily Chart + Type Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel className="lg:col-span-2 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Évolution des trois journées
              </h2>
              <p className="text-xs text-slate">
                Personnes enregistrées et fiches soumises (27, 28, 29 nov.)
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.dailyStats}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E8E2D7"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#5C6068", fontSize: 12 }}
                  axisLine={{ stroke: "#E8E2D7" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#5C6068", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "#FAF8F4" }}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E8E2D7",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="totalPeople"
                  name="Total personnes"
                  fill="#111214"
                  radius={[6, 6, 0, 0]}
                  barSize={32}
                />
                <Bar
                  dataKey="registrations"
                  name="Inscriptions"
                  fill="#E68415"
                  radius={[6, 6, 0, 0]}
                  barSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        {/* Répartition Individuel / Groupe & Journées */}
        <Panel className="p-5 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Individuels et groupes
            </h2>
            <p className="text-xs text-slate mt-0.5">
              Répartition des fiches et des personnes
            </p>
          </div>

          <div className="space-y-3">
            <div className="p-3.5 rounded-lg bg-ivory border border-border flex items-center justify-between">
              <div>
                <p className="text-xs text-slate">Visites individuelles</p>
                <p className="text-lg font-bold text-ink tabular-nums">
                  {data.byType.individual.people}{" "}
                  <span className="text-xs font-normal text-slate">pers.</span>
                </p>
              </div>
              <Badge variant="neutral" className="tabular-nums">
                {data.byType.individual.registrations} fiches
              </Badge>
            </div>

            <div className="p-3.5 rounded-lg bg-ivory border border-border flex items-center justify-between">
              <div>
                <p className="text-xs text-slate">Visites en groupe</p>
                <p className="text-lg font-bold text-ink tabular-nums">
                  {data.byType.group.people}{" "}
                  <span className="text-xs font-normal text-slate">pers.</span>
                </p>
              </div>
              <Badge variant="forest" className="tabular-nums">
                {data.byType.group.registrations} groupes
              </Badge>
            </div>
          </div>

          <div className="pt-2 border-t border-border space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate">
              Détail par journée
            </p>
            <div className="divide-y divide-border text-xs">
              {data.dailyStats.map((day) => (
                <div
                  key={day.date}
                  className="py-2 flex items-center justify-between"
                >
                  <span className="font-medium text-ink">{day.label}</span>
                  <span className="tabular-nums text-slate">
                    <strong className="text-ink">{day.totalPeople}</strong> pers.
                    · {day.registrations} inscr.
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      {/* Breakdowns: Profils & Pays */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              Répartition par profil
            </h2>
            <Link
              href="/admin/analytics"
              className="text-xs font-semibold text-brand-ink hover:underline"
            >
              Détails
            </Link>
          </div>
          {data.byProfile.length === 0 ? (
            <p className="text-sm text-slate py-6 text-center">
              Aucune donnée enregistrée pour le moment.
            </p>
          ) : (
            <div className="space-y-3">
              {data.byProfile.map((item) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">{item.label}</span>
                    <span className="tabular-nums text-slate">
                      <strong className="text-ink">{item.people}</strong> pers. (
                      {item.percentage} %)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-ivory overflow-hidden">
                    <div
                      className="h-full bg-obsidian rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              Pays d&apos;origine
            </h2>
            <Link
              href="/admin/analytics"
              className="text-xs font-semibold text-brand-ink hover:underline"
            >
              Détails
            </Link>
          </div>
          {data.byCountry.length === 0 ? (
            <p className="text-sm text-slate py-6 text-center">
              Aucune donnée enregistrée pour le moment.
            </p>
          ) : (
            <div className="space-y-3">
              {data.byCountry.slice(0, 7).map((item) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">{item.label}</span>
                    <span className="tabular-nums text-slate">
                      <strong className="text-ink">{item.people}</strong> pers. (
                      {item.percentage} %)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-ivory overflow-hidden">
                    <div
                      className="h-full bg-brand rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* Recent Activity */}
      <Panel className="overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Activité récente
            </h2>
            <p className="text-xs text-slate">
              Dernières inscriptions enregistrées
            </p>
          </div>
          <Link
            href="/admin/registrations"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-ink hover:underline"
          >
            <span>Voir toutes les fiches</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {data.recentRegistrations.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate">
            Aucune inscription enregistrée. Scannez le QR Code du stand ou
            utilisez la saisie manuelle pour commencer.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-ivory/70 text-xs text-slate uppercase tracking-wider border-b border-border">
                <tr>
                  <th className="px-5 py-3 font-medium">Représentant</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Profil</th>
                  <th className="px-4 py-3 font-medium">Pays</th>
                  <th className="px-4 py-3 font-medium text-right">Personnes</th>
                  <th className="px-5 py-3 font-medium text-right">Heure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.recentRegistrations.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-ivory/50 transition-colors"
                  >
                    <td className="px-5 py-3 font-medium text-ink">
                      <Link
                        href={`/admin/registrations/${encodeURIComponent(item.id)}`}
                        className="hover:text-forest hover:underline"
                      >
                        {item.fullName}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={item.type === "group" ? "forest" : "neutral"}
                      >
                        {item.type === "group" ? "Groupe" : "Individuel"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate">
                      {getProfileLabel(item.profile)}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink">
                      {getCountryName(item.country)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-ink tabular-nums">
                      {item.totalPeople}
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-slate tabular-nums">
                      {formatMadagascarTime(item.registeredAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
