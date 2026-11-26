"use client";

import { CheckCircle2, KeyRound, Shield, UserPlus, Wifi } from "lucide-react";
import * as React from "react";
import {
  Badge,
  Button,
  Input,
  Label,
  Panel,
  Skeleton,
} from "@/components/ui/primitives";
import type { AdminRole, AuditLogEntry, EventConfig } from "@/lib/types";
import { formatMadagascarDateTime } from "@/lib/time";

interface SettingsPayload {
  event: EventConfig;
  settings: {
    wifiSsid: string;
    wifiSecurity: "WPA" | "nopass";
    wifiPassword: string;
    serverPort: number;
    configuredIp: string;
    sessionHours: number;
    retentionDays: number;
  };
  admins: Array<{
    id: string;
    username: string;
    fullName: string;
    role: AdminRole;
    active: boolean;
    createdAt: string;
  }>;
  auditLogs: AuditLogEntry[];
  currentRole: AdminRole;
}

export default function AdminSettingsPage() {
  const [data, setData] = React.useState<SettingsPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Settings form
  const [wifiSsid, setWifiSsid] = React.useState("OTSM-FOIRE-2026");
  const [wifiSecurity, setWifiSecurity] = React.useState<"WPA" | "nopass">(
    "WPA",
  );
  const [wifiPassword, setWifiPassword] = React.useState("");
  const [configuredIp, setConfiguredIp] = React.useState("");
  const [sessionHours, setSessionHours] = React.useState(12);
  const [retentionDays, setRetentionDays] = React.useState(365);

  // Event form (super_admin)
  const [eventName, setEventName] = React.useState("");
  const [eventStatus, setEventStatus] = React.useState<
    "active" | "upcoming" | "closed"
  >("active");

  // New admin form (super_admin)
  const [newUsername, setNewUsername] = React.useState("");
  const [newFullName, setNewFullName] = React.useState("");
  const [newRole, setNewRole] = React.useState<AdminRole>("admin");
  const [newPassword, setNewPassword] = React.useState("");

  const loadSettings = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      if (res.ok) {
        const json = (await res.json()) as SettingsPayload;
        setData(json);
        setWifiSsid(json.settings.wifiSsid);
        setWifiSecurity(json.settings.wifiSecurity);
        setWifiPassword(json.settings.wifiPassword);
        setConfiguredIp(json.settings.configuredIp);
        setSessionHours(json.settings.sessionHours);
        setRetentionDays(json.settings.retentionDays);
        setEventName(json.event.name);
        setEventStatus(json.event.status);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const body: Record<string, unknown> = {
        settings: {
          wifiSsid,
          wifiSecurity,
          wifiPassword,
          configuredIp,
          sessionHours,
          retentionDays,
        },
      };
      if (data?.currentRole === "super_admin") {
        body.event = {
          name: eventName,
          status: eventStatus,
        };
      }
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setMessage({
          type: "error",
          text: json?.error?.message || "Erreur d'enregistrement.",
        });
        return;
      }
      setMessage({
        type: "success",
        text: "Paramètres enregistrés avec succès.",
      });
      await loadSettings();
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername,
          fullName: newFullName,
          role: newRole,
          password: newPassword,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setMessage({
          type: "error",
          text: json?.error?.message || "Impossible de créer le compte.",
        });
        return;
      }
      setNewUsername("");
      setNewFullName("");
      setNewPassword("");
      setMessage({
        type: "success",
        text: `Compte administrateur « ${json.admin.username} » créé.`,
      });
      await loadSettings();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleAdmin(id: string, active: boolean) {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggleAdmin: { id, active } }),
    });
    if (res.ok) {
      await loadSettings();
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-ink">Paramètres</h1>
        <p className="text-sm text-slate mt-0.5">
          Configuration du réseau Wi-Fi local, des sessions et des comptes
          administrateurs.
        </p>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-start gap-2 ${
            message.type === "success"
              ? "border-success/35 bg-[#EAF6F0] text-success"
              : "border-danger/35 bg-[#FCEEEE] text-danger"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{message.text}</span>
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-6">
        <Panel className="p-5 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-border">
            <Wifi className="w-4 h-4 text-forest" />
            <h2 className="text-base font-semibold text-ink">
              Réseau Wi-Fi & serveur local
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="set-ssid">Nom du réseau Wi-Fi (SSID)</Label>
              <Input
                id="set-ssid"
                value={wifiSsid}
                onChange={(e) => setWifiSsid(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="set-sec">Sécurité Wi-Fi</Label>
              <select
                id="set-sec"
                value={wifiSecurity}
                onChange={(e) =>
                  setWifiSecurity(e.target.value as "WPA" | "nopass")
                }
                className="w-full h-11 px-3 rounded-lg bg-surface border border-border text-sm text-ink"
              >
                <option value="WPA">WPA2 / WPA3 (avec mot de passe)</option>
                <option value="nopass">Ouvert (sans mot de passe)</option>
              </select>
            </div>

            {wifiSecurity === "WPA" && (
              <div>
                <Label htmlFor="set-wpass">
                  Mot de passe du hotspot (utilisé pour le QR Code Wi-Fi)
                </Label>
                <Input
                  id="set-wpass"
                  type="text"
                  value={wifiPassword}
                  onChange={(e) => setWifiPassword(e.target.value)}
                  placeholder="Mot de passe du point d'accès Windows"
                />
              </div>
            )}

            <div>
              <Label htmlFor="set-ip">Adresse IPv4 locale fixée</Label>
              <Input
                id="set-ip"
                value={configuredIp}
                onChange={(e) => setConfiguredIp(e.target.value)}
                placeholder="Ex. : 192.168.137.1"
                className="font-mono"
              />
            </div>

            <div>
              <Label htmlFor="set-sess">Expiration session (heures)</Label>
              <Input
                id="set-sess"
                type="number"
                min={1}
                max={168}
                value={sessionHours}
                onChange={(e) =>
                  setSessionHours(Number.parseInt(e.target.value, 10) || 12)
                }
              />
            </div>

            <div>
              <Label htmlFor="set-ret">Conservation des données (jours)</Label>
              <Input
                id="set-ret"
                type="number"
                min={7}
                max={3650}
                value={retentionDays}
                onChange={(e) =>
                  setRetentionDays(Number.parseInt(e.target.value, 10) || 365)
                }
              />
            </div>
          </div>

          {data.currentRole === "super_admin" && (
            <div className="pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="ev-name">Nom de l&apos;événement</Label>
                <Input
                  id="ev-name"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="ev-status">Statut</Label>
                <select
                  id="ev-status"
                  value={eventStatus}
                  onChange={(e) =>
                    setEventStatus(
                      e.target.value as "active" | "upcoming" | "closed",
                    )
                  }
                  className="w-full h-11 px-3 rounded-lg bg-surface border border-border text-sm text-ink"
                >
                  <option value="active">Actif</option>
                  <option value="upcoming">À venir</option>
                  <option value="closed">Clôturé</option>
                </select>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Enregistrement..." : "Enregistrer les paramètres"}
            </Button>
          </div>
        </Panel>
      </form>

      {/* Super Admin: Account Management & Audit Log */}
      {data.currentRole === "super_admin" && (
        <>
          <Panel className="p-5 space-y-5">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <Shield className="w-4 h-4 text-forest" />
              <h2 className="text-base font-semibold text-ink">
                Comptes administrateurs
              </h2>
            </div>

            <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
              {data.admins.map((adm) => (
                <div
                  key={adm.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-surface text-sm"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      {adm.fullName}{" "}
                      <span className="font-mono text-xs text-slate">
                        ({adm.username})
                      </span>
                    </p>
                    <p className="text-xs text-slate">
                      {adm.role === "super_admin"
                        ? "Administrateur principal"
                        : "Administrateur OTSM"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={adm.active ? "success" : "danger"}>
                      {adm.active ? "Actif" : "Désactivé"}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleAdmin(adm.id, !adm.active)}
                    >
                      {adm.active ? "Désactiver" : "Activer"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateAdmin}
              className="pt-4 border-t border-border space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <UserPlus className="w-4 h-4 text-forest" />
                <span>Ajouter un compte administrateur</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <Input
                  placeholder="Identifiant"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  required
                />
                <Input
                  placeholder="Nom complet"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  required
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as AdminRole)}
                  className="h-11 px-3 rounded-lg bg-surface border border-border text-sm text-ink"
                >
                  <option value="admin">Administrateur OTSM</option>
                  <option value="super_admin">Administrateur principal</option>
                </select>
                <Input
                  type="password"
                  placeholder="Mot de passe (8+ car.)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="secondary" disabled={saving}>
                  <KeyRound className="w-4 h-4" />
                  <span>Créer le compte</span>
                </Button>
              </div>
            </form>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="text-base font-semibold text-ink">
                Journal des opérations
              </h2>
            </div>
            {data.auditLogs.length === 0 ? (
              <p className="p-6 text-sm text-slate text-center">
                Aucune opération enregistrée.
              </p>
            ) : (
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-ivory/75 text-slate border-b border-border sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Horodatage</th>
                      <th className="px-4 py-2.5 font-medium">Acteur</th>
                      <th className="px-4 py-2.5 font-medium">Action</th>
                      <th className="px-4 py-2.5 font-medium">Détails</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-2.5 text-slate tabular-nums whitespace-nowrap">
                          {formatMadagascarDateTime(log.timestamp)}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-ink whitespace-nowrap">
                          {log.actorUsername}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-forest whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="px-4 py-2.5 text-ink">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
