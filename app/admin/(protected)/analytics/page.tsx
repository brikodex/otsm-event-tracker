"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Panel, Skeleton } from "@/components/ui/primitives";
import { FAIR_DATES } from "@/lib/time";
import type { DashboardPayload } from "@/lib/types";

interface AnalyticsResponse extends DashboardPayload {
  hourly: Array<{ hour: string; registrations: number; people: number }>;
  averageGroupSize: number;
  dateFilter: string;
}

export default function AdminAnalyticsPage() {
  const [dateFilter, setDateFilter] = React.useState("");
  const [data, setData] = React.useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    const qs = dateFilter ? `?date=${encodeURIComponent(dateFilter)}` : "";
    fetch(`/api/admin/analytics${qs}`, { cache: "no-store" })
      .then((res) => {
        if (res.status === 401) {
          window.location.href = "/admin/login";
          return null;
        }
        return res.json();
      })
      .then((json: AnalyticsResponse | null) => {
        if (active && json) {
          setData(json);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dateFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            Statistiques détaillées
          </h1>
          <p className="text-sm text-slate mt-0.5">
            Analyse horaire, profils et provenances géographiques.
          </p>
        </div>

        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filtrer par journée"
          className="h-10 px-3.5 rounded-lg bg-surface border border-border text-sm text-ink"
        >
          <option value="">Toutes les journées (27–29 nov.)</option>
          {FAIR_DATES.map((d) => (
            <option key={d.date} value={d.date}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      {loading && !data ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : data ? (
        <>
          <Panel className="overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-border">
              <div className="p-4 sm:p-5">
                <p className="text-xs text-slate">Personnes déclarées</p>
                <p className="text-2xl font-bold text-forest tabular-nums mt-1">
                  {data.metrics.totalPeople}
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <p className="text-xs text-slate">Fiches enregistrées</p>
                <p className="text-2xl font-bold text-ink tabular-nums mt-1">
                  {data.metrics.totalRegistrations}
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <p className="text-xs text-slate">Taille moyenne des groupes</p>
                <p className="text-2xl font-bold text-ink tabular-nums mt-1">
                  {data.averageGroupSize}{" "}
                  <span className="text-xs font-normal text-slate">pers.</span>
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <p className="text-xs text-slate">Part de professionnels</p>
                <p className="text-2xl font-bold text-ink tabular-nums mt-1">
                  {data.metrics.totalPeople > 0
                    ? Math.round(
                        (data.metrics.professionalVisitorsCount /
                          data.metrics.totalPeople) *
                          100,
                      )
                    : 0}{" "}
                  %
                </p>
              </div>
            </div>
          </Panel>

          <Panel className="p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Affluence par heure (UTC+03:00 Madagascar)
              </h2>
              <p className="text-xs text-slate">
                Personnes enregistrées selon l&apos;horodatage serveur
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data.hourly}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E8E2D7"
                  />
                  <XAxis
                    dataKey="hour"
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
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E8E2D7",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="people"
                    name="Personnes"
                    stroke="#E68415"
                    strokeWidth={2.5}
                    fill="#FFF4E3"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Panel className="overflow-hidden">
              <div className="px-5 py-4 border-b border-border">
                <h2 className="text-base font-semibold text-ink">
                  Tous les profils représentés
                </h2>
              </div>
              {data.byProfile.length === 0 ? (
                <p className="p-6 text-sm text-slate text-center">
                  Aucune donnée disponible.
                </p>
              ) : (
                <table className="w-full text-sm text-left">
                  <thead className="bg-ivory/70 text-xs text-slate border-b border-border">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Profil</th>
                      <th className="px-4 py-2.5 font-medium text-right">
                        Fiches
                      </th>
                      <th className="px-4 py-2.5 font-medium text-right">
                        Personnes
                      </th>
                      <th className="px-5 py-2.5 font-medium text-right">
                        Part
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.byProfile.map((p) => (
                      <tr key={p.key}>
                        <td className="px-5 py-2.5 font-medium text-ink">
                          {p.label}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate">
                          {p.registrations}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-ink">
                          {p.people}
                        </td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-slate">
                          {p.percentage} %
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Panel>

            <Panel className="overflow-hidden">
              <div className="px-5 py-4 border-b border-border">
                <h2 className="text-base font-semibold text-ink">
                  Tous les pays représentés
                </h2>
              </div>
              {data.byCountry.length === 0 ? (
                <p className="p-6 text-sm text-slate text-center">
                  Aucune donnée disponible.
                </p>
              ) : (
                <table className="w-full text-sm text-left">
                  <thead className="bg-ivory/70 text-xs text-slate border-b border-border">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Pays</th>
                      <th className="px-4 py-2.5 font-medium text-right">
                        Fiches
                      </th>
                      <th className="px-4 py-2.5 font-medium text-right">
                        Personnes
                      </th>
                      <th className="px-5 py-2.5 font-medium text-right">
                        Part
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.byCountry.map((c) => (
                      <tr key={c.key}>
                        <td className="px-5 py-2.5 font-medium text-ink">
                          {c.label}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate">
                          {c.registrations}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-ink">
                          {c.people}
                        </td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-slate">
                          {c.percentage} %
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Panel>
          </div>
        </>
      ) : null}
    </div>
  );
}
