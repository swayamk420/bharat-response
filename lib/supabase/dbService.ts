export {
  DEDUPE_CANDIDATE_COLUMNS,
  mapIncidentRowToIncident,
  mapIncidentRowToReport,
  mapNotificationRow,
  normalizeDbError,
  testSupabaseConnection,
  type DbResult,
  type IncidentRow,
  type NotificationRow,
  type VerificationLogRow
} from "./dbCore";

export {
  createIncidentWithLog,
  listIncidentsAndReports,
  listRecentDedupeCandidates,
  saveLocationVerificationDb,
  updateIncidentRecord,
  type CreateIncidentInput
} from "./incidentsRepo";

export {
  createNotificationDb,
  deleteNotificationDb,
  listNotificationsDb,
  markAllNotificationsReadDb,
  markNotificationReadDb
} from "./notificationsRepo";

export {
  decideDuplicateCandidateDb,
  decideResourceRecommendationDb,
  listAuditAndAiLogsDb,
  migrateLocalStorageData,
  saveDuplicateCandidatesDb,
  savePipelineLogsDb,
  saveResourceRecommendationsDb,
  type MigrationNotificationInput,
  type MigrationReportInput,
  type MigrationSummary
} from "./operationsRepo";
