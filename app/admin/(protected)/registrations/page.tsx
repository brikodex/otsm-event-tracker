"use client";

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";
import {
  Badge,
  Button,
  Input,
  Label,
  Panel,
  Skeleton,
} from "@/components/ui/primitives";
import { COUNTRIES, getCountryName, getProfileLabel, PROFILES } from "@/lib/options";
import {
  FAIR_DATES,
  formatMadagascarDate,
  formatMadagascarTime,
} from "@/lib/time";
import type {
  DashboardMetrics,
  ProfileId,
  RegistrationRecord,
  RegistrationType,
} from "@/lib/types";

interface ListResponse {
  items: RegistrationRecord[];
  totalItems: number;
  totalPages: number;
  page: number;
  pageSize: number;
  summary: DashboardMetrics;
}

export default function AdminRegistrationsPage() {
  const [data, setData] = React.useState<ListResponse | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [search, setSearch] = React.useState("");
  const [date, setDate] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [profile, setProfile] = React.useState<ProfileId | "">("");
  const [type, setType] = React.useState<RegistrationType | "">("");
  const [sort, setSort] = React.useState<"newest" | "oldest" | "people_desc">(
    "newest",
  );
  const [page, setPage] = React.useState(1);

  // Manual entry modal (Section 17 backup procedure)
  const [manualOpen, setManualOpen] = React.useState(false);
  const [manualType, setManualType] = React.useState<RegistrationType>("individual");
  const [manualName, setManualName] = React.useState("");
  const [manualCountry, setManualCountry] = React.useState("MG");
  const [manualProfile, setManualProfile] = React.useState<ProfileId>("visitor");
  const [manualOrg, setManualOrg] = React.useState("");
  const [manualPhone, setManualPhone] = React.useState("");
  const [manualCompanions, setManualCompanions] = React.useState("1");
  const [manualSaving, setManualSaving] = React.useState(false);
  const [manualError, setManualError] = React.useState<string | null>(null);

  const loadList = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (date) qs.set("date", date);
      if (country) qs.set("country", country);
      if (profile) qs.set("profile", profile);
      if (type) qs.set("type", type);
      qs.set("sort", sort);
      qs.set("page", String(page));
      qs.set("pageSize", "20");

      const res = await fetch(`/api/admin/registrations?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      if (res.ok) {
        setData((await res.json()) as ListResponse);
      }
    } finally {
      setLoading(false);
    }
  }, [search, date, country, profile, type, sort, page]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void loadList();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadList]);

  function resetFilters() {
    setSearch("");
    setDate("");
    setCountry("");
    setProfile("");
    setType("");
    setSort("newest");
    setPage(1);
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    setManualError(null);
    if (manualName.trim().length < 2) {
      setManualError("Nom et prénom requis.");
      return;
    }

    const compCount =
      manualType === "group"
        ? Math.max(1, Number.parseInt(manualCompanions, 10) || 1)
        : 0;

    setManualSaving(true);
    try {
      const res = await fetch("/api/admin/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: manualType,
          representative: {
            fullName: manualName.trim(),
            country: manualCountry,
            profile: manualProfile,
            organization: manualOrg.trim(),
            phone: manualPhone.trim(),
            email: "",
          },
          companionsCount: compCount,
          companions: Array.from({ length: compCount }, () => ({
            fullName: "",
            profile: manualProfile,
          })),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setManualError(json?.error?.message || "Erreur lors de l'enregistrement.");
        return;
      }
      setManualOpen(false);
      setManualName("");
      setManualOrg("");
      setManualPhone("");
      await loadList();
    } finally {
      setManualSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            Gestion des inscriptions
          </h1>
          <p className="text-sm text-slate mt-0.5">
            Consultez, recherchez et corrigez les fiches visiteurs enregistrées.
          </p>
        </div>

        <Button onClick={() => setManualOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Saisie d&apos;accueil</span>
        </Button>
      </div>

      {/* Filters */}
      <Panel className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Rechercher nom, ID, organisation..."
              className="pl-9 h-10 text-sm"
            />
          </div>

          <select
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrer par journée"
            className="h-10 px-3 rounded-lg bg-surface border border-border text-sm text-ink"
          >
            <option value="">Toutes les journées</option>
            {FAIR_DATES.map((d) => (
              <option key={d.date} value={d.date}>
                {d.label}
              </option>
            ))}
          </select>

          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value as RegistrationType | "");
              setPage(1);
            }}
            aria-label="Filtrer par type"
            className="h-10 px-3 rounded-lg bg-surface border border-border text-sm text-ink"
          >
            <option value="">Tous les types</option>
            <option value="individual">Individuel</option>
            <option value="group">Groupe</option>
          </select>

          <select
            value={profile}
            onChange={(e) => {
              setProfile(e.target.value as ProfileId | "");
              setPage(1);
            }}
            aria-label="Filtrer par profil"
            className="h-10 px-3 rounded-lg bg-surface border border-border text-sm text-ink"
          >
            <option value="">Tous les profils</option>
            {PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrer par pays"
            className="h-10 px-3 rounded-lg bg-surface border border-border text-sm text-ink"
          >
            <option value="">Tous les pays</option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate">
          <div className="flex items-center gap-3">
            {data && (
              <span className="tabular-nums">
                <strong className="text-ink">{data.totalItems}</strong>{" "}
                inscription(s) ·{" "}
                <strong className="text-forest">
                  {data.summary.totalPeople}
                </strong>{" "}
                personne(s)
              </span>
            )}
            {(search || date || country || profile || type) && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-forest font-medium hover:underline cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span>Tri :</span>
            <select
              value={sort}
              onChange={(e) =>
                setSort(e.target.value as "newest" | "oldest" | "people_desc")
              }
              className="h-8 px-2 rounded-md bg-ivory border border-border text-xs text-ink"
            >
              <option value="newest">Plus récentes</option>
              <option value="oldest">Plus anciennes</option>
              <option value="people_desc">Nombre de personnes</option>
            </select>
          </div>
        </div>
      </Panel>

      {/* Data Table */}
      <Panel className="overflow-hidden">
        {loading && !data ? (
          <div className="p-6 space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate space-y-2">
            <p>Aucune inscription ne correspond aux critères sélectionnés.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-ivory/75 text-xs text-slate uppercase tracking-wider border-b border-border">
                  <tr>
                    <th className="px-4 py-3 font-medium">Identifiant</th>
                    <th className="px-4 py-3 font-medium">Nom</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Pays</th>
                    <th className="px-4 py-3 font-medium">Profil</th>
                    <th className="px-4 py-3 font-medium text-right">
                      Personnes
                    </th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Heure</th>
                    <th className="px-4 py-3 font-medium text-right">Détails</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.items.map((reg) => (
                    <tr
                      key={reg.id}
                      className="hover:bg-ivory/45 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-slate tabular-nums whitespace-nowrap">
                        {reg.id}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">
                        {reg.representative.fullName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge
                          variant={reg.type === "group" ? "forest" : "neutral"}
                        >
                          {reg.type === "group" ? "Groupe" : "Individuel"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink whitespace-nowrap">
                        {getCountryName(reg.representative.country)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate whitespace-nowrap">
                        {getProfileLabel(reg.representative.profile)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-ink tabular-nums">
                        {reg.totalPeople}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate tabular-nums whitespace-nowrap">
                        {formatMadagascarDate(reg.visitDate)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate tabular-nums whitespace-nowrap">
                        {formatMadagascarTime(reg.registeredAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Link
                          href={`/admin/registrations/${encodeURIComponent(reg.id)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border text-xs font-medium text-ink hover:bg-ivory"
                        >
                          <Eye className="w-3.5 h-3.5 text-forest" />
                          <span>Ouvrir</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.totalPages > 1 && (
              <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs text-slate">
                <span className="tabular-nums">
                  Page {data.page} sur {data.totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Précédent</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(data.totalPages, p + 1))
                    }
                  >
                    <span>Suivant</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Panel>

      {/* Modal Saisie Manuelle d'accueil */}
      {manualOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <Panel className="w-full max-w-md p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <h2 className="text-base font-bold text-ink">
                Saisie manuelle d&apos;accueil
              </h2>
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="p-1 text-slate hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-3.5">
              <div>
                <Label>Type de visite</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setManualType("individual")}
                    className={`h-10 rounded-lg border text-sm font-medium cursor-pointer ${
                      manualType === "individual"
                        ? "bg-forest-tint border-forest text-forest-dark"
                        : "border-border text-ink"
                    }`}
                  >
                    Individuel
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualType("group")}
                    className={`h-10 rounded-lg border text-sm font-medium cursor-pointer ${
                      manualType === "group"
                        ? "bg-forest-tint border-forest text-forest-dark"
                        : "border-border text-ink"
                    }`}
                  >
                    Groupe
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="man-name" required>
                  Nom et prénom du représentant
                </Label>
                <Input
                  id="man-name"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  required
                />
              </div>

              {manualType === "group" && (
                <div>
                  <Label htmlFor="man-comp" required>
                    Nombre d&apos;accompagnateurs (représentant non compris)
                  </Label>
                  <Input
                    id="man-comp"
                    type="number"
                    min={1}
                    max={500}
                    value={manualCompanions}
                    onChange={(e) => setManualCompanions(e.target.value)}
                    required
                  />
                </div>
              )}

              <div>
                <Label htmlFor="man-country" required>
                  Pays
                </Label>
                <select
                  id="man-country"
                  value={manualCountry}
                  onChange={(e) => setManualCountry(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-surface border border-border text-sm text-ink"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="man-profile" required>
                  Profil
                </Label>
                <select
                  id="man-profile"
                  value={manualProfile}
                  onChange={(e) => setManualProfile(e.target.value as ProfileId)}
                  className="w-full h-11 px-3 rounded-lg bg-surface border border-border text-sm text-ink"
                >
                  {PROFILES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <Label htmlFor="man-org">Organisation</Label>
                  <Input
                    id="man-org"
                    value={manualOrg}
                    onChange={(e) => setManualOrg(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="man-phone">Téléphone</Label>
                  <Input
                    id="man-phone"
                    value={manualPhone}
                    onChange={(e) => setManualPhone(e.target.value)}
                  />
                </div>
              </div>

              {manualError && (
                <p className="text-xs text-danger">{manualError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setManualOpen(false)}
                >
                  Annuler
                </Button>
                <Button type="submit" disabled={manualSaving}>
                  {manualSaving ? "Enregistrement..." : "Enregistrer"}
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      )}
    </div>
  );
}
