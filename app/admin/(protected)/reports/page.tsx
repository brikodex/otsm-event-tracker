"use client";

import { Download, FileJson, FileSpreadsheet, FileText } from "lucide-react";
import * as React from "react";
import { Label, Panel } from "@/components/ui/primitives";
import { FAIR_DATES } from "@/lib/time";

export default function AdminReportsPage() {
  const [dateFilter, setDateFilter] = React.useState("");

  function buildExportUrl(format: string): string {
    const qs = new URLSearchParams({ format });
    if (dateFilter) qs.set("date", dateFilter);
    return `/api/admin/export?${qs.toString()}`;
  }

  const exportsList = [
    {
      title: "Rapport complet Excel (.xlsx)",
      description:
        "Classeur multi-feuilles : Synthèse globale, liste des Inscriptions et détail des Accompagnateurs.",
      format: "xlsx",
      icon: FileSpreadsheet,
      buttonLabel: "Télécharger .xlsx",
    },
    {
      title: "Inscriptions — CSV (.csv)",
      description:
        "Tableau des fiches principales encodé en UTF-8 avec BOM, directement lisible par Microsoft Excel.",
      format: "csv",
      icon: FileText,
      buttonLabel: "Télécharger inscriptions .csv",
    },
    {
      title: "Accompagnateurs — CSV (.csv)",
      description:
        "Liste détaillée des personnes déclarées dans les groupes avec référence à la fiche parente.",
      format: "companions-csv",
      icon: FileText,
      buttonLabel: "Télécharger accompagnateurs .csv",
    },
    {
      title: "Données structurées JSON (.json)",
      description:
        "Export brut et normalisé pour archivage ou réutilisation, excluant tout secret de session ou mot de passe.",
      format: "json",
      icon: FileJson,
      buttonLabel: "Télécharger .json",
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-ink">
          Rapports et exportations
        </h1>
        <p className="text-sm text-slate mt-0.5">
          Générez et téléchargez les données collectées directement depuis le
          serveur local.
        </p>
      </div>

      <Panel className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Label htmlFor="export-date" className="mb-0.5">
            Périmètre temporel de l&apos;export
          </Label>
          <p className="text-xs text-slate">
            Exportez l&apos;ensemble de la foire ou une journée spécifique.
          </p>
        </div>
        <select
          id="export-date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="h-10 px-3.5 rounded-lg bg-surface border border-border text-sm text-ink"
        >
          <option value="">Toute la foire (27–29 novembre 2026)</option>
          {FAIR_DATES.map((d) => (
            <option key={d.date} value={d.date}>
              {d.label}
            </option>
          ))}
        </select>
      </Panel>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {exportsList.map((item) => {
          const Icon = item.icon;
          return (
            <Panel
              key={item.format}
              className="p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-lg bg-forest-tint text-forest flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-base font-semibold text-ink">
                  {item.title}
                </h2>
                <p className="text-xs text-slate leading-relaxed">
                  {item.description}
                </p>
              </div>

              <a
                href={buildExportUrl(item.format)}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-forest text-white text-sm font-medium hover:bg-forest-dark transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>{item.buttonLabel}</span>
              </a>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
