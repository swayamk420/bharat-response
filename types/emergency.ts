export type Priority = 'critical' | 'high' | 'medium' | 'low';
export type ReportStatus = 'awaiting_verification' | 'verified' | 'rejected' | 'needs_more_info';
export type Language =
  | 'English'
  | 'Hindi'
  | 'Romanized Hindi'
  | 'Bengali'
  | 'Romanized Bengali'
  | 'Mixed Hindi-English'
  | 'Mixed Bengali-English'
  | 'Mixed Hindi-Bengali-English'
  | 'Mixed'
  | 'Unknown';

export type UrgencyLevel = 'immediate' | 'high' | 'moderate' | 'low' | 'unknown';
export type ProcessingStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'unavailable';

export interface ExtractionEvidence {
  fieldName: string;
  extractedValue: string | number | string[] | null;
  supportingText: string | null;
  explanation: string;
}

export interface AuditLog {
  timestamp: string;
  operatorId: string;
  action:
    | 'created'
    | 'confirmed'
    | 'edited'
    | 'rejected'
    | 'requested_info'
    | 'duplicate_decided'
    | 'resource_decided'
    | 'priority_changed'
    | 'simulated'
    | 'ai_analyzed'
    | 'auth_login';
  previousValues?: Record<string, unknown>;
  updatedValues?: Record<string, unknown>;
  reason?: string;
}

export type LocationVerificationStatus = 'unverified' | 'suggested' | 'verified' | 'rejected';
export type DuplicateDecision = 'pending' | 'under_review' | 'confirmed_duplicate' | 'rejected_duplicate' | 'kept_separate';
export type ResourceApprovalStatus = 'pending' | 'approved' | 'rejected';
export type PipelineStage = 'extractor' | 'prioritizer' | 'deduper' | 'planner' | 'auditor';

export interface DuplicateCandidate {
  id: string;
  incidentId: string;
  candidateIncidentId: string;
  candidateMessage?: string;
  candidateLocation?: string | null;
  candidateIncidentType?: string | null;
  matchConfidence: number;
  matchingEvidence: string[];
  explanation: string;
  decision: DuplicateDecision;
  operatorId?: string | null;
  decidedAt?: string | null;
  createdAt?: string;
}

export interface ResourceRecommendation {
  id: string;
  incidentId: string;
  resourceName: string;
  reason: string;
  requiredQuantity: number | null;
  availabilityStatus: string;
  confidence: number;
  approvalStatus: ResourceApprovalStatus;
  missingInfo: string[];
  operatorNote?: string | null;
  operatorId?: string | null;
  decidedAt?: string | null;
  createdAt?: string;
}

export interface LocationVerification {
  id?: string;
  incidentId: string;
  extractedLocation: string | null;
  suggestedLatitude: number | null;
  suggestedLongitude: number | null;
  verifiedLatitude: number | null;
  verifiedLongitude: number | null;
  status: LocationVerificationStatus;
  locationEvidence: string[];
  geocodingProvider?: string | null;
  operatorDecision?: string | null;
  operatorId?: string | null;
  verifiedAt?: string | null;
}

export interface PipelineStageLog {
  stage: PipelineStage;
  promptVersion: string;
  status: 'completed' | 'failed' | 'skipped';
  errorMessage?: string | null;
  summary?: Record<string, unknown>;
}

export interface PipelineAuditSummary {
  passed: boolean;
  flaggedForHumanReview: boolean;
  issues: string[];
  stages: PipelineStageLog[];
  auditedAt: string;
}

export interface Report {
  id: string;
  externalId?: string;
  originalMessage: string;
  detectedLanguage: Language;
  languageConfidence?: number;
  incidentType: string | null;
  location: string | null;
  affectedPeople: number | null;
  injuredPeople: number | null;
  trappedPeople: number | null;
  requiredResources: string[];
  urgency?: UrgencyLevel;
  priority: Priority;
  priorityExplanation?: string;
  status: ReportStatus;
  incidentStatus?: 'active' | 'in_progress' | 'resolved';
  confidenceScore: number;
  needsHumanVerification?: boolean;
  verificationReasons?: string[];
  evidence?: ExtractionEvidence[];
  processingStatus?: ProcessingStatus;
  processingTimestamp?: string;
  processingError?: string | null;
  updatedAt?: string;
  latitude?: number | null;
  longitude?: number | null;
  locationVerificationStatus?: LocationVerificationStatus;
  locationVerifiedAt?: string | null;
  mergedIntoId?: string | null;
  duplicateCandidates?: DuplicateCandidate[];
  resourceRecommendations?: ResourceRecommendation[];
  pipelineAudit?: PipelineAuditSummary | null;
  isSimulated: boolean;
  createdAt: string;
  auditTrail: AuditLog[];
}

export interface Incident {
  id: string;
  externalId?: string;
  reportId: string;
  incidentType: string;
  priority: Priority;
  verifiedLocation: string;
  latitude?: number | null;
  longitude?: number | null;
  locationVerificationStatus?: LocationVerificationStatus;
  locationVerifiedAt?: string | null;
  status: 'active' | 'in_progress' | 'resolved';
  affectedCount: number;
  reportedAt: string;
  updatedAt: string;
  summary: string;
}

export type NotificationLevel = 'critical' | 'warning' | 'info';
export type NotificationKind =
  | 'new_report'
  | 'critical_report'
  | 'awaiting_verification'
  | 'ai_processing_failed'
  | 'ai_processing_completed'
  | 'duplicate_detected'
  | 'resource_recommendation'
  | 'location_verified'
  | 'pipeline_audit_flagged'
  | 'report_confirmed'
  | 'report_rejected'
  | 'report_edited'
  | 'incident_status'
  | 'incident_resolved'
  | 'simulation';

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  level: NotificationLevel;
  kind: NotificationKind;
  relatedId?: string;
  relatedType?: 'report' | 'incident';
  isDemo?: boolean;
}
