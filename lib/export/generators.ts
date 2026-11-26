import ExcelJS from "exceljs";
import { computeDailyStats, computeMetrics } from "@/lib/analytics/stats";
import { getCountryName, getProfileLabel } from "@/lib/options";
import {
  formatMadagascarDate,
  formatMadagascarTime,
  nowMadagascarIso,
} from "@/lib/time";
import type { EventConfig, RegistrationRecord } from "@/lib/types";

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value == null ? "" : String(value);
  if (/[;"\n\r,]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateRegistrationsCsv(
  registrations: RegistrationRecord[],
): Buffer {
  const headers = [
    "Identifiant",
    "Date",
    "Heure",
    "Type",
    "Nom du représentant",
    "Pays",
    "Profil",
    "Organisation",
    "Téléphone",
    "E-mail",
    "Nombre d'accompagnateurs",
    "Total de personnes",
  ];

  const lines = [headers.map(escapeCsvCell).join(";")];

  for (const reg of registrations) {
    lines.push(
      [
        reg.id,
        formatMadagascarDate(reg.visitDate),
        formatMadagascarTime(reg.registeredAt),
        reg.type === "individual" ? "Individuel" : "Groupe",
        reg.representative.fullName,
        getCountryName(reg.representative.country),
        getProfileLabel(reg.representative.profile),
        reg.representative.organization,
        reg.representative.phone,
        reg.representative.email,
        reg.companionsCount,
        reg.totalPeople,
      ]
        .map(escapeCsvCell)
        .join(";"),
    );
  }

  // UTF-8 BOM ensures French accents render cleanly when opened directly in Excel
  return Buffer.from(`\uFEFF${lines.join("\r\n")}`, "utf8");
}

export function generateCompanionsCsv(
  registrations: RegistrationRecord[],
): Buffer {
  const headers = [
    "Identifiant de l'inscription",
    "Date",
    "Nom du représentant",
    "Nom de l'accompagnateur",
    "Profil",
  ];

  const lines = [headers.map(escapeCsvCell).join(";")];

  for (const reg of registrations) {
    for (const comp of reg.companions) {
      lines.push(
        [
          reg.id,
          formatMadagascarDate(reg.visitDate),
          reg.representative.fullName,
          comp.fullName || "Non renseigné",
          comp.profile ? getProfileLabel(comp.profile) : "Non renseigné",
        ]
          .map(escapeCsvCell)
          .join(";"),
      );
    }
  }

  return Buffer.from(`\uFEFF${lines.join("\r\n")}`, "utf8");
}

export async function generateExcelWorkbook(
  event: EventConfig,
  registrations: RegistrationRecord[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = event.organization;
  workbook.created = new Date();

  const metrics = computeMetrics(registrations);
  const dailyStats = computeDailyStats(registrations);

  // Feuille 1 — Synthèse
  const summarySheet = workbook.addWorksheet("Synthèse");
  summarySheet.columns = [
    { header: "Indicateur", key: "label", width: 38 },
    { header: "Valeur", key: "value", width: 36 },
  ];

  summarySheet.addRows([
    { label: "Événement", value: event.name },
    { label: "Organisation", value: event.organization },
    { label: "Lieu", value: event.location },
    {
      label: "Dates de l'événement",
      value: `${event.startDate} au ${event.endDate}`,
    },
    { label: "Export généré le", value: nowMadagascarIso() },
    { label: "", value: "" },
    { label: "Nombre d'inscriptions", value: metrics.totalRegistrations },
    { label: "Visiteurs individuels", value: metrics.individualCount },
    { label: "Groupes", value: metrics.groupCount },
    { label: "Accompagnateurs déclarés", value: metrics.companionsCount },
    { label: "Total des personnes enregistrées", value: metrics.totalPeople },
    {
      label: "Visiteurs professionnels identifiés",
      value: metrics.professionalVisitorsCount,
    },
    { label: "", value: "" },
    { label: "Répartition par journée", value: "" },
  ]);

  for (const day of dailyStats) {
    summarySheet.addRow({
      label: `${day.date} (${day.label})`,
      value: `${day.totalPeople} personnes (${day.registrations} inscriptions : ${day.individuals} ind., ${day.groups} grp.)`,
    });
  }

  // Style header row on summary
  const summaryHeader = summarySheet.getRow(1);
  summaryHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  summaryHeader.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF123B35" },
  };

  // Feuille 2 — Inscriptions
  const regsSheet = workbook.addWorksheet("Inscriptions");
  regsSheet.columns = [
    { header: "Identifiant", key: "id", width: 18 },
    { header: "Date", key: "date", width: 14 },
    { header: "Heure", key: "time", width: 10 },
    { header: "Type", key: "type", width: 14 },
    { header: "Nom du représentant", key: "fullName", width: 28 },
    { header: "Pays", key: "country", width: 20 },
    { header: "Profil", key: "profile", width: 28 },
    { header: "Organisation", key: "organization", width: 26 },
    { header: "Téléphone", key: "phone", width: 18 },
    { header: "E-mail", key: "email", width: 26 },
    { header: "Nombre d'accompagnateurs", key: "companionsCount", width: 24 },
    { header: "Total de personnes", key: "totalPeople", width: 20 },
  ];

  for (const reg of registrations) {
    regsSheet.addRow({
      id: reg.id,
      date: reg.visitDate,
      time: formatMadagascarTime(reg.registeredAt),
      type: reg.type === "individual" ? "Individuel" : "Groupe",
      fullName: reg.representative.fullName,
      country: getCountryName(reg.representative.country),
      profile: getProfileLabel(reg.representative.profile),
      organization: reg.representative.organization,
      phone: reg.representative.phone,
      email: reg.representative.email,
      companionsCount: reg.companionsCount,
      totalPeople: reg.totalPeople,
    });
  }

  const regsHeader = regsSheet.getRow(1);
  regsHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  regsHeader.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF123B35" },
  };

  // Feuille 3 — Accompagnateurs
  const compSheet = workbook.addWorksheet("Accompagnateurs");
  compSheet.columns = [
    { header: "Identifiant de l'inscription", key: "registrationId", width: 24 },
    { header: "Nom du représentant", key: "representativeName", width: 28 },
    { header: "Nom de l'accompagnateur", key: "companionName", width: 28 },
    { header: "Profil", key: "profile", width: 28 },
  ];

  for (const reg of registrations) {
    for (const comp of reg.companions) {
      compSheet.addRow({
        registrationId: reg.id,
        representativeName: reg.representative.fullName,
        companionName: comp.fullName || "Non renseigné",
        profile: comp.profile
          ? getProfileLabel(comp.profile)
          : "Non renseigné",
      });
    }
  }

  const compHeader = compSheet.getRow(1);
  compHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  compHeader.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF123B35" },
  };

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function generateSafeJsonExport(
  event: EventConfig,
  registrations: RegistrationRecord[],
): Buffer {
  const sanitized = registrations.map(({ idempotencyKey: _key, ...rest }) => {
    void _key;
    return rest;
  });

  const payload = {
    exportedAt: nowMadagascarIso(),
    event,
    metrics: computeMetrics(registrations),
    registrations: sanitized,
  };

  return Buffer.from(`${JSON.stringify(payload, null, 2)}\n`, "utf8");
}
