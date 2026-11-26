"use client";

import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  HardDrive,
  Loader2,
  RotateCcw,
  Upload,
} from "lucide-react";
import * as React from "react";
import { Badge, Button, Panel, Skeleton } from "@/components/ui/primitives";
import type { BackupMetadata } from "@/lib/storage/json-store";
import { formatMadagascarDateTime } from "@/lib/time";

interface HealthResponse {
  status: string;
  storageMode?: "upstash-kv" | "local-json";
  uptimeSeconds: number;
  memoryMb: number;
  diskFreeMb: number | null;
  registrationsCount: number;
  storage: {
    ok: boolean;
    files: Record<
      string,
      { exists: boolean; valid: boolean; sizeBytes: number }
    >;
  };
}

export default function AdminBackupsPage() {
  const [backups, setBackups] = React.useState<BackupMetadata[]>([]);
  const [health, setHealth] = React.useState<HealthResponse | null>(null);
  const [role, setRole] = React.useState<string>("admin");
  const [loading, setLoading] = React.useState(true);
  const [creating, setCreating] = React.useState(false);
  const [restoreTarget, setRestoreTarget] =
    React.useState<BackupMetadata | null>(null);
  const [restoring, setRestoring] = React.useState(false);
  const [merging, setMerging] = React.useState(false);
  const mergeInputRef = React.useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, hRes, meRes] = await Promise.all([
        fetch("/api/admin/backup", { cache: "no-store" }),
        fetch("/api/admin/health", { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);
      if (bRes.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      if (bRes.ok) {
        const bJson = (await bRes.json()) as { backups: BackupMetadata[] };
        setBackups(bJson.backups);
      }
      if (hRes.ok) {
        setHealth((await hRes.json()) as HealthResponse);
      }
      if (meRes.ok) {
        const meJson = (await meRes.json()) as {
          admin?: { role: string };
        };
        if (meJson.admin?.role) setRole(meJson.admin.role);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateBackup() {
    setCreating(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/backup", { method: "POST" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFeedback({
          type: "error",
          text: json?.error?.message || "Impossible de créer la sauvegarde.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: `Sauvegarde créée : ${json.backup.filename} (${json.backup.registrationsCount} inscriptions).`,
      });
      await loadAll();
    } finally {
      setCreating(false);
    }
  }

  async function handleRestore() {
    if (!restoreTarget) return;
    setRestoring(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          backupId: restoreTarget.id,
          confirm: true,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFeedback({
          type: "error",
          text: json?.error?.message || "Échec de la restauration.",
        });
        setRestoreTarget(null);
        return;
      }
      setFeedback({
        type: "success",
        text: `Sauvegarde restaurée (${json.restoredRegistrations} fiches, ${json.restoredPeople} personnes). Une copie de sécurité pré-restauration a été enregistrée.`,
      });
      setRestoreTarget(null);
      await loadAll();
    } finally {
      setRestoring(false);
    }
  }

  async function handleMergeFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setMerging(true);
    setFeedback(null);
    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        setFeedback({
          type: "error",
          text: "Le fichier sélectionné n'est pas un JSON valide.",
        });
        return;
      }

      const res = await fetch("/api/admin/backup/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: parsed }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFeedback({
          type: "error",
          text:
            json?.error?.message || "Impossible de fusionner ce fichier JSON.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: `Fusion réussie : +${json.addedCount} fiche(s) ajoutée(s) (+${json.addedPeople} personne(s)), ${json.skippedDuplicates} doublon(s) ignoré(s), ${json.renamedIdsCount} identifiant(s) réattribué(s). Total : ${json.totalAfter} fiche(s).`,
      });
      await loadAll();
    } finally {
      setMerging(false);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            Sauvegardes et intégrité
          </h1>
          <p className="text-sm text-slate mt-0.5">
            Gérez les copies de secours, la fusion Vercel / PC local et l&apos;état du stockage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {role === "super_admin" && (
            <>
              <input
                ref={mergeInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleMergeFile}
                className="hidden"
              />
              <Button
                variant="outline"
                onClick={() => mergeInputRef.current?.click()}
                disabled={merging}
              >
                {merging ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Fusion...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>Fusionner un JSON</span>
                  </>
                )}
              </Button>
            </>
          )}

            <Button onClick={handleCreateBackup} disabled={creating}>
          {creating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Sauvegarde...</span>
            </>
          ) : (
            <>
              <DatabaseBackup className="w-4 h-4" />
              <span>Créer une sauvegarde</span>
            </>
          )}
        </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-start gap-2 ${
            feedback.type === "success"
              ? "border-success/35 bg-[#EAF6F0] text-success"
              : "border-danger/35 bg-[#FCEEEE] text-danger"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* System Health */}
      {health && (
        <Panel className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-forest" />
              <h2 className="text-base font-semibold text-ink">
                État du serveur et du stockage JSON
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="forest">
                {health.storageMode === "upstash-kv"
                  ? "Cloud Upstash Redis / Vercel"
                  : "JSON local (disque PC)"}
              </Badge>
              <Badge variant={health.storage.ok ? "success" : "danger"}>
                {health.storage.ok ? "Intégrité validée" : "Anomalie détectée"}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-ivory border border-border">
              <p className="text-slate">Fiches en base JSON</p>
              <p className="text-lg font-bold text-ink tabular-nums mt-0.5">
                {health.registrationsCount}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-ivory border border-border">
              <p className="text-slate">Disque libre</p>
              <p className="text-lg font-bold text-ink tabular-nums mt-0.5">
                {health.diskFreeMb !== null
                  ? `${Math.round(health.diskFreeMb / 1024)} Go`
                  : "—"}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-ivory border border-border">
              <p className="text-slate">Mémoire Node.js</p>
              <p className="text-lg font-bold text-ink tabular-nums mt-0.5">
                {health.memoryMb} Mo
              </p>
            </div>
            <div className="p-3 rounded-lg bg-ivory border border-border">
              <p className="text-slate">Disponibilité</p>
              <p className="text-lg font-bold text-ink tabular-nums mt-0.5">
                {Math.floor(health.uptimeSeconds / 60)} min
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {Object.entries(health.storage.files).map(([name, info]) => (
              <Badge
                key={name}
                variant={info.valid ? "neutral" : "danger"}
                className="font-mono"
              >
                {name} ({Math.max(1, Math.round(info.sizeBytes / 1024))} Ko)
              </Badge>
            ))}
          </div>
        </Panel>
      )}

      {/* Backups List */}
      <Panel className="overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="text-base font-semibold text-ink">
            Sauvegardes disponibles ({backups.length})
          </h2>
        </div>

        {loading && backups.length === 0 ? (
          <div className="p-5 space-y-2.5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : backups.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate">
            Aucune sauvegarde enregistrée. Cliquez sur « Créer une sauvegarde »
            ci-dessus.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-ivory/70 text-xs text-slate border-b border-border">
                <tr>
                  <th className="px-4 py-3 font-medium">Fichier</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium text-right">
                    Inscriptions
                  </th>
                  <th className="px-4 py-3 font-medium text-right">
                    Personnes
                  </th>
                  <th className="px-4 py-3 font-medium">Intégrité</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {backups.map((b) => (
                  <tr key={b.id} className="hover:bg-ivory/40">
                    <td className="px-4 py-3 font-mono text-xs text-ink">
                      {b.filename}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          b.category === "daily"
                            ? "forest"
                            : b.category === "pre-restore"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {b.category === "daily"
                          ? "Quotidienne"
                          : b.category === "pre-restore"
                            ? "Pré-restauration"
                            : "Manuelle"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate tabular-nums whitespace-nowrap">
                      {formatMadagascarDateTime(b.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium">
                      {b.registrationsCount}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-forest">
                      {b.totalPeople}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={b.valid ? "success" : "danger"}>
                        {b.valid ? "Valide" : "Corrompue"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <a
                        href={`/api/admin/backup/download?id=${encodeURIComponent(b.id)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border text-xs font-medium text-ink hover:bg-ivory"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Télécharger</span>
                      </a>
                      {role === "super_admin" && b.valid && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setRestoreTarget(b)}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restaurer</span>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Restore Confirmation Dialog */}
      {restoreTarget && (
        <div
          className="fixed inset-0 z-50 bg-ink/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <Panel className="w-full max-w-md p-5 space-y-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-ink">
                  Confirmer la restauration
                </h2>
                <p className="text-xs text-slate mt-1 leading-relaxed">
                  Les inscriptions actuelles seront remplacées par le contenu de{" "}
                  <strong className="text-ink">{restoreTarget.filename}</strong>{" "}
                  ({restoreTarget.registrationsCount} fiches,{" "}
                  {restoreTarget.totalPeople} personnes). Une sauvegarde
                  automatique de l&apos;état actuel sera créée avant
                  l&apos;opération.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setRestoreTarget(null)}
                disabled={restoring}
              >
                Annuler
              </Button>
              <Button
                variant="danger"
                onClick={handleRestore}
                disabled={restoring}
              >
                {restoring ? "Restauration..." : "Confirmer la restauration"}
              </Button>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
