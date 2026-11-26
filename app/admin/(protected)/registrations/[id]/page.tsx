"use client";

import {
  ArrowLeft,
  Check,
  Edit3,
  Loader2,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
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
import { formatMadagascarDateTime } from "@/lib/time";
import type { CompanionRecord, ProfileId, RegistrationRecord } from "@/lib/types";

export default function RegistrationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [reg, setReg] = React.useState<RegistrationRecord | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [editing, setEditing] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Edit state
  const [fullName, setFullName] = React.useState("");
  const [country, setCountry] = React.useState("MG");
  const [profile, setProfile] = React.useState<ProfileId>("visitor");
  const [organization, setOrganization] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [visitDate, setVisitDate] = React.useState("");
  const [companionsCount, setCompanionsCount] = React.useState(0);
  const [companions, setCompanions] = React.useState<CompanionRecord[]>([]);

  const loadDetail = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/registrations/${encodeURIComponent(id)}`,
        { cache: "no-store" },
      );
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      if (!res.ok) {
        setReg(null);
        return;
      }
      const json = (await res.json()) as { registration: RegistrationRecord };
      const r = json.registration;
      setReg(r);
      setFullName(r.representative.fullName);
      setCountry(r.representative.country);
      setProfile(r.representative.profile);
      setOrganization(r.representative.organization);
      setPhone(r.representative.phone);
      setEmail(r.representative.email);
      setVisitDate(r.visitDate);
      setCompanionsCount(r.companionsCount);
      setCompanions(r.companions);
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  function handleCompanionsCountChange(nextCount: number) {
    const safe = Math.max(1, Math.min(500, nextCount));
    setCompanionsCount(safe);
    setCompanions((prev) => {
      const arr: CompanionRecord[] = [];
      for (let i = 0; i < safe; i++) {
        arr.push(prev[i] ?? { fullName: "", profile: "" });
      }
      return arr;
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!reg) return;
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch(
        `/api/admin/registrations/${encodeURIComponent(reg.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitDate,
            representative: {
              fullName: fullName.trim(),
              country,
              profile,
              organization: organization.trim(),
              phone: phone.trim(),
              email: email.trim(),
            },
            companionsCount: reg.type === "group" ? companionsCount : 0,
            companions: reg.type === "group" ? companions : [],
          }),
        },
      );

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setMessage({
          type: "error",
          text: json?.error?.message || "Impossible d'enregistrer les modifications.",
        });
        return;
      }

      setReg(json.registration);
      setEditing(false);
      setMessage({
        type: "success",
        text: "Modifications enregistrées et journalisées.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!reg) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/admin/registrations/${encodeURIComponent(reg.id)}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        router.push("/admin/registrations");
        router.refresh();
      } else {
        setMessage({
          type: "error",
          text: "Impossible de supprimer cette fiche.",
        });
        setSaving(false);
      }
    } catch {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!reg) {
    return (
      <Panel className="p-8 text-center space-y-3">
        <p className="text-sm text-slate">Inscription introuvable.</p>
        <Link
          href="/admin/registrations"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à la liste</span>
        </Link>
      </Panel>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/admin/registrations"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate hover:text-ink"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour aux inscriptions</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-ink">{reg.id}</h1>
            <Badge variant={reg.type === "group" ? "forest" : "neutral"}>
              {reg.type === "group" ? "Groupe" : "Individuel"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!editing && (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Edit3 className="w-4 h-4" />
              <span>Modifier</span>
            </Button>
          )}
          <Button
            variant="danger"
            onClick={() => setConfirmDelete(true)}
            disabled={saving}
          >
            <Trash2 className="w-4 h-4" />
            <span>Supprimer</span>
          </Button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            message.type === "success"
              ? "border-success/35 bg-[#EAF6F0] text-success"
              : "border-danger/35 bg-[#FCEEEE] text-danger"
          }`}
        >
          {message.text}
        </div>
      )}

      {!editing ? (
        <div className="space-y-5">
          <Panel className="p-5">
            <h2 className="text-base font-semibold text-ink pb-3 border-b border-border mb-4">
              Informations de l&apos;inscription
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate">Identifiant</dt>
                <dd className="font-mono font-medium text-ink mt-0.5">{reg.id}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate">Horodatage serveur</dt>
                <dd className="font-medium text-ink tabular-nums mt-0.5">
                  {formatMadagascarDateTime(reg.registeredAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate">Représentant</dt>
                <dd className="font-semibold text-ink mt-0.5">
                  {reg.representative.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate">Pays</dt>
                <dd className="text-ink mt-0.5">
                  {getCountryName(reg.representative.country)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate">Profil</dt>
                <dd className="text-ink mt-0.5">
                  {getProfileLabel(reg.representative.profile)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate">Organisation</dt>
                <dd className="text-ink mt-0.5">
                  {reg.representative.organization || (
                    <span className="text-slate">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate">Téléphone</dt>
                <dd className="text-ink tabular-nums mt-0.5">
                  {reg.representative.phone || (
                    <span className="text-slate">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate">E-mail</dt>
                <dd className="text-ink mt-0.5">
                  {reg.representative.email || (
                    <span className="text-slate">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate">Nombre d&apos;accompagnateurs</dt>
                <dd className="font-semibold text-ink tabular-nums mt-0.5">
                  {reg.companionsCount}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate">Total de personnes</dt>
                <dd className="font-bold text-forest tabular-nums mt-0.5">
                  {reg.totalPeople}
                </dd>
              </div>
            </dl>
          </Panel>

          {reg.type === "group" && (
            <Panel className="overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                <h2 className="text-base font-semibold text-ink">
                  Liste des accompagnateurs ({reg.companionsCount})
                </h2>
              </div>
              <div className="divide-y divide-border">
                {reg.companions.map((comp, idx) => (
                  <div
                    key={idx}
                    className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate tabular-nums w-6">
                        #{idx + 1}
                      </span>
                      <span className={comp.fullName ? "text-ink font-medium" : "text-slate"}>
                        {comp.fullName || "Nom non renseigné"}
                      </span>
                    </div>
                    <span className="text-xs text-slate">
                      {comp.profile ? getProfileLabel(comp.profile) : "Profil non renseigné"}
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-5">
          <Panel className="p-5 space-y-4">
            <h2 className="text-base font-semibold text-ink pb-2 border-b border-border">
              Modifier la fiche
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-name" required>
                  Nom et prénom
                </Label>
                <Input
                  id="edit-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit-date" required>
                  Date de visite (AAAA-MM-JJ)
                </Label>
                <Input
                  id="edit-date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit-country" required>
                  Pays
                </Label>
                <select
                  id="edit-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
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
                <Label htmlFor="edit-profile" required>
                  Profil
                </Label>
                <select
                  id="edit-profile"
                  value={profile}
                  onChange={(e) => setProfile(e.target.value as ProfileId)}
                  className="w-full h-11 px-3 rounded-lg bg-surface border border-border text-sm text-ink"
                >
                  {PROFILES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="edit-org">Organisation</Label>
                <Input
                  id="edit-org"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edit-phone">Téléphone</Label>
                <Input
                  id="edit-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="edit-email">E-mail</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            {reg.type === "group" && (
              <div className="pt-4 border-t border-border space-y-3">
                <div className="max-w-xs">
                  <Label htmlFor="edit-count">Nombre d&apos;accompagnateurs</Label>
                  <Input
                    id="edit-count"
                    type="number"
                    min={1}
                    max={500}
                    value={companionsCount}
                    onChange={(e) =>
                      handleCompanionsCountChange(
                        Number.parseInt(e.target.value, 10) || 1,
                      )
                    }
                  />
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {companions.map((comp, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-lg bg-ivory border border-border"
                    >
                      <Input
                        placeholder={`Accompagnateur ${idx + 1} — nom`}
                        value={comp.fullName}
                        onChange={(e) => {
                          const next = [...companions];
                          next[idx] = { ...next[idx], fullName: e.target.value };
                          setCompanions(next);
                        }}
                        className="h-9 text-sm"
                      />
                      <select
                        value={comp.profile}
                        onChange={(e) => {
                          const next = [...companions];
                          next[idx] = {
                            ...next[idx],
                            profile: e.target.value as ProfileId | "",
                          };
                          setCompanions(next);
                        }}
                        className="h-9 px-2.5 rounded-lg bg-surface border border-border text-sm text-ink"
                      >
                        <option value="">Profil non renseigné</option>
                        {PROFILES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                variant="outline"
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Enregistrement...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Enregistrer</span>
                  </>
                )}
              </Button>
            </div>
          </Panel>
        </form>
      )}

      {/* Delete confirmation dialog */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-ink/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <Panel className="w-full max-w-md p-5 space-y-4">
            <h2 className="text-base font-bold text-ink">
              Confirmer la suppression
            </h2>
            <p className="text-sm text-slate leading-relaxed">
              Voulez-vous vraiment supprimer l&apos;inscription{" "}
              <strong className="text-ink">{reg.id}</strong> (
              {reg.representative.fullName}, {reg.totalPeople} personne(s)) ?
              Cette opération est journalisée et les statistiques seront
              immédiatement recalculées.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setConfirmDelete(false)}
                disabled={saving}
              >
                Annuler
              </Button>
              <Button variant="danger" onClick={handleDelete} disabled={saving}>
                {saving ? "Suppression..." : "Supprimer définitivement"}
              </Button>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
