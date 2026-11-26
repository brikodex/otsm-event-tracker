export type RegistrationType = "individual" | "group";

export type ProfileId =
  | "tourism_professional"
  | "economic_operator"
  | "institution"
  | "partner"
  | "student"
  | "visitor"
  | "other";

export type AdminRole = "super_admin" | "admin";

export interface EventConfig {
  id: string;
  name: string;
  organization: string;
  location: string;
  startDate: string;
  endDate: string;
  timezone: string;
  status: "active" | "upcoming" | "closed";
}

export interface RepresentativeInfo {
  fullName: string;
  country: string;
  profile: ProfileId;
  organization: string;
  phone: string;
  email: string;
}

export interface CompanionRecord {
  fullName: string;
  profile: ProfileId | "";
}

export interface RegistrationRecord {
  id: string;
  idempotencyKey?: string;
  type: RegistrationType;
  registeredAt: string;
  visitDate: string;
  representative: RepresentativeInfo;
  companions: CompanionRecord[];
  companionsCount: number;
  totalPeople: number;
  marketingConsent?: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface RegistrationsFile {
  version: number;
  registrations: RegistrationRecord[];
}

export interface AdminUser {
  id: string;
  username: string;
  fullName: string;
  role: AdminRole;
  passwordHash: string;
  active: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface AdminsFile {
  version: number;
  admins: AdminUser[];
}

export interface SettingsFile {
  version: number;
  wifiSsid: string;
  wifiSecurity: "WPA" | "nopass";
  wifiPassword: string;
  serverPort: number;
  configuredIp: string;
  publicUrl?: string;
  sessionHours: number;
  sessionSecret: string;
  retentionDays: number;
  lastAutoBackupAt: string | null;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorUsername: string;
  action:
    | "ADMIN_LOGIN"
    | "ADMIN_LOGOUT"
    | "ADMIN_CREATED"
    | "ADMIN_UPDATED"
    | "REGISTRATION_CREATED_ADMIN"
    | "REGISTRATION_UPDATED"
    | "REGISTRATION_DELETED"
    | "BACKUP_CREATED"
    | "BACKUP_RESTORED"
    | "REGISTRATIONS_MERGED"
    | "SETTINGS_UPDATED"
    | "EVENT_UPDATED"
    | "EXPORT_DOWNLOADED";
  targetId?: string;
  details: string;
}

export interface AuditLogFile {
  version: number;
  entries: AuditLogEntry[];
}

export interface PublicRegistrationSummary {
  id: string;
  type: RegistrationType;
  representativeName: string;
  country: string;
  profile: ProfileId;
  companionsCount: number;
  totalPeople: number;
  registeredAt: string;
  visitDate: string;
}

export interface DashboardMetrics {
  totalPeople: number;
  totalRegistrations: number;
  individualCount: number;
  groupCount: number;
  companionsCount: number;
  professionalVisitorsCount: number;
  professionalRegistrationsCount: number;
}

export interface DailyStat {
  date: string;
  label: string;
  registrations: number;
  individuals: number;
  groups: number;
  companions: number;
  totalPeople: number;
}

export interface BreakdownItem {
  key: string;
  label: string;
  registrations: number;
  people: number;
  percentage: number;
}

export interface DashboardPayload {
  event: EventConfig;
  metrics: DashboardMetrics;
  dailyStats: DailyStat[];
  byProfile: BreakdownItem[];
  byCountry: BreakdownItem[];
  byType: {
    individual: { registrations: number; people: number };
    group: { registrations: number; people: number };
  };
  recentRegistrations: Array<{
    id: string;
    fullName: string;
    type: RegistrationType;
    totalPeople: number;
    country: string;
    profile: ProfileId;
    registeredAt: string;
    visitDate: string;
  }>;
  generatedAt: string;
}
