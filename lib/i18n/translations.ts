export type UiLanguage = "en" | "hi" | "bn";

export const UI_LANGUAGE_STORAGE_KEY = "bharat_response_ui_lang";

export interface UiTranslations {
  languageLabel: string;
  citizenPortalSubtitle: string;
  prototypeDisclaimer: string;
  reportTitle: string;
  reportSubtitle: string;
  messageLabel: string;
  messagePlaceholder: string;
  incidentTypeLabel: string;
  incidentTypePlaceholder: string;
  locationLabel: string;
  locationPlaceholder: string;
  pinLocationLabel: string;
  pinLocationHelper: string;
  useDeviceLocation: string;
  locating: string;
  clearPin: string;
  latitudePlaceholder: string;
  longitudePlaceholder: string;
  pinUpdated: string;
  retryBtn: string;
  affectedLabel: string;
  injuredLabel: string;
  trappedLabel: string;
  unknownIfBlank: string;
  resourcesLabel: string;
  resourcesPlaceholder: string;
  addBtn: string;
  unverifiedLocationsNotice: string;
  submittedCoordsNotice: string;
  submitReport: string;
  submitting: string;
  submittedTitle: string;
  submittedSubtitle: string;
  referenceIdLabel: string;
  detectedLanguageLabel: string;
  initialPriorityLabel: string;
  submitAnother: string;
  validationMessageRequired: string;
  validationLocationRequired: string;
  validationCountsInvalid: string;
  clearBtn: string;
  submissionFailed: string;
  navDashboard: string;
  navReports: string;
  navIncidents: string;
  navOperations: string;
  navMap: string;
  navTrust: string;
  loginTitle: string;
  loginSubtitle: string;
  signInBtn: string;
  voiceStart: string;
  voiceStop: string;
  voiceListening: string;
  voiceUnsupported: string;
  voiceDenied: string;
  voiceNoSpeech: string;
  voiceError: string;
  voiceDisclaimer: string;

  // Common & status labels
  commonBrandName: string;
  commonOperatorControlRoom: string;
  commonCancel: string;
  commonClose: string;
  commonConfirm: string;
  commonReject: string;
  commonEdit: string;
  commonSaveChanges: string;
  commonDetails: string;
  commonView: string;
  commonUnknown: string;
  commonUnclassified: string;
  commonNotProvided: string;
  commonLocationUnknown: string;
  commonReason: string;
  commonLocation: string;
  commonAffected: string;
  commonInjured: string;
  commonTrapped: string;
  commonLanguage: string;
  commonPriority: string;
  commonStatus: string;
  commonYes: string;
  commonNo: string;
  commonAiConf: string;
  commonOriginalMessage: string;
  commonOperator: string;
  priorityCritical: string;
  priorityHigh: string;
  priorityMedium: string;
  priorityLow: string;
  statusAwaitingVerification: string;
  statusNeedsMoreInfo: string;
  statusVerified: string;
  statusRejected: string;
  incidentStatusActive: string;
  incidentStatusInProgress: string;
  incidentStatusResolved: string;
  locationVerified: string;
  locationUnverified: string;
  locationRejected: string;

  // AppShell & Notifications
  shellVerifyingSession: string;
  shellAccessDeniedCode: string;
  shellAccessDeniedTitle: string;
  shellAccessDeniedDesc: string;
  shellSignOutReturn: string;
  shellOpenNavMenu: string;
  shellCloseNavMenu: string;
  shellNotifications: string;
  shellClearDemo: string;
  shellMarkAllRead: string;
  shellClearAll: string;
  shellNoNotifications: string;
  shellSwitchToDark: string;
  shellSwitchToLight: string;
  shellSignOut: string;
  shellAuthenticatedOperator: string;
  shellDbNotice: string;
  shellLocalFallbackActive: string;
  shellMigrationComplete: string;
  shellMigrationDetected: string;
  shellMigrating: string;
  shellImportSupabase: string;
  shellDismiss: string;
  shellDemoBadge: string;

  // Dashboard
  dashEyebrow: string;
  dashTitle: string;
  dashSimulateNight: string;
  dashNewReport: string;
  dashDbErrorLabel: string;
  dashDbErrorDesc: string;
  dashTotalReports: string;
  dashAwaitingSub: string;
  dashPriorityBreakdown: string;
  dashActiveIncidents: string;
  dashResolvedSub: string;
  dashResourceUtil: string;
  dashApprovedResourcesSub: string;
  dashActiveFeedTitle: string;
  dashLiveBadge: string;
  dashNoActiveIncidents: string;
  dashViewAllIncidents: string;
  dashInteractiveMapTitle: string;
  dashShowingVerifiedLocations: string;
  dashOpenMapVerify: string;
  dashQueueTitle: string;
  dashNoPendingReports: string;
  dashGoToQueue: string;
  dashSystemHealth: string;
  dashGeminiEngine: string;
  dashDatabaseSupabase: string;
  dashAuditLogger: string;
  dashStatusOnline: string;
  dashStatusActive: string;
  dashNeedsHumanVerification: string;
  dashNeedsMoreInfo: string;
  dashAwaitingEvaluation: string;

  // Reports Page
  reportsTitle: string;
  reportsSubtitle: string;
  reportsSearchPlaceholder: string;
  reportsAllPriorities: string;
  reportsAllStatuses: string;
  reportsAllLanguages: string;
  reportsEmpty: string;
  reportsPriorityReason: string;
  reportsAwaitingPriorityReview: string;
  reportsViewDetailsEdit: string;
  reportsNeedsHumanVerification: string;
  reportsNeedsMoreInfo: string;

  // Incidents Page
  incidentsTitle: string;
  incidentsSubtitle: string;
  incidentsEmpty: string;
  incidentsReportedLabel: string;

  // Operations Page & Panels
  opsEyebrow: string;
  opsTitle: string;
  opsSubtitle: string;
  opsAiFlagged: string;
  opsPendingDupes: string;
  opsPendingResources: string;
  opsTabDuplicates: string;
  opsTabResources: string;
  opsTabPipeline: string;
  opsTabAudit: string;
  opsTabSimulate: string;
  dupBanner: string;
  dupSearchPlaceholder: string;
  dupAllDecisions: string;
  dupPending: string;
  dupUnderReview: string;
  dupConfirmedDuplicate: string;
  dupKeptSeparate: string;
  dupRejectedDuplicate: string;
  dupEmpty: string;
  dupMatch: string;
  dupWhyFlagged: string;
  dupEvidence: string;
  dupConfirmBtn: string;
  dupSeparateBtn: string;
  dupReviewBtn: string;
  resBannerPrefix: string;
  resBannerText: string;
  resAllRecs: string;
  resPendingReview: string;
  resApproved: string;
  resRejected: string;
  resEmpty: string;
  resQty: string;
  resConfidence: string;
  resIncidentLabel: string;
  resInventoryStatus: string;
  resMissingInfo: string;
  resOperatorNote: string;
  resNamePlaceholder: string;
  resQtyPlaceholder: string;
  resNotePlaceholder: string;
  resSaveEdit: string;
  resApproveBtn: string;
  pipeLogsTitle: string;
  pipeEntries: string;
  pipeLoading: string;
  pipeEmpty: string;
  pipeIncidentPrefix: string;
  auditSearchPlaceholder: string;
  auditAllEvents: string;
  auditLoading: string;
  auditEmpty: string;
  auditBy: string;
  simBannerPrefix: string;
  simBannerText: string;
  simStep: string;
  simPlay: string;
  simPause: string;
  simResume: string;
  simRestart: string;
  simSpeed: string;
  simTimelineTitle: string;
  simTimelineEmpty: string;

  // Map & DisasterMap
  mapTitle: string;
  mapSubtitle: string;
  mapVerifiedMarkers: string;
  mapPendingReview: string;
  mapQueueTitle: string;
  mapQueueSubtitle: string;
  mapQueueEmpty: string;
  mapCoordinatesLabel: string;
  mapCloseEditor: string;
  mapEditLocation: string;
  mapSearching: string;
  mapSuggestCoords: string;
  mapConfirmSave: string;
  mapConfirmCoordsPrompt: string;
  mapVerifiedLocationsTitle: string;
  mapVerifiedBadge: string;
  mapRemoveLocation: string;
  mapLoading: string;
  mapError: string;
  mapRetry: string;
  mapNoVerifiedPoints: string;
  mapTileError: string;

  // Trust Panel
  trustTitle: string;
  trustSubtitle: string;
  trustScopePrefix: string;
  trustScopeBody: string;
  trustSampleSize: string;
  trustFieldAccuracy: string;
  trustHallucinationRate: string;
  trustNullPreservation: string;
  trustMethodologyTitle: string;
  trustMethodologyBody: string;
  trustTableTitle: string;
  trustColCase: string;
  trustColLanguage: string;
  trustColAiPriority: string;
  trustColHumanTruth: string;
  trustColKnownFields: string;
  trustColNullsPreserved: string;
  trustColHallucinations: string;
  trustColAuditorFlagged: string;

  // Login & Password Recovery
  loginEmailLabel: string;
  loginEmailPlaceholder: string;
  loginPasswordLabel: string;
  loginShowPassword: string;
  loginHidePassword: string;
  loginSigningIn: string;
  loginForgotPassword: string;
  loginAdminProvisioned: string;
  loginSessionExpired: string;
  loginAccessDenied: string;
  loginFailed: string;
  loginServerUnreachable: string;
  loginToggleTheme: string;
  resetEyebrow: string;
  resetTitle: string;
  resetSubtitle: string;
  resetSendLink: string;
  resetSending: string;
  resetBackToLogin: string;
  resetSuccessDefault: string;
  resetFailed: string;
  resetServerUnreachable: string;

  // Modals
  modalConfirmTitle: string;
  modalConfirmBody: string;
  modalConfirmBtn: string;
  modalRejectTitle: string;
  modalRejectBody: string;
  modalRejectReasonLabel: string;
  modalRejectPlaceholder: string;
  modalRejectBtn: string;
  modalEditTitle: string;
  modalEditIncidentType: string;
  modalEditResources: string;
  modalEditAiTitle: string;
  modalEditRetryAi: string;
  modalEditRetryingAi: string;
  modalEditPriorityRule: string;
  modalEditExtractionEvidence: string;
  modalEditDupCandidates: string;
  modalEditRecsTitle: string;
  modalEditSuggestionsOnly: string;
  modalEditPipelineAudit: string;
  modalEditAuditPassed: string;
  modalEditFlaggedReview: string;
  modalEditAuditTrail: string;
  modalEditReqInfoTitle: string;
  modalEditReqInfoPlaceholder: string;
  modalEditReqInfoBtn: string;
  modalEditSavedMsg: string;
  modalEditSaveFailedMsg: string;
  modalEditMarkedInfoMsg: string;
  modalNewTitle: string;
  modalNewTabAi: string;
  modalNewTabBulk: string;
  modalNewTabManual: string;
  modalNewBulkLabel: string;
  modalNewBulkProcessing: string;
  modalNewAiHint: string;
  modalNewAiLocationPlaceholder: string;
  modalNewManualLang: string;
  modalNewSubmitAi: string;
  modalNewSubmitBulk: string;
  modalNewProcessingAi: string;
  modalNewOriginalMessageLabel: string;
  modalNewOriginalMessagePlaceholder: string;
  modalNewLocationLabel: string;
  modalNewUseMyLocation: string;
  modalNewPinOnMap: string;
  modalNewHideMapPin: string;

  // Operations closure
  pipeAgent1Name: string;
  pipeAgent1Role: string;
  pipeAgent2Name: string;
  pipeAgent2Role: string;
  pipeAgent3Name: string;
  pipeAgent3Role: string;
  pipeAgent4Name: string;
  pipeAgent4Role: string;
  pipeAgent5Name: string;
  pipeAgent5Role: string;
  auditEventCreated: string;
  auditEventConfirmed: string;
  auditEventEdited: string;
  auditEventRejected: string;
  auditEventRequestedInfo: string;
  auditEventDuplicateDecided: string;
  auditEventResourceDecided: string;
  auditEventPriorityChanged: string;
  auditEventAiAnalyzed: string;
  simMapHeading: string;
  simMapPlotted: string;
  simKindReport: string;
  simKindPriority: string;
  simKindDuplicate: string;
  simKindResource: string;
  simKindVerified: string;

  // Remaining labels
  roleOperator: string;
  roleAdmin: string;
  langEnglish: string;
  langHindi: string;
  langRomanizedHindi: string;
  langBengali: string;
  langRomanizedBengali: string;
  langMixed: string;
  voiceSelectLanguageLabel: string;
  mapZoomIn: string;
  mapZoomOut: string;
}

export const TRANSLATIONS: Record<UiLanguage, UiTranslations> = {
  en: {
    languageLabel: "Language",
    citizenPortalSubtitle: "Public Citizen Reporting Portal",
    prototypeDisclaimer:
      "Bharat Response is an experimental disaster-response decision-support prototype. It is not an official emergency service. AI recommendations must be reviewed by authorized human operators.",
    reportTitle: "Report an Emergency",
    reportSubtitle:
      "Report emergencies in English, Hindi, Romanized Hindi, Bengali, or Romanized Bengali. Device location is optional.",
    messageLabel: "Disaster Description / Message *",
    messagePlaceholder:
      "Describe what happened, exact location/landmark, and how many people need help...",
    incidentTypeLabel: "Incident Type (Optional)",
    incidentTypePlaceholder: "e.g., Flood, Fire, Collapse",
    locationLabel: "Location / Landmark *",
    locationPlaceholder:
      "Enter area, street, landmark, village, city, or nearby identifiable place",
    pinLocationLabel: "Pin Location on Map (Optional)",
    pinLocationHelper:
      "Click anywhere on the map to place a pin, then drag it to adjust. Never required.",
    useDeviceLocation: "Use Device Location",
    locating: "Getting location...",
    clearPin: "Clear Pin",
    latitudePlaceholder: "Latitude (optional)",
    longitudePlaceholder: "Longitude (optional)",
    pinUpdated: "Pin updated. Drag pin to fine-tune position.",
    retryBtn: "Retry",
    affectedLabel: "Affected People (Optional)",
    injuredLabel: "Injured People (Optional)",
    trappedLabel: "Trapped People (Optional)",
    unknownIfBlank: "Unknown if blank",
    resourcesLabel: "Resources Needed (Optional)",
    resourcesPlaceholder: "e.g., Ambulance, Rescue Boat",
    addBtn: "Add",
    unverifiedLocationsNotice:
      "All submitted locations start as Unverified and require operator review before appearing on the map.",
    submittedCoordsNotice:
      " Submitted coordinates are marked Unverified until an operator confirms them.",
    submitReport: "Submit Report",
    submitting: "Submitting...",
    submittedTitle: "Report Submitted",
    submittedSubtitle: "Your report has been recorded and queued for operator verification.",
    referenceIdLabel: "Incident Reference ID",
    detectedLanguageLabel: "Detected Language",
    initialPriorityLabel: "Initial Priority",
    submitAnother: "Submit Another Report",
    validationMessageRequired: "Please enter a disaster description or message.",
    validationLocationRequired: "Location or landmark is required to submit a report.",
    validationCountsInvalid:
      "People counts must be non-negative whole numbers or left blank if unknown.",
    clearBtn: "Clear",
    submissionFailed: "Failed to submit report. Please retry.",
    navDashboard: "Dashboard",
    navReports: "Reports",
    navIncidents: "Incidents",
    navOperations: "Operations",
    navMap: "Map",
    navTrust: "Trust Panel",
    loginTitle: "Operator Sign In",
    loginSubtitle:
      "Authorized emergency control-room operators only. Public registration is disabled.",
    signInBtn: "Sign In to Control Room",
    voiceStart: "Voice Dictation",
    voiceStop: "Stop Listening",
    voiceListening: "Listening... speak clearly, then review and edit before submitting.",
    voiceUnsupported:
      "Voice dictation is not supported in this browser. Please type your report.",
    voiceDenied:
      "Microphone permission was denied. Please allow microphone access or type your report.",
    voiceNoSpeech: "No speech was detected. Please try again or type your report.",
    voiceError: "Voice recognition failed. Please review your text or type manually.",
    voiceDisclaimer:
      "Uses browser-native speech recognition only; audio is not uploaded to external servers. Always review before submitting.",

    commonBrandName: "Bharat Response",
    commonOperatorControlRoom: "Operator Control Room",
    commonCancel: "Cancel",
    commonClose: "Close",
    commonConfirm: "Confirm",
    commonReject: "Reject",
    commonEdit: "Edit",
    commonSaveChanges: "Save Changes",
    commonDetails: "Details",
    commonView: "View",
    commonUnknown: "Unknown",
    commonUnclassified: "Unclassified",
    commonNotProvided: "Not provided",
    commonLocationUnknown: "Location unknown",
    commonReason: "Reason",
    commonLocation: "Location",
    commonAffected: "Affected",
    commonInjured: "Injured",
    commonTrapped: "Trapped",
    commonLanguage: "Language",
    commonPriority: "Priority",
    commonStatus: "Status",
    commonYes: "Yes",
    commonNo: "No",
    commonAiConf: "AI Conf",
    commonOriginalMessage: "Original Message",
    commonOperator: "Operator",
    priorityCritical: "Critical",
    priorityHigh: "High",
    priorityMedium: "Medium",
    priorityLow: "Low",
    statusAwaitingVerification: "Awaiting Verification",
    statusNeedsMoreInfo: "Needs More Info",
    statusVerified: "Verified",
    statusRejected: "Rejected",
    incidentStatusActive: "Active",
    incidentStatusInProgress: "In Progress",
    incidentStatusResolved: "Resolved",
    locationVerified: "Location Verified",
    locationUnverified: "Location Unverified",
    locationRejected: "Location Rejected",

    shellVerifyingSession: "Verifying operator session...",
    shellAccessDeniedCode: "403 Access Denied",
    shellAccessDeniedTitle: "Operator Authorization Required",
    shellAccessDeniedDesc:
      "Your account is signed in but does not have an active operator role in the Control Room.",
    shellSignOutReturn: "Sign Out & Return to Login",
    shellOpenNavMenu: "Open navigation menu",
    shellCloseNavMenu: "Close navigation menu",
    shellNotifications: "Notifications",
    shellClearDemo: "Clear demo",
    shellMarkAllRead: "Mark all read",
    shellClearAll: "Clear all",
    shellNoNotifications: "No notifications.",
    shellSwitchToDark: "Switch to dark mode",
    shellSwitchToLight: "Switch to light mode",
    shellSignOut: "Sign out",
    shellAuthenticatedOperator: "Authenticated Operator",
    shellDbNotice: "Database Notice",
    shellLocalFallbackActive: "LOCAL FALLBACK ACTIVE",
    shellMigrationComplete: "Migration Complete",
    shellMigrationDetected:
      "Existing browser LocalStorage records detected. Import them safely into Supabase without overwriting existing records.",
    shellMigrating: "Migrating...",
    shellImportSupabase: "Import to Supabase",
    shellDismiss: "Dismiss",
    shellDemoBadge: "DEMO",

    dashEyebrow: "Operational Overview",
    dashTitle: "Response Control Room.",
    dashSimulateNight: "Simulate Night",
    dashNewReport: "New Incident Report",
    dashDbErrorLabel: "Database Error",
    dashDbErrorDesc: "Live statistics cannot be verified until Supabase is reachable.",
    dashTotalReports: "Total Reports",
    dashAwaitingSub: "awaiting verification",
    dashPriorityBreakdown: "Priority Breakdown",
    dashActiveIncidents: "Active Incidents",
    dashResolvedSub: "resolved",
    dashResourceUtil: "Resource Utilization",
    dashApprovedResourcesSub: "approved resource(s)",
    dashActiveFeedTitle: "Active Incident Feed",
    dashLiveBadge: "LIVE",
    dashNoActiveIncidents: "No active incidents.",
    dashViewAllIncidents: "View all active incidents",
    dashInteractiveMapTitle: "Interactive Disaster Map",
    dashShowingVerifiedLocations: "Showing verified operator location(s)",
    dashOpenMapVerify: "Open Map & Verify Locations",
    dashQueueTitle: "Reports Awaiting Verification",
    dashNoPendingReports: "No incidents awaiting verification.",
    dashGoToQueue: "Go to Verification Queue",
    dashSystemHealth: "System Health",
    dashGeminiEngine: "Gemini AI Engine",
    dashDatabaseSupabase: "Database (Supabase)",
    dashAuditLogger: "Audit Logger",
    dashStatusOnline: "Online",
    dashStatusActive: "Active",
    dashNeedsHumanVerification: "Needs Human Verification",
    dashNeedsMoreInfo: "Needs More Info",
    dashAwaitingEvaluation: "Awaiting operator evaluation.",

    reportsTitle: "Reports Management",
    reportsSubtitle: "Manage, filter, and verify all incoming citizen reports.",
    reportsSearchPlaceholder: "Search messages or locations...",
    reportsAllPriorities: "All Priorities",
    reportsAllStatuses: "All Statuses",
    reportsAllLanguages: "All Languages",
    reportsEmpty: "No reports submitted yet.",
    reportsPriorityReason: "Priority Reason",
    reportsAwaitingPriorityReview: "Awaiting operator priority review.",
    reportsViewDetailsEdit: "View Details & Edit",
    reportsNeedsHumanVerification: "Needs Human Verification",
    reportsNeedsMoreInfo: "Needs More Information",

    incidentsTitle: "Verified Incidents",
    incidentsSubtitle: "Active confirmed incidents requiring response coordination.",
    incidentsEmpty: "No verified incidents yet. Confirm reports in the verification queue.",
    incidentsReportedLabel: "Reported",

    opsEyebrow: "Phase 5 — Operator Control Room",
    opsTitle: "Operations & Review Hub",
    opsSubtitle:
      "Review duplicate candidates, approve or edit resource suggestions, inspect AI pipeline logs, audit decisions, and replay simulated scenarios.",
    opsAiFlagged: "AI Flagged",
    opsPendingDupes: "Pending Dupes",
    opsPendingResources: "Pending Resources",
    opsTabDuplicates: "Duplicate Review",
    opsTabResources: "Resource Recommendations",
    opsTabPipeline: "AI Pipeline",
    opsTabAudit: "Audit Logs",
    opsTabSimulate: "Simulate Night",
    dupBanner:
      "Duplicate review is operator-controlled. Reports are never auto-merged, and missing or ambiguous locations are never grouped automatically.",
    dupSearchPlaceholder: "Search duplicate candidates or explanations...",
    dupAllDecisions: "All Decisions",
    dupPending: "Pending",
    dupUnderReview: "Under Review",
    dupConfirmedDuplicate: "Confirmed Duplicate",
    dupKeptSeparate: "Kept Separate",
    dupRejectedDuplicate: "Rejected Duplicate",
    dupEmpty: "No duplicate candidates match the current filter.",
    dupMatch: "Match",
    dupWhyFlagged: "Why flagged",
    dupEvidence: "Evidence",
    dupConfirmBtn: "Confirm Duplicate",
    dupSeparateBtn: "Mark Separate",
    dupReviewBtn: "Keep Under Review",
    resBannerPrefix: "Suggestions only:",
    resBannerText:
      "Approving a recommendation records your operational decision in the audit log. Bharat Response never automatically dispatches teams or contacts emergency services.",
    resAllRecs: "All Recommendations",
    resPendingReview: "Pending Review",
    resApproved: "Approved",
    resRejected: "Rejected",
    resEmpty: "No resource recommendations match the current filter.",
    resQty: "Qty",
    resConfidence: "Confidence",
    resIncidentLabel: "Incident",
    resInventoryStatus: "Inventory Status",
    resMissingInfo: "Missing info",
    resOperatorNote: "Operator Note",
    resNamePlaceholder: "Resource name",
    resQtyPlaceholder: "Quantity (blank if unknown)",
    resNotePlaceholder: "Operator note (optional)",
    resSaveEdit: "Save Edit",
    resApproveBtn: "Approve Suggestion",
    pipeLogsTitle: "AI Processing Stage Logs",
    pipeEntries: "entries",
    pipeLoading: "Loading AI processing logs...",
    pipeEmpty: "No AI stage logs recorded yet.",
    pipeIncidentPrefix: "Incident",
    auditSearchPlaceholder: "Search operator, reference ID, or reason...",
    auditAllEvents: "All Events",
    auditLoading: "Loading immutable audit logs...",
    auditEmpty: "No audit log entries match the current filter.",
    auditBy: "by",
    simBannerPrefix: "SIMULATED DISASTER REPLAY:",
    simBannerText:
      "Uses isolated synthetic scenario data only. Never mixes with real citizen reports or triggers real dispatch.",
    simStep: "Step",
    simPlay: "Play Replay",
    simPause: "Pause",
    simResume: "Resume",
    simRestart: "Restart",
    simSpeed: "Speed",
    simTimelineTitle: "Synthetic Replay Timeline",
    simTimelineEmpty: "Press Play Replay to step through the simulated night disaster sequence.",

    mapTitle: "Disaster Map",
    mapSubtitle: "OpenStreetMap view showing operator-verified incident coordinates only.",
    mapVerifiedMarkers: "Verified Markers",
    mapPendingReview: "Pending Review",
    mapQueueTitle: "Location Verification Queue",
    mapQueueSubtitle:
      "Pending and unverified locations only. Confirm, edit coordinates with the map pin, or reject.",
    mapQueueEmpty: "No pending locations awaiting verification.",
    mapCoordinatesLabel: "Coordinates",
    mapCloseEditor: "Close Editor",
    mapEditLocation: "Edit Location",
    mapSearching: "Searching...",
    mapSuggestCoords: "Suggest Coords",
    mapConfirmSave: "Confirm & Save",
    mapConfirmCoordsPrompt: "Confirm proposed coordinates for incident",
    mapVerifiedLocationsTitle: "Verified Map Locations",
    mapVerifiedBadge: "Verified",
    mapRemoveLocation: "Remove / Reject Location",
    mapLoading: "Loading interactive OpenStreetMap...",
    mapError: "Unable to initialize interactive map.",
    mapRetry: "Retry Map",
    mapNoVerifiedPoints: "No verified incident locations to display.",
    mapTileError: "OpenStreetMap tiles failed to load (check network)",

    trustTitle: "Trust & Evaluation Panel",
    trustSubtitle:
      "Live deterministic evaluation of AI extraction outputs against human-verified ground truth.",
    trustScopePrefix: "Evaluation Scope & Limitations:",
    trustScopeBody:
      "Metrics below are computed from synthetic multilingual test cases (English, Hindi, Romanized Hindi, Bengali, Romanized Bengali, and Mixed). This small synthetic benchmark validates schema, priority, and null-preservation behavior; it is not proof of production accuracy.",
    trustSampleSize: "Sample Size",
    trustFieldAccuracy: "Field Accuracy (Non-Null)",
    trustHallucinationRate: "Hallucination Rate",
    trustNullPreservation: "Null Preservation & Priority",
    trustMethodologyTitle: "Evaluation Methodology",
    trustMethodologyBody:
      "Each case is validated through GeminiExtractionSchema, evaluated by evaluatePriorityAndVerification, and audited by runAuditorStage. Unknown (null) ground-truth fields are excluded from non-null field accuracy and tracked separately under Null Preservation.",
    trustTableTitle: "AI Output vs. Human-Verified Ground Truth",
    trustColCase: "Case",
    trustColLanguage: "Language",
    trustColAiPriority: "AI Priority",
    trustColHumanTruth: "Human Ground Truth",
    trustColKnownFields: "Known Fields",
    trustColNullsPreserved: "Nulls Preserved",
    trustColHallucinations: "Hallucinations",
    trustColAuditorFlagged: "Auditor Flagged",

    loginEmailLabel: "Operator Email",
    loginEmailPlaceholder: "operator@domain.com",
    loginPasswordLabel: "Password",
    loginShowPassword: "Show password",
    loginHidePassword: "Hide password",
    loginSigningIn: "Signing in...",
    loginForgotPassword: "Forgot password?",
    loginAdminProvisioned: "ADMIN PROVISIONED",
    loginSessionExpired: "Your operator session has expired. Please sign in again.",
    loginAccessDenied: "Access denied. Your account does not have an active operator role.",
    loginFailed: "Sign in failed.",
    loginServerUnreachable: "Unable to reach authentication server.",
    loginToggleTheme: "Toggle theme",
    resetEyebrow: "Password Recovery",
    resetTitle: "Reset Operator Password",
    resetSubtitle: "Enter your provisioned operator email to receive a password recovery link.",
    resetSendLink: "Send Recovery Link",
    resetSending: "Sending...",
    resetBackToLogin: "Back to Operator Login",
    resetSuccessDefault:
      "If an operator account exists for that email, a recovery link has been sent.",
    resetFailed: "Recovery request failed.",
    resetServerUnreachable: "Unable to reach recovery service.",

    modalConfirmTitle: "Confirm Report",
    modalConfirmBody:
      "Are you sure you want to confirm and verify this report? This will mark it as verified and create an active incident.",
    modalConfirmBtn: "Confirm & Verify",
    modalRejectTitle: "Reject Report",
    modalRejectBody:
      "Rejecting this report will mark it as rejected. It will be retained in the audit trail but will not be converted to an active incident.",
    modalRejectReasonLabel: "Rejection Reason (Required)",
    modalRejectPlaceholder: "Why is this report being rejected?",
    modalRejectBtn: "Reject Report",
    modalEditTitle: "Report Details & Edit",
    modalEditIncidentType: "Incident Type",
    modalEditResources: "Required Resources (comma separated)",
    modalEditAiTitle: "AI Analysis & Verification",
    modalEditRetryAi: "Retry AI Analysis",
    modalEditRetryingAi: "Retrying...",
    modalEditPriorityRule: "Priority Rule",
    modalEditExtractionEvidence: "Extraction Evidence",
    modalEditDupCandidates: "Duplicate Candidates",
    modalEditRecsTitle: "Resource Recommendations",
    modalEditSuggestionsOnly: "SUGGESTIONS ONLY · NO AUTO-DISPATCH",
    modalEditPipelineAudit: "Multi-Agent Pipeline Audit",
    modalEditAuditPassed: "AUDIT PASSED",
    modalEditFlaggedReview: "FLAGGED FOR REVIEW",
    modalEditAuditTrail: "Audit Trail",
    modalEditReqInfoTitle: "Request More Information",
    modalEditReqInfoPlaceholder: "Reason / clarification needed from reporter (min 3 chars)...",
    modalEditReqInfoBtn: "Request More Info",
    modalEditSavedMsg: "Changes saved successfully",
    modalEditSaveFailedMsg: "Failed to save changes",
    modalEditMarkedInfoMsg: "Marked as Needs More Information",
    modalNewTitle: "New Incident Report",
    modalNewTabAi: "AI Single Report",
    modalNewTabBulk: "Bulk AI Import",
    modalNewTabManual: "Manual Entry",
    modalNewBulkLabel: "Citizen Reports (One per line, max 25)",
    modalNewBulkProcessing: "Processing report(s) independently...",
    modalNewAiHint:
      "Gemini AI will extract language, location, counts, and evidence server-side; priority is computed deterministically and flagged for human verification when uncertain.",
    modalNewAiLocationPlaceholder: "Optional location text (e.g., Patna, Bihar)",
    modalNewManualLang: "Language",
    modalNewSubmitAi: "Analyze & Submit Report",
    modalNewSubmitBulk: "Process Bulk Reports",
    modalNewProcessingAi: "Processing with Gemini AI...",
    modalNewOriginalMessageLabel: "Original Message (Citizen Report)",
    modalNewOriginalMessagePlaceholder:
      "Enter the original message in Hindi, Romanized Hindi, Bengali, Romanized Bengali, English, or Mixed...",
    modalNewLocationLabel: "Incident Location (Optional — marked Unverified until operator review)",
    modalNewUseMyLocation: "Use My Location",
    modalNewPinOnMap: "Pin on Map",
    modalNewHideMapPin: "Hide Map Pin",

    pipeAgent1Name: "Agent 1 — Extractor",
    pipeAgent1Role: "Multilingual extraction with Zod schema & PII masking",
    pipeAgent2Name: "Agent 2 — Prioritizer",
    pipeAgent2Role: "Evidence-based deterministic priority evaluation",
    pipeAgent3Name: "Agent 3 — Deduper",
    pipeAgent3Role: "Candidate matching (never auto-merges missing/ambiguous locations)",
    pipeAgent4Name: "Agent 4 — Planner",
    pipeAgent4Role: "Non-executable resource suggestions with inventory honesty",
    pipeAgent5Name: "Agent 5 — Auditor",
    pipeAgent5Role: "Safety, contradiction, prompt-injection & confidence check",
    auditEventCreated: "Created",
    auditEventConfirmed: "Confirmed",
    auditEventEdited: "Edited",
    auditEventRejected: "Rejected",
    auditEventRequestedInfo: "Requested Info",
    auditEventDuplicateDecided: "Duplicate Decided",
    auditEventResourceDecided: "Resource Decided",
    auditEventPriorityChanged: "Priority Changed",
    auditEventAiAnalyzed: "AI Analyzed",
    simMapHeading: "Simulated Verified Map",
    simMapPlotted: "plotted",
    simKindReport: "report",
    simKindPriority: "priority",
    simKindDuplicate: "duplicate",
    simKindResource: "resource",
    simKindVerified: "verified",

    roleOperator: "Operator",
    roleAdmin: "Admin",
    langEnglish: "English",
    langHindi: "Hindi",
    langRomanizedHindi: "Romanized Hindi",
    langBengali: "Bengali",
    langRomanizedBengali: "Romanized Bengali",
    langMixed: "Mixed",
    voiceSelectLanguageLabel: "Voice recognition language",
    mapZoomIn: "Zoom in",
    mapZoomOut: "Zoom out"
  },
  hi: {
    languageLabel: "भाषा",
    citizenPortalSubtitle: "सार्वजनिक नागरिक रिपोर्टिंग पोर्टल",
    prototypeDisclaimer:
      "भारत रिस्पॉन्स एक प्रायोगिक आपदा-प्रतिक्रिया निर्णय-सहायता प्रोटोटाइप है। यह आधिकारिक आपातकालीन सेवा नहीं है। AI सुझावों की समीक्षा अधिकृत मानव ऑपरेटरों द्वारा की जानी चाहिए।",
    reportTitle: "आपातकाल की रिपोर्ट करें",
    reportSubtitle:
      "अंग्रेज़ी, हिन्दी, रोमन हिन्दी, बांग्ला या रोमन बांग्ला में आपदा की सूचना दें। डिवाइस लोकेशन वैकल्पिक है।",
    messageLabel: "आपदा विवरण / संदेश *",
    messagePlaceholder:
      "क्या हुआ, सटीक स्थान/लैंडमार्क और कितने लोगों को मदद चाहिए, यह लिखें...",
    incidentTypeLabel: "घटना का प्रकार (वैकल्पिक)",
    incidentTypePlaceholder: "जैसे: बाढ़, आग, इमारत गिरना",
    locationLabel: "स्थान / लैंडमार्क *",
    locationPlaceholder:
      "क्षेत्र, सड़क, लैंडमार्क, गाँव, शहर या आस-पास का पहचान योग्य स्थान दर्ज करें",
    pinLocationLabel: "मानचित्र पर स्थान चुनें (वैकल्पिक)",
    pinLocationHelper:
      "पिन लगाने के लिए मानचित्र पर कहीं भी क्लिक करें, फिर समायोजित करने के लिए खींचें। यह अनिवार्य नहीं है।",
    useDeviceLocation: "डिवाइस लोकेशन उपयोग करें",
    locating: "लोकेशन प्राप्त की जा रही है...",
    clearPin: "पिन हटाएँ",
    latitudePlaceholder: "अक्षांश (वैकल्पिक)",
    longitudePlaceholder: "देशांतर (वैकल्पिक)",
    pinUpdated: "पिन अपडेट हो गया। सही स्थिति के लिए पिन को खींचें।",
    retryBtn: "पुनः प्रयास करें",
    affectedLabel: "प्रभावित लोग (वैकल्पिक)",
    injuredLabel: "घायल लोग (वैकल्पिक)",
    trappedLabel: "फंसे हुए लोग (वैकल्पिक)",
    unknownIfBlank: "अज्ञात होने पर खाली छोड़ें",
    resourcesLabel: "आवश्यक संसाधन (वैकल्पिक)",
    resourcesPlaceholder: "जैसे: एम्बुलेंस, बचाव नाव",
    addBtn: "जोड़ें",
    unverifiedLocationsNotice:
      "सभी सबमिट किए गए स्थान असत्यापित के रूप में दर्ज होते हैं और मानचित्र पर दिखने से पहले ऑपरेटर समीक्षा आवश्यक है।",
    submittedCoordsNotice:
      " सबमिट किए गए निर्देशांक ऑपरेटर पुष्टि तक असत्यापित चिह्नित रहेंगे।",
    submitReport: "रिपोर्ट सबमिट करें",
    submitting: "सबमिट हो रहा है...",
    submittedTitle: "रिपोर्ट दर्ज हो गई",
    submittedSubtitle:
      "आपकी रिपोर्ट दर्ज कर ली गई है और ऑपरेटर सत्यापन के लिए कतार में है।",
    referenceIdLabel: "घटना संदर्भ आईडी",
    detectedLanguageLabel: "पहचानी गई भाषा",
    initialPriorityLabel: "प्रारंभिक प्राथमिकता",
    submitAnother: "एक और रिपोर्ट भेजें",
    validationMessageRequired: "कृपया आपदा का विवरण या संदेश दर्ज करें।",
    validationLocationRequired: "रिपोर्ट सबमिट करने के लिए स्थान या लैंडमार्क आवश्यक है।",
    validationCountsInvalid:
      "लोगों की संख्या गैर-ऋणात्मक पूर्णांक होनी चाहिए या अज्ञात होने पर खाली छोड़ दें।",
    clearBtn: "साफ़ करें",
    submissionFailed: "रिपोर्ट भेजने में विफल। कृपया पुनः प्रयास करें।",
    navDashboard: "डैशबोर्ड",
    navReports: "रिपोर्ट्स",
    navIncidents: "घटनाएँ",
    navOperations: "ऑपरेशंस",
    navMap: "मानचित्र",
    navTrust: "ट्रस्ट पैनल",
    loginTitle: "ऑपरेटर साइन इन",
    loginSubtitle:
      "केवल अधिकृत आपातकालीन नियंत्रण-कक्ष ऑपरेटरों के लिए। सार्वजनिक पंजीकरण अक्षम है।",
    signInBtn: "कंट्रोल रूम में साइन इन करें",
    voiceStart: "वॉइस डिक्टेशन",
    voiceStop: "सुनना बंद करें",
    voiceListening: "सुन रहा है... स्पष्ट बोलें, फिर भेजने से पहले पाठ जांचें और संपादित करें।",
    voiceUnsupported:
      "इस ब्राउज़र में वॉइस डिक्टेशन समर्थित नहीं है। कृपया टाइप करें।",
    voiceDenied:
      "माइक्रोफ़ोन अनुमति अस्वीकार की गई। कृपया अनुमति दें या रिपोर्ट टाइप करें।",
    voiceNoSpeech: "कोई आवाज़ नहीं मिली। कृपया पुनः प्रयास करें या टाइप करें।",
    voiceError: "वॉइस पहचान विफल रही। कृपया पाठ जांचें या मैन्युअल रूप से टाइप करें।",
    voiceDisclaimer:
      "केवल ब्राउज़र-नेटिव स्पीच रिकग्निशन का उपयोग करता है; ऑडियो बाहरी सर्वर पर नहीं भेजा जाता। भेजने से पहले समीक्षा करें।",

    commonBrandName: "भारत रिस्पॉन्स",
    commonOperatorControlRoom: "ऑपरेटर कंट्रोल रूम",
    commonCancel: "रद्द करें",
    commonClose: "बंद करें",
    commonConfirm: "पुष्टि करें",
    commonReject: "अस्वीकार करें",
    commonEdit: "संपादित करें",
    commonSaveChanges: "परिवर्तन सहेजें",
    commonDetails: "विवरण",
    commonView: "देखें",
    commonUnknown: "अज्ञात",
    commonUnclassified: "अवर्गीकृत",
    commonNotProvided: "प्रदान नहीं किया गया",
    commonLocationUnknown: "स्थान अज्ञात",
    commonReason: "कारण",
    commonLocation: "स्थान",
    commonAffected: "प्रभावित",
    commonInjured: "घायल",
    commonTrapped: "फँसे हुए",
    commonLanguage: "भाषा",
    commonPriority: "प्राथमिकता",
    commonStatus: "स्थिति",
    commonYes: "हाँ",
    commonNo: "नहीं",
    commonAiConf: "AI विश्वास",
    commonOriginalMessage: "मूल संदेश",
    commonOperator: "ऑपरेटर",
    priorityCritical: "गंभीर",
    priorityHigh: "उच्च",
    priorityMedium: "मध्यम",
    priorityLow: "निम्न",
    statusAwaitingVerification: "सत्यापन लंबित",
    statusNeedsMoreInfo: "अधिक जानकारी आवश्यक",
    statusVerified: "सत्यापित",
    statusRejected: "अस्वीकृत",
    incidentStatusActive: "सक्रिय",
    incidentStatusInProgress: "प्रगति पर",
    incidentStatusResolved: "समाधान हो गया",
    locationVerified: "स्थान सत्यापित",
    locationUnverified: "स्थान असत्यापित",
    locationRejected: "स्थान अस्वीकृत",

    shellVerifyingSession: "ऑपरेटर सत्र सत्यापित किया जा रहा है...",
    shellAccessDeniedCode: "403 पहुँच अस्वीकृत",
    shellAccessDeniedTitle: "ऑपरेटर प्राधिकरण आवश्यक",
    shellAccessDeniedDesc:
      "आपका खाता साइन इन है, लेकिन कंट्रोल रूम में सक्रिय ऑपरेटर भूमिका नहीं है।",
    shellSignOutReturn: "साइन आउट करें और लॉगिन पर लौटें",
    shellOpenNavMenu: "नेविगेशन मेनू खोलें",
    shellCloseNavMenu: "नेविगेशन मेनू बंद करें",
    shellNotifications: "सूचनाएँ",
    shellClearDemo: "डेमो हटाएँ",
    shellMarkAllRead: "सभी पढ़े हुए चिह्नित करें",
    shellClearAll: "सभी साफ़ करें",
    shellNoNotifications: "कोई सूचना नहीं।",
    shellSwitchToDark: "डार्क मोड पर स्विच करें",
    shellSwitchToLight: "लाइट मोड पर स्विच करें",
    shellSignOut: "साइन आउट",
    shellAuthenticatedOperator: "प्रमाणित ऑपरेटर",
    shellDbNotice: "डेटाबेस सूचना",
    shellLocalFallbackActive: "लोकल फ़ॉलबैक सक्रिय",
    shellMigrationComplete: "माइग्रेशन पूर्ण",
    shellMigrationDetected:
      "ब्राउज़र के स्थानीय स्टोरेज में मौजूदा रिकॉर्ड मिले हैं। मौजूदा रिकॉर्ड को ओवरराइट किए बिना उन्हें सुरक्षित रूप से Supabase में आयात करें।",
    shellMigrating: "आयात हो रहा है...",
    shellImportSupabase: "Supabase में आयात करें",
    shellDismiss: "हटाएँ",
    shellDemoBadge: "डेमो",

    dashEyebrow: "संचालन अवलोकन",
    dashTitle: "रिस्पॉन्स कंट्रोल रूम।",
    dashSimulateNight: "नाइट सिमुलेशन",
    dashNewReport: "नई घटना रिपोर्ट",
    dashDbErrorLabel: "डेटाबेस त्रुटि",
    dashDbErrorDesc: "जब तक Supabase उपलब्ध न हो, लाइव आँकड़े सत्यापित नहीं किए जा सकते।",
    dashTotalReports: "कुल रिपोर्ट",
    dashAwaitingSub: "सत्यापन की प्रतीक्षा में",
    dashPriorityBreakdown: "प्राथमिकता विवरण",
    dashActiveIncidents: "सक्रिय घटनाएँ",
    dashResolvedSub: "समाधान हो चुका",
    dashResourceUtil: "संसाधन उपयोग",
    dashApprovedResourcesSub: "स्वीकृत संसाधन",
    dashActiveFeedTitle: "सक्रिय घटना फ़ीड",
    dashLiveBadge: "लाइव",
    dashNoActiveIncidents: "कोई सक्रिय घटना नहीं।",
    dashViewAllIncidents: "सभी सक्रिय घटनाएँ देखें",
    dashInteractiveMapTitle: "इंटरैक्टिव आपदा मानचित्र",
    dashShowingVerifiedLocations: "ऑपरेटर-सत्यापित स्थान दिखाए जा रहे हैं",
    dashOpenMapVerify: "मानचित्र खोलें और स्थान सत्यापित करें",
    dashQueueTitle: "सत्यापन के लिए प्रतीक्षारत रिपोर्ट",
    dashNoPendingReports: "सत्यापन के लिए कोई घटना लंबित नहीं है।",
    dashGoToQueue: "सत्यापन कतार में जाएँ",
    dashSystemHealth: "सिस्टम स्वास्थ्य",
    dashGeminiEngine: "Gemini AI इंजन",
    dashDatabaseSupabase: "डेटाबेस (Supabase)",
    dashAuditLogger: "ऑडिट लॉगर",
    dashStatusOnline: "ऑनलाइन",
    dashStatusActive: "सक्रिय",
    dashNeedsHumanVerification: "मानव सत्यापन आवश्यक",
    dashNeedsMoreInfo: "अधिक जानकारी आवश्यक",
    dashAwaitingEvaluation: "ऑपरेटर मूल्यांकन की प्रतीक्षा में।",

    reportsTitle: "रिपोर्ट प्रबंधन",
    reportsSubtitle: "आने वाली सभी नागरिक रिपोर्टों को प्रबंधित, फ़िल्टर और सत्यापित करें।",
    reportsSearchPlaceholder: "संदेश या स्थान खोजें...",
    reportsAllPriorities: "सभी प्राथमिकताएँ",
    reportsAllStatuses: "सभी स्थितियाँ",
    reportsAllLanguages: "सभी भाषाएँ",
    reportsEmpty: "अभी तक कोई रिपोर्ट सबमिट नहीं हुई है।",
    reportsPriorityReason: "प्राथमिकता कारण",
    reportsAwaitingPriorityReview: "ऑपरेटर प्राथमिकता समीक्षा की प्रतीक्षा में।",
    reportsViewDetailsEdit: "विवरण देखें और संपादित करें",
    reportsNeedsHumanVerification: "मानव सत्यापन आवश्यक",
    reportsNeedsMoreInfo: "अधिक जानकारी आवश्यक",

    incidentsTitle: "सत्यापित घटनाएँ",
    incidentsSubtitle: "प्रतिक्रिया समन्वय के लिए आवश्यक सक्रिय पुष्ट घटनाएँ।",
    incidentsEmpty: "अभी तक कोई सत्यापित घटना नहीं है। सत्यापन कतार में रिपोर्ट की पुष्टि करें।",
    incidentsReportedLabel: "रिपोर्ट समय",

    opsEyebrow: "चरण 5 — ऑपरेटर कंट्रोल रूम",
    opsTitle: "संचालन और समीक्षा केंद्र",
    opsSubtitle:
      "डुप्लिकेट उम्मीदवारों की समीक्षा करें, संसाधन सुझावों को स्वीकृत या संपादित करें, AI पाइपलाइन लॉग देखें, निर्णयों का ऑडिट करें और सिमुलेशन चलाएँ।",
    opsAiFlagged: "AI चिह्नित",
    opsPendingDupes: "लंबित डुप्लिकेट",
    opsPendingResources: "लंबित संसाधन",
    opsTabDuplicates: "डुप्लिकेट समीक्षा",
    opsTabResources: "संसाधन सुझाव",
    opsTabPipeline: "AI पाइपलाइन",
    opsTabAudit: "ऑडिट लॉग",
    opsTabSimulate: "नाइट सिमुलेशन",
    dupBanner:
      "डुप्लिकेट समीक्षा ऑपरेटर-नियंत्रित है। रिपोर्ट कभी स्वचालित रूप से मर्ज नहीं होतीं, और अस्पष्ट या अनुपस्थित स्थानों को स्वतः नहीं जोड़ा जाता।",
    dupSearchPlaceholder: "डुप्लिकेट उम्मीदवार या स्पष्टीकरण खोजें...",
    dupAllDecisions: "सभी निर्णय",
    dupPending: "लंबित",
    dupUnderReview: "समीक्षाधीन",
    dupConfirmedDuplicate: "पुष्ट डुप्लिकेट",
    dupKeptSeparate: "अलग रखा गया",
    dupRejectedDuplicate: "अस्वीकृत डुप्लिकेट",
    dupEmpty: "वर्तमान फ़िल्टर से कोई डुप्लिकेट उम्मीदवार मेल नहीं खाता।",
    dupMatch: "मिलान",
    dupWhyFlagged: "चिह्नित करने का कारण",
    dupEvidence: "साक्ष्य",
    dupConfirmBtn: "डुप्लिकेट की पुष्टि करें",
    dupSeparateBtn: "अलग चिह्नित करें",
    dupReviewBtn: "समीक्षाधीन रखें",
    resBannerPrefix: "केवल सुझाव:",
    resBannerText:
      "किसी सुझाव को स्वीकृत करने पर आपका निर्णय ऑडिट लॉग में दर्ज होता है। भारत रिस्पॉन्स कभी स्वचालित रूप से टीमों को डिस्पैच नहीं करता।",
    resAllRecs: "सभी सुझाव",
    resPendingReview: "समीक्षा लंबित",
    resApproved: "स्वीकृत",
    resRejected: "अस्वीकृत",
    resEmpty: "वर्तमान फ़िल्टर से कोई संसाधन सुझाव मेल नहीं खाता।",
    resQty: "मात्रा",
    resConfidence: "विश्वास",
    resIncidentLabel: "घटना",
    resInventoryStatus: "इन्वेंट्री स्थिति",
    resMissingInfo: "अधूरी जानकारी",
    resOperatorNote: "ऑपरेटर नोट",
    resNamePlaceholder: "संसाधन का नाम",
    resQtyPlaceholder: "मात्रा (अज्ञात हो तो खाली छोड़ें)",
    resNotePlaceholder: "ऑपरेटर नोट (वैकल्पिक)",
    resSaveEdit: "संपादन सहेजें",
    resApproveBtn: "सुझाव स्वीकृत करें",
    pipeLogsTitle: "AI प्रोसेसिंग चरण लॉग",
    pipeEntries: "प्रविष्टियाँ",
    pipeLoading: "AI प्रोसेसिंग लॉग लोड हो रहे हैं...",
    pipeEmpty: "अभी तक कोई AI चरण लॉग दर्ज नहीं हुआ है।",
    pipeIncidentPrefix: "घटना",
    auditSearchPlaceholder: "ऑपरेटर, संदर्भ आईडी या कारण खोजें...",
    auditAllEvents: "सभी घटनाएँ",
    auditLoading: "अपरिवर्तनीय ऑडिट लॉग लोड हो रहे हैं...",
    auditEmpty: "वर्तमान फ़िल्टर से कोई ऑडिट लॉग प्रविष्टि मेल नहीं खाती।",
    auditBy: "द्वारा",
    simBannerPrefix: "सिमुलेटेड आपदा रीप्ले:",
    simBannerText:
      "केवल पृथक सिंथेटिक परिदृश्य डेटा का उपयोग करता है। वास्तविक नागरिक रिपोर्ट या डिस्पैच से कभी नहीं जुड़ता।",
    simStep: "चरण",
    simPlay: "रीप्ले चलाएँ",
    simPause: "रोकें",
    simResume: "जारी रखें",
    simRestart: "पुनः आरंभ करें",
    simSpeed: "गति",
    simTimelineTitle: "सिंथेटिक रीप्ले समयरेखा",
    simTimelineEmpty: "सिमुलेटेड रात्रि आपदा अनुक्रम देखने के लिए रीप्ले चलाएँ दबाएँ।",

    mapTitle: "आपदा मानचित्र",
    mapSubtitle: "केवल ऑपरेटर-सत्यापित घटना निर्देशांक दिखाने वाला OpenStreetMap दृश्य।",
    mapVerifiedMarkers: "सत्यापित मार्कर",
    mapPendingReview: "समीक्षा लंबित",
    mapQueueTitle: "स्थान सत्यापन कतार",
    mapQueueSubtitle:
      "केवल लंबित और असत्यापित स्थान। मानचित्र पिन से निर्देशांक की पुष्टि करें, संपादित करें या अस्वीकार करें।",
    mapQueueEmpty: "सत्यापन के लिए कोई लंबित स्थान नहीं है।",
    mapCoordinatesLabel: "निर्देशांक",
    mapCloseEditor: "संपादक बंद करें",
    mapEditLocation: "स्थान संपादित करें",
    mapSearching: "खोज रहा है...",
    mapSuggestCoords: "निर्देशांक सुझाएँ",
    mapConfirmSave: "पुष्टि करें और सहेजें",
    mapConfirmCoordsPrompt: "घटना के लिए प्रस्तावित निर्देशांकों की पुष्टि करें",
    mapVerifiedLocationsTitle: "सत्यापित मानचित्र स्थान",
    mapVerifiedBadge: "सत्यापित",
    mapRemoveLocation: "स्थान हटाएँ / अस्वीकार करें",
    mapLoading: "इंटरैक्टिव OpenStreetMap लोड हो रहा है...",
    mapError: "इंटरैक्टिव मानचित्र प्रारंभ करने में असमर्थ।",
    mapRetry: "मानचित्र पुनः प्रयास करें",
    mapNoVerifiedPoints: "प्रदर्शित करने के लिए कोई सत्यापित घटना स्थान नहीं है।",
    mapTileError: "OpenStreetMap टाइल्स लोड नहीं हो सकीं (नेटवर्क जाँचें)",

    trustTitle: "ट्रस्ट और मूल्यांकन पैनल",
    trustSubtitle: "मानव-सत्यापित आधार सत्य के विरुद्ध AI निष्कर्षण आउटपुट का लाइव मूल्यांकन।",
    trustScopePrefix: "मूल्यांकन दायरा और सीमाएँ:",
    trustScopeBody:
      "नीचे दिए गए आँकड़े सिंथेटिक बहुभाषी परीक्षण मामलों (अंग्रेज़ी, हिन्दी, रोमन हिन्दी, बांग्ला, रोमन बांग्ला और मिश्रित) से गणना किए गए हैं। यह छोटा सिंथेटिक बेंचमार्क स्कीमा, प्राथमिकता और रिक्त-संरक्षण व्यवहार की पुष्टि करता है; यह उत्पादन सटीकता का प्रमाण नहीं है।",
    trustSampleSize: "नमूना आकार",
    trustFieldAccuracy: "फ़ील्ड सटीकता (गैर-रिक्त)",
    trustHallucinationRate: "भ्रम (Hallucination) दर",
    trustNullPreservation: "रिक्त संरक्षण और प्राथमिकता",
    trustMethodologyTitle: "मूल्यांकन पद्धति",
    trustMethodologyBody:
      "प्रत्येक मामले को GeminiExtractionSchema द्वारा मान्य, evaluatePriorityAndVerification द्वारा मूल्यांकित और runAuditorStage द्वारा ऑडिट किया जाता है। अज्ञात (null) फ़ील्ड को गैर-रिक्त सटीकता से अलग रखकर रिक्त संरक्षण में ट्रैक किया जाता है।",
    trustTableTitle: "AI आउटपुट बनाम मानव-सत्यापित आधार सत्य",
    trustColCase: "केस",
    trustColLanguage: "भाषा",
    trustColAiPriority: "AI प्राथमिकता",
    trustColHumanTruth: "मानव आधार सत्य",
    trustColKnownFields: "ज्ञात फ़ील्ड",
    trustColNullsPreserved: "संरक्षित रिक्त",
    trustColHallucinations: "भ्रम त्रुटियाँ",
    trustColAuditorFlagged: "ऑडिटर चिह्नित",

    loginEmailLabel: "ऑपरेटर ईमेल",
    loginEmailPlaceholder: "operator@domain.com",
    loginPasswordLabel: "पासवर्ड",
    loginShowPassword: "पासवर्ड दिखाएँ",
    loginHidePassword: "पासवर्ड छिपाएँ",
    loginSigningIn: "साइन इन हो रहा है...",
    loginForgotPassword: "पासवर्ड भूल गए?",
    loginAdminProvisioned: "एडमिन द्वारा प्रदत्त",
    loginSessionExpired: "आपका ऑपरेटर सत्र समाप्त हो गया है। कृपया पुनः साइन इन करें।",
    loginAccessDenied: "पहुँच अस्वीकृत। आपके खाते में सक्रिय ऑपरेटर भूमिका नहीं है।",
    loginFailed: "साइन इन विफल रहा।",
    loginServerUnreachable: "प्रमाणीकरण सर्वर से संपर्क नहीं हो पा रहा है।",
    loginToggleTheme: "थीम बदलें",
    resetEyebrow: "पासवर्ड पुनर्प्राप्ति",
    resetTitle: "ऑपरेटर पासवर्ड रीसेट करें",
    resetSubtitle: "पासवर्ड पुनर्प्राप्ति लिंक प्राप्त करने के लिए अपना ऑपरेटर ईमेल दर्ज करें।",
    resetSendLink: "पुनर्प्राप्ति लिंक भेजें",
    resetSending: "भेजा जा रहा है...",
    resetBackToLogin: "ऑपरेटर लॉगिन पर वापस जाएँ",
    resetSuccessDefault:
      "यदि इस ईमेल के लिए कोई ऑपरेटर खाता मौजूद है, तो पुनर्प्राप्ति लिंक भेज दिया गया है।",
    resetFailed: "पुनर्प्राप्ति अनुरोध विफल रहा।",
    resetServerUnreachable: "पुनर्प्राप्ति सेवा से संपर्क नहीं हो पा रहा है।",

    modalConfirmTitle: "रिपोर्ट की पुष्टि करें",
    modalConfirmBody:
      "क्या आप वाकई इस रिपोर्ट की पुष्टि और सत्यापन करना चाहते हैं? इससे यह सत्यापित चिह्नित होगी और सक्रिय घटना बनेगी।",
    modalConfirmBtn: "पुष्टि करें और सत्यापित करें",
    modalRejectTitle: "रिपोर्ट अस्वीकार करें",
    modalRejectBody:
      "इस रिपोर्ट को अस्वीकार करने पर यह अस्वीकृत चिह्नित होगी। यह ऑडिट ट्रेल में सुरक्षित रहेगी लेकिन सक्रिय घटना नहीं बनेगी।",
    modalRejectReasonLabel: "अस्वीकृति का कारण (आवश्यक)",
    modalRejectPlaceholder: "यह रिपोर्ट क्यों अस्वीकार की जा रही है?",
    modalRejectBtn: "रिपोर्ट अस्वीकार करें",
    modalEditTitle: "रिपोर्ट विवरण और संपादन",
    modalEditIncidentType: "घटना का प्रकार",
    modalEditResources: "आवश्यक संसाधन (कॉमा से अलग)",
    modalEditAiTitle: "AI विश्लेषण और सत्यापन",
    modalEditRetryAi: "AI विश्लेषण पुनः चलाएँ",
    modalEditRetryingAi: "पुनः प्रयास जारी...",
    modalEditPriorityRule: "प्राथमिकता नियम",
    modalEditExtractionEvidence: "निष्कर्षण साक्ष्य",
    modalEditDupCandidates: "डुप्लिकेट उम्मीदवार",
    modalEditRecsTitle: "संसाधन सुझाव",
    modalEditSuggestionsOnly: "केवल सुझाव · कोई स्वतः डिस्पैच नहीं",
    modalEditPipelineAudit: "मल्टी-एजेंट पाइपलाइन ऑडिट",
    modalEditAuditPassed: "ऑडिट सफल",
    modalEditFlaggedReview: "समीक्षा के लिए चिह्नित",
    modalEditAuditTrail: "ऑडिट ट्रेल",
    modalEditReqInfoTitle: "अधिक जानकारी का अनुरोध करें",
    modalEditReqInfoPlaceholder: "रिपोर्टर से आवश्यक स्पष्टीकरण / कारण (न्यूनतम 3 अक्षर)...",
    modalEditReqInfoBtn: "अधिक जानकारी माँगें",
    modalEditSavedMsg: "परिवर्तन सफलतापूर्वक सहेजे गए",
    modalEditSaveFailedMsg: "परिवर्तन सहेजने में विफल",
    modalEditMarkedInfoMsg: "अधिक जानकारी आवश्यक के रूप में चिह्नित",
    modalNewTitle: "नई घटना रिपोर्ट",
    modalNewTabAi: "AI एकल रिपोर्ट",
    modalNewTabBulk: "बल्क AI आयात",
    modalNewTabManual: "मैन्युअल प्रविष्टि",
    modalNewBulkLabel: "नागरिक रिपोर्ट (प्रति पंक्ति एक, अधिकतम 25)",
    modalNewBulkProcessing: "रिपोर्टों को स्वतंत्र रूप से संसाधित किया जा रहा है...",
    modalNewAiHint:
      "Gemini AI सर्वर-साइड भाषा, स्थान, संख्या और साक्ष्य निकालेगा; अनिश्चित होने पर मानव सत्यापन के लिए चिह्नित किया जाएगा।",
    modalNewAiLocationPlaceholder: "वैकल्पिक स्थान पाठ (उदा., पटना, बिहार)",
    modalNewManualLang: "भाषा",
    modalNewSubmitAi: "विश्लेषण करें और सबमिट करें",
    modalNewSubmitBulk: "बल्क रिपोर्ट संसाधित करें",
    modalNewProcessingAi: "Gemini AI से संसाधित हो रहा है...",
    modalNewOriginalMessageLabel: "मूल संदेश (नागरिक रिपोर्ट)",
    modalNewOriginalMessagePlaceholder:
      "मूल संदेश हिन्दी, रोमन हिन्दी, बांग्ला, रोमन बांग्ला, अंग्रेज़ी या मिश्रित भाषा में दर्ज करें...",
    modalNewLocationLabel: "घटना का स्थान (वैकल्पिक — ऑपरेटर समीक्षा तक असत्यापित रहेगा)",
    modalNewUseMyLocation: "मेरा स्थान उपयोग करें",
    modalNewPinOnMap: "मानचित्र पर पिन करें",
    modalNewHideMapPin: "मानचित्र पिन छिपाएँ",

    pipeAgent1Name: "एजेंट 1 — एक्सट्रैक्टर",
    pipeAgent1Role: "Zod स्कीमा और PII मास्किंग के साथ बहुभाषी निष्कर्षण",
    pipeAgent2Name: "एजेंट 2 — प्रायोरिटाइज़र",
    pipeAgent2Role: "साक्ष्य-आधारित नियतात्मक प्राथमिकता मूल्यांकन",
    pipeAgent3Name: "एजेंट 3 — डीड्यूपर",
    pipeAgent3Role: "उम्मीदवार मिलान (अस्पष्ट/अज्ञात स्थानों को कभी स्वतः मर्ज नहीं करता)",
    pipeAgent4Name: "एजेंट 4 — प्लानर",
    pipeAgent4Role: "इन्वेंट्री पारदर्शिता के साथ गैर-निष्पादित संसाधन सुझाव",
    pipeAgent5Name: "एजेंट 5 — ऑडिटर",
    pipeAgent5Role: "सुरक्षा, विरोधाभास, प्रॉम्प्ट-इंजेक्शन और विश्वास जाँच",
    auditEventCreated: "निर्मित",
    auditEventConfirmed: "पुष्ट",
    auditEventEdited: "संपादित",
    auditEventRejected: "अस्वीकृत",
    auditEventRequestedInfo: "जानकारी माँगी गई",
    auditEventDuplicateDecided: "डुप्लिकेट निर्णय",
    auditEventResourceDecided: "संसाधन निर्णय",
    auditEventPriorityChanged: "प्राथमिकता बदली गई",
    auditEventAiAnalyzed: "AI विश्लेषित",
    simMapHeading: "सिमुलेटेड सत्यापित मानचित्र",
    simMapPlotted: "अंकित",
    simKindReport: "रिपोर्ट",
    simKindPriority: "प्राथमिकता",
    simKindDuplicate: "डुप्लिकेट",
    simKindResource: "संसाधन",
    simKindVerified: "सत्यापित",

    roleOperator: "ऑपरेटर",
    roleAdmin: "प्रशासक",
    langEnglish: "अंग्रेज़ी",
    langHindi: "हिन्दी",
    langRomanizedHindi: "रोमन हिन्दी",
    langBengali: "बांग्ला",
    langRomanizedBengali: "रोमन बांग्ला",
    langMixed: "मिश्रित",
    voiceSelectLanguageLabel: "वॉइस पहचान भाषा",
    mapZoomIn: "ज़ूम इन करें",
    mapZoomOut: "ज़ूम आउट करें"
  },
  bn: {
    languageLabel: "ভাষা",
    citizenPortalSubtitle: "জনসাধারণের জরুরি রিপোর্টিং পোর্টাল",
    prototypeDisclaimer:
      "ভারত রেসপন্স একটি পরীক্ষামূলক দুর্যোগ-প্রতিক্রিয়া সিদ্ধান্ত-সহায়তা প্রোটোটাইপ। এটি কোনো সরকারি জরুরি পরিষেবা নয়। AI সুপারিশ অনুমোদিত মানব অপারেটরদের দ্বারা যাচাই করতে হবে।",
    reportTitle: "জরুরি অবস্থার রিপোর্ট করুন",
    reportSubtitle:
      "ইংরেজি, হিন্দি, রোমানাইজড হিন্দি, বাংলা বা রোমানাইজড বাংলায় রিপোর্ট করুন। ডিভাইস লোকেশন ঐচ্ছিক।",
    messageLabel: "দুর্যোগের বিবরণ / বার্তা *",
    messagePlaceholder:
      "কী ঘটেছে, সঠিক স্থান/ল্যান্ডমার্ক এবং কতজন মানুষের সাহায্য প্রয়োজন তা লিখুন...",
    incidentTypeLabel: "ঘটনার ধরন (ঐচ্ছিক)",
    incidentTypePlaceholder: "যেমন: বন্যা, আগুন, ভবন ধস",
    locationLabel: "অবস্থান / ল্যান্ডমার্ক *",
    locationPlaceholder:
      "এলাকা, রাস্তা, ল্যান্ডমার্ক, গ্রাম, শহর বা কাছাকাছি পরিচিত স্থান লিখুন",
    pinLocationLabel: "মানচিত্রে অবস্থান চিহ্নিত করুন (ঐচ্ছিক)",
    pinLocationHelper:
      "পিন বসাতে মানচিত্রের যেকোনো জায়গায় ক্লিক করুন, তারপর সামঞ্জস্য করতে টেনে আনুন। এটি বাধ্যতামূলক নয়।",
    useDeviceLocation: "ডিভাইস লোকেশন ব্যবহার করুন",
    locating: "অবস্থান নেওয়া হচ্ছে...",
    clearPin: "পিন মুছুন",
    latitudePlaceholder: "অক্ষাংশ (ঐচ্ছিক)",
    longitudePlaceholder: "দ্রাঘিমাংশ (ঐচ্ছিক)",
    pinUpdated: "পিন আপডেট হয়েছে। সঠিক অবস্থানের জন্য পিনটি টেনে আনুন।",
    retryBtn: "আবার চেষ্টা করুন",
    affectedLabel: "আক্রান্ত মানুষ (ঐচ্ছিক)",
    injuredLabel: "আহত মানুষ (ঐচ্ছিক)",
    trappedLabel: "আটকে পড়া মানুষ (ঐচ্ছিক)",
    unknownIfBlank: "অজানা থাকলে ফাঁকা রাখুন",
    resourcesLabel: "প্রয়োজনীয় সহায়তা (ঐচ্ছিক)",
    resourcesPlaceholder: "যেমন: অ্যাম্বুলেন্স, উদ্ধার নৌকা",
    addBtn: "যোগ করুন",
    unverifiedLocationsNotice:
      "জমা দেওয়া সমস্ত অবস্থান যাচাইহীন হিসেবে শুরু হয় এবং মানচিত্রে দেখানোর আগে অপারেটর পর্যালোচনা প্রয়োজন।",
    submittedCoordsNotice:
      " জমা দেওয়া স্থানাঙ্ক অপারেটর নিশ্চিত না করা পর্যন্ত যাচাইহীন থাকবে।",
    submitReport: "রিপোর্ট জমা দিন",
    submitting: "জমা হচ্ছে...",
    submittedTitle: "রিপোর্ট জমা হয়েছে",
    submittedSubtitle:
      "আপনার রিপোর্ট নথিভুক্ত হয়েছে এবং অপারেটর যাচাইয়ের জন্য অপেক্ষমাণ।",
    referenceIdLabel: "ঘটনার রেফারেন্স আইডি",
    detectedLanguageLabel: "শনাক্তকৃত ভাষা",
    initialPriorityLabel: "প্রাথমিক অগ্রাধিকার",
    submitAnother: "আরেকটি রিপোর্ট জমা দিন",
    validationMessageRequired: "অনুগ্রহ করে দুর্যোগের বিবরণ বা বার্তা লিখুন।",
    validationLocationRequired: "রিপোর্ট জমা দেওয়ার জন্য অবস্থান বা ল্যান্ডমার্ক প্রয়োজন।",
    validationCountsInvalid:
      "মানুষের সংখ্যা অ-ঋণাত্মক পূর্ণসংখ্যা হতে হবে অথবা অজানা থাকলে ফাঁকা রাখুন।",
    clearBtn: "মুছুন",
    submissionFailed: "রিপোর্ট জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
    navDashboard: "ড্যাশবোর্ড",
    navReports: "রিপোর্টসমূহ",
    navIncidents: "ঘটনাবলী",
    navOperations: "অপারেশনস",
    navMap: "মানচিত্র",
    navTrust: "ট্রাস্ট প্যানেল",
    loginTitle: "অপারেটর সাইন ইন",
    loginSubtitle:
      "শুধুমাত্র অনুমোদিত জরুরি কন্ট্রোল-রুম অপারেটরদের জন্য। পাবলিক রেজিস্ট্রেশন বন্ধ।",
    signInBtn: "কন্ট্রোল রুমে সাইন ইন করুন",
    voiceStart: "ভয়েস ডিকটেশন",
    voiceStop: "শোনা বন্ধ করুন",
    voiceListening:
      "শুনছে... স্পষ্টভাবে বলুন, তারপর জমা দেওয়ার আগে লেখাটি যাচাই ও সম্পাদনা করুন।",
    voiceUnsupported:
      "এই ব্রাউজারে ভয়েস ডিকটেশন সমর্থিত নয়। অনুগ্রহ করে টাইপ করুন।",
    voiceDenied:
      "মাইক্রোফোন অনুমতি প্রত্যাখ্যাত হয়েছে। অনুগ্রহ করে অনুমতি দিন অথবা টাইপ করুন।",
    voiceNoSpeech: "কোনো কথা শনাক্ত হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন বা টাইপ করুন।",
    voiceError: "ভয়েস শনাক্তকরণ ব্যর্থ হয়েছে। অনুগ্রহ করে হাতে টাইপ করুন।",
    voiceDisclaimer:
      "শুধুমাত্র ব্রাউজারের নিজস্ব স্পিচ রিকগনিশন ব্যবহার করে; অডিও কোনো বাহ্যিক সার্ভারে পাঠানো হয় না। জমা দেওয়ার আগে অবশ্যই যাচাই করুন।",

    commonBrandName: "ভারত রেসপন্স",
    commonOperatorControlRoom: "অপারেটর কন্ট্রোল রুম",
    commonCancel: "বাতিল",
    commonClose: "বন্ধ করুন",
    commonConfirm: "নিশ্চিত করুন",
    commonReject: "প্রত্যাখ্যান",
    commonEdit: "সম্পাদনা",
    commonSaveChanges: "পরিবর্তন সংরক্ষণ করুন",
    commonDetails: "বিস্তারিত",
    commonView: "দেখুন",
    commonUnknown: "অজানা",
    commonUnclassified: "অশ্রেণীবদ্ধ",
    commonNotProvided: "প্রদান করা হয়নি",
    commonLocationUnknown: "অবস্থান অজানা",
    commonReason: "কারণ",
    commonLocation: "অবস্থান",
    commonAffected: "আক্রান্ত",
    commonInjured: "আহত",
    commonTrapped: "আটকে পড়া",
    commonLanguage: "ভাষা",
    commonPriority: "অগ্রাধিকার",
    commonStatus: "অবস্থা",
    commonYes: "হ্যাঁ",
    commonNo: "না",
    commonAiConf: "AI বিশ্বাসযোগ্যতা",
    commonOriginalMessage: "মূল বার্তা",
    commonOperator: "অপারেটর",
    priorityCritical: "সংকটজনক",
    priorityHigh: "উচ্চ",
    priorityMedium: "মাঝারি",
    priorityLow: "নিম্ন",
    statusAwaitingVerification: "যাচাইয়ের অপেক্ষায়",
    statusNeedsMoreInfo: "আরও তথ্য প্রয়োজন",
    statusVerified: "যাচাইকৃত",
    statusRejected: "প্রত্যাখ্যাত",
    incidentStatusActive: "সক্রিয়",
    incidentStatusInProgress: "চলমান",
    incidentStatusResolved: "সমাধান হয়েছে",
    locationVerified: "অবস্থান যাচাইকৃত",
    locationUnverified: "অবস্থান যাচাইহীন",
    locationRejected: "অবস্থান প্রত্যাখ্যাত",

    shellVerifyingSession: "অপারেটর সেশন যাচাই করা হচ্ছে...",
    shellAccessDeniedCode: "৪০৩ প্রবেশাধিকার প্রত্যাখ্যাত",
    shellAccessDeniedTitle: "অপারেটর অনুমোদন প্রয়োজন",
    shellAccessDeniedDesc:
      "আপনার অ্যাকাউন্ট সাইন ইন করা আছে, তবে কন্ট্রোল রুমে সক্রিয় অপারেটর ভূমিকা নেই।",
    shellSignOutReturn: "সাইন আউট করে লগইনে ফিরুন",
    shellOpenNavMenu: "নেভিগেশন মেনু খুলুন",
    shellCloseNavMenu: "নেভিগেশন মেনু বন্ধ করুন",
    shellNotifications: "বিজ্ঞপ্তি",
    shellClearDemo: "ডেমো মুছুন",
    shellMarkAllRead: "সব পঠিত হিসেবে চিহ্নিত করুন",
    shellClearAll: "সব মুছুন",
    shellNoNotifications: "কোনো বিজ্ঞপ্তি নেই।",
    shellSwitchToDark: "ডার্ক মোডে পরিবর্তন করুন",
    shellSwitchToLight: "লাইট মোডে পরিবর্তন করুন",
    shellSignOut: "সাইন আউট",
    shellAuthenticatedOperator: "অনুমোদিত অপারেটর",
    shellDbNotice: "ডেটাবেস বিজ্ঞপ্তি",
    shellLocalFallbackActive: "লোকাল ফলব্যাক সক্রিয়",
    shellMigrationComplete: "মাইগ্রেশন সম্পন্ন",
    shellMigrationDetected:
      "ব্রাউজারের LocalStorage-এ বিদ্যমান রেকর্ড পাওয়া গেছে। পূর্বের রেকর্ড পরিবর্তন না করে নিরাপদে Supabase-এ আমদানি করুন।",
    shellMigrating: "আমদানি হচ্ছে...",
    shellImportSupabase: "Supabase-এ আমদানি করুন",
    shellDismiss: "বাতিল করুন",
    shellDemoBadge: "ডেমো",

    dashEyebrow: "পরিচালনা সারসংক্ষেপ",
    dashTitle: "রেসপন্স কন্ট্রোল রুম।",
    dashSimulateNight: "রাতের সিমুলেশন",
    dashNewReport: "নতুন ঘটনার রিপোর্ট",
    dashDbErrorLabel: "ডেটাবেস ত্রুটি",
    dashDbErrorDesc: "Supabase সংযোগ না হওয়া পর্যন্ত লাইভ পরিসংখ্যান যাচাই করা যাবে না।",
    dashTotalReports: "মোট রিপোর্ট",
    dashAwaitingSub: "যাচাইয়ের অপেক্ষায়",
    dashPriorityBreakdown: "অগ্রাধিকার বিভাজন",
    dashActiveIncidents: "সক্রিয় ঘটনাবলী",
    dashResolvedSub: "সমাধান হয়েছে",
    dashResourceUtil: "সম্পদ ব্যবহার",
    dashApprovedResourcesSub: "অনুমোদিত সম্পদ",
    dashActiveFeedTitle: "সক্রিয় ঘটনার ফিড",
    dashLiveBadge: "লাইভ",
    dashNoActiveIncidents: "কোনো সক্রিয় ঘটনা নেই।",
    dashViewAllIncidents: "সব সক্রিয় ঘটনা দেখুন",
    dashInteractiveMapTitle: "ইন্টারেক্টিভ দুর্যোগ মানচিত্র",
    dashShowingVerifiedLocations: "অপারেটর-যাচাইকৃত অবস্থান প্রদর্শিত হচ্ছে",
    dashOpenMapVerify: "মানচিত্র খুলুন ও অবস্থান যাচাই করুন",
    dashQueueTitle: "যাচাইয়ের অপেক্ষায় থাকা রিপোর্ট",
    dashNoPendingReports: "যাচাইয়ের অপেক্ষায় কোনো ঘটনা নেই।",
    dashGoToQueue: "যাচাই সারিতে যান",
    dashSystemHealth: "সিস্টেমের অবস্থা",
    dashGeminiEngine: "Gemini AI ইঞ্জিন",
    dashDatabaseSupabase: "ডেটাবেস (Supabase)",
    dashAuditLogger: "অডিট লগার",
    dashStatusOnline: "অনলাইন",
    dashStatusActive: "সক্রিয়",
    dashNeedsHumanVerification: "মানব যাচাই প্রয়োজন",
    dashNeedsMoreInfo: "আরও তথ্য প্রয়োজন",
    dashAwaitingEvaluation: "অপারেটর মূল্যায়নের অপেক্ষায়।",

    reportsTitle: "রিপোর্ট ব্যবস্থাপনা",
    reportsSubtitle: "আগত সব নাগরিক রিপোর্ট পরিচালনা, ফিল্টার ও যাচাই করুন।",
    reportsSearchPlaceholder: "বার্তা বা অবস্থান খুঁজুন...",
    reportsAllPriorities: "সব অগ্রাধিকার",
    reportsAllStatuses: "সব অবস্থা",
    reportsAllLanguages: "সব ভাষা",
    reportsEmpty: "এখনও কোনো রিপোর্ট জমা হয়নি।",
    reportsPriorityReason: "অগ্রাধিকারের কারণ",
    reportsAwaitingPriorityReview: "অপারেটর অগ্রাধিকার পর্যালোচনার অপেক্ষায়।",
    reportsViewDetailsEdit: "বিস্তারিত দেখুন ও সম্পাদনা করুন",
    reportsNeedsHumanVerification: "মানব যাচাই প্রয়োজন",
    reportsNeedsMoreInfo: "আরও তথ্য প্রয়োজন",

    incidentsTitle: "যাচাইকৃত ঘটনাবলী",
    incidentsSubtitle: "সমন্বিত সহায়তার জন্য সক্রিয় নিশ্চিত ঘটনাবলী।",
    incidentsEmpty: "এখনও কোনো যাচাইকৃত ঘটনা নেই। যাচাই সারিতে রিপোর্ট নিশ্চিত করুন।",
    incidentsReportedLabel: "রিপোর্টের সময়",

    opsEyebrow: "ধাপ ৫ — অপারেটর কন্ট্রোল রুম",
    opsTitle: "অপারেশনস ও পর্যালোচনা কেন্দ্র",
    opsSubtitle:
      "ডুপ্লিকেট প্রার্থী পর্যালোচনা করুন, সম্পদ পরামর্শ অনুমোদন বা সম্পাদনা করুন, AI পাইপলাইন লগ দেখুন, সিদ্ধান্ত অডিট করুন এবং সিমুলেশন চালান।",
    opsAiFlagged: "AI চিহ্নিত",
    opsPendingDupes: "অপেক্ষমাণ ডুপ্লিকেট",
    opsPendingResources: "অপেক্ষমাণ সম্পদ",
    opsTabDuplicates: "ডুপ্লিকেট পর্যালোচনা",
    opsTabResources: "সম্পদ পরামর্শ",
    opsTabPipeline: "AI পাইপলাইন",
    opsTabAudit: "অডিট লগ",
    opsTabSimulate: "রাতের সিমুলেশন",
    dupBanner:
      "ডুপ্লিকেট পর্যালোচনা অপারেটর-নিয়ন্ত্রিত। রিপোর্ট কখনও স্বয়ংক্রিয়ভাবে একত্রিত হয় না এবং অস্পষ্ট বা অনুপস্থিত অবস্থান স্বয়ংক্রিয়ভাবে যুক্ত হয় না।",
    dupSearchPlaceholder: "ডুপ্লিকেট প্রার্থী বা ব্যাখ্যা খুঁজুন...",
    dupAllDecisions: "সব সিদ্ধান্ত",
    dupPending: "অপেক্ষমাণ",
    dupUnderReview: "পর্যালোচনাধীন",
    dupConfirmedDuplicate: "নিশ্চিত ডুপ্লিকেট",
    dupKeptSeparate: "আলাদা রাখা হয়েছে",
    dupRejectedDuplicate: "প্রত্যাখ্যাত ডুপ্লিকেট",
    dupEmpty: "বর্তমান ফিল্টারের সাথে কোনো ডুপ্লিকেট প্রার্থী মেলেনি।",
    dupMatch: "মিল",
    dupWhyFlagged: "চিহ্নিত করার কারণ",
    dupEvidence: "প্রমাণ",
    dupConfirmBtn: "ডুপ্লিকেট নিশ্চিত করুন",
    dupSeparateBtn: "আলাদা চিহ্নিত করুন",
    dupReviewBtn: "পর্যালোচনাধীন রাখুন",
    resBannerPrefix: "শুধুমাত্র পরামর্শ:",
    resBannerText:
      "কোনো পরামর্শ অনুমোদন করলে আপনার সিদ্ধান্ত অডিট লগে সংরক্ষিত হয়। ভারত রেসপন্স কখনও স্বয়ংক্রিয়ভাবে দল পাঠায় না।",
    resAllRecs: "সব পরামর্শ",
    resPendingReview: "পর্যালোচনা অপেক্ষমাণ",
    resApproved: "অনুমোদিত",
    resRejected: "প্রত্যাখ্যাত",
    resEmpty: "বর্তমান ফিল্টারের সাথে কোনো সম্পদ পরামর্শ মেলেনি।",
    resQty: "পরিমাণ",
    resConfidence: "বিশ্বাসযোগ্যতা",
    resIncidentLabel: "ঘটনা",
    resInventoryStatus: "মজুদ অবস্থা",
    resMissingInfo: "অসম্পূর্ণ তথ্য",
    resOperatorNote: "অপারেটর নোট",
    resNamePlaceholder: "সম্পদের নাম",
    resQtyPlaceholder: "পরিমাণ (অজানা হলে ফাঁকা রাখুন)",
    resNotePlaceholder: "অপারেটর নোট (ঐচ্ছিক)",
    resSaveEdit: "সম্পাদনা সংরক্ষণ করুন",
    resApproveBtn: "পরামর্শ অনুমোদন করুন",
    pipeLogsTitle: "AI প্রসেসিং ধাপ লগ",
    pipeEntries: "এন্ট্রি",
    pipeLoading: "AI প্রসেসিং লগ লোড হচ্ছে...",
    pipeEmpty: "এখনও কোনো AI ধাপ লগ সংরক্ষিত হয়নি।",
    pipeIncidentPrefix: "ঘটনা",
    auditSearchPlaceholder: "অপারেটর, রেফারেন্স আইডি বা কারণ খুঁজুন...",
    auditAllEvents: "সব ইভেন্ট",
    auditLoading: "অপরিবর্তনীয় অডিট লগ লোড হচ্ছে...",
    auditEmpty: "বর্তমান ফিল্টারের সাথে কোনো অডিট লগ মেলেনি।",
    auditBy: "দ্বারা",
    simBannerPrefix: "সিমুলেটেড দুর্যোগ রিপ্লে:",
    simBannerText:
      "শুধুমাত্র বিচ্ছিন্ন সিন্থেটিক পরিস্থিতি ডেটা ব্যবহার করে। প্রকৃত নাগরিক রিপোর্ট বা ডিসপ্যাচের সাথে কখনও মিশে না।",
    simStep: "ধাপ",
    simPlay: "রিপ্লে চালান",
    simPause: "বিরতি",
    simResume: "পুনরায় চালান",
    simRestart: "পুনরায় শুরু করুন",
    simSpeed: "গতি",
    simTimelineTitle: "সিন্থেটিক রিপ্লে সময়রেখা",
    simTimelineEmpty: "সিমুলেটেড রাতের দুর্যোগ ধারা দেখতে রিপ্লে চালান চাপুন।",

    mapTitle: "দুর্যোগ মানচিত্র",
    mapSubtitle: "শুধুমাত্র অপারেটর-যাচাইকৃত ঘটনার স্থানাঙ্ক প্রদর্শনকারী OpenStreetMap দৃশ্য।",
    mapVerifiedMarkers: "যাচাইকৃত মার্কার",
    mapPendingReview: "পর্যালোচনা অপেক্ষমাণ",
    mapQueueTitle: "অবস্থান যাচাই সারি",
    mapQueueSubtitle:
      "শুধুমাত্র অপেক্ষমাণ ও যাচাইহীন অবস্থান। মানচিত্র পিন দিয়ে স্থানাঙ্ক নিশ্চিত, সম্পাদনা বা প্রত্যাখ্যান করুন।",
    mapQueueEmpty: "যাচাইয়ের জন্য কোনো অপেক্ষমাণ অবস্থান নেই।",
    mapCoordinatesLabel: "স্থানাঙ্ক",
    mapCloseEditor: "সম্পাদক বন্ধ করুন",
    mapEditLocation: "অবস্থান সম্পাদনা করুন",
    mapSearching: "খোঁজা হচ্ছে...",
    mapSuggestCoords: "স্থানাঙ্ক প্রস্তাব করুন",
    mapConfirmSave: "নিশ্চিত ও সংরক্ষণ করুন",
    mapConfirmCoordsPrompt: "ঘটনার জন্য প্রস্তাবিত স্থানাঙ্ক নিশ্চিত করুন",
    mapVerifiedLocationsTitle: "যাচাইকৃত মানচিত্র অবস্থান",
    mapVerifiedBadge: "যাচাইকৃত",
    mapRemoveLocation: "অবস্থান সরান / প্রত্যাখ্যান করুন",
    mapLoading: "ইন্টারেক্টিভ OpenStreetMap লোড হচ্ছে...",
    mapError: "ইন্টারেক্টিভ মানচিত্র চালু করা যায়নি।",
    mapRetry: "মানচিত্র আবার চেষ্টা করুন",
    mapNoVerifiedPoints: "প্রদর্শনের জন্য কোনো যাচাইকৃত ঘটনার অবস্থান নেই।",
    mapTileError: "OpenStreetMap টাইলস লোড হয়নি (নেটওয়ার্ক পরীক্ষা করুন)",

    trustTitle: "ট্রাস্ট ও মূল্যায়ন প্যানেল",
    trustSubtitle:
      "মানব-যাচাইকৃত ভিত্তি তথ্যের বিপরীতে AI নিষ্কাশন ফলাফলের লাইভ মূল্যায়ন।",
    trustScopePrefix: "মূল্যায়নের পরিধি ও সীমাবদ্ধতা:",
    trustScopeBody:
      "নিচের পরিমাপগুলো সিন্থেটিক বহুভাষিক পরীক্ষামূলক কেস (ইংরেজি, হিন্দি, রোমানাইজড হিন্দি, বাংলা, রোমানাইজড বাংলা ও মিশ্র) থেকে গণনা করা হয়েছে। এই ছোট সিন্থেটিক বেঞ্চমার্ক স্কিমা, অগ্রাধিকার ও অজানা মান সংরক্ষণ যাচাই করে; এটি উৎপাদন নির্ভুলতার প্রমাণ নয়।",
    trustSampleSize: "নমুনার আকার",
    trustFieldAccuracy: "ফিল্ড নির্ভুলতা (অশূন্য)",
    trustHallucinationRate: "ভ্রান্ত তথ্য (Hallucination) হার",
    trustNullPreservation: "অজানা সংরক্ষণ ও অগ্রাধিকার",
    trustMethodologyTitle: "মূল্যায়ন পদ্ধতি",
    trustMethodologyBody:
      "প্রতিটি কেস GeminiExtractionSchema দ্বারা যাচাই, evaluatePriorityAndVerification দ্বারা মূল্যায়িত এবং runAuditorStage দ্বারা অডিট করা হয়। অজানা (null) মানগুলো আলাদাভাবে সংরক্ষণ হারে গণনা করা হয়।",
    trustTableTitle: "AI আউটপুট বনাম মানব-যাচাইকৃত ভিত্তি তথ্য",
    trustColCase: "কেস",
    trustColLanguage: "ভাষা",
    trustColAiPriority: "AI অগ্রাধিকার",
    trustColHumanTruth: "মানব ভিত্তি তথ্য",
    trustColKnownFields: "জ্ঞাত ফিল্ড",
    trustColNullsPreserved: "সংরক্ষিত অজানা",
    trustColHallucinations: "ভ্রান্ত ত্রুটি",
    trustColAuditorFlagged: "অডিটর চিহ্নিত",

    loginEmailLabel: "অপারেটর ইমেইল",
    loginEmailPlaceholder: "operator@domain.com",
    loginPasswordLabel: "পাসওয়ার্ড",
    loginShowPassword: "পাসওয়ার্ড দেখান",
    loginHidePassword: "পাসওয়ার্ড লুকান",
    loginSigningIn: "সাইন ইন হচ্ছে...",
    loginForgotPassword: "পাসওয়ার্ড ভুলে গেছেন?",
    loginAdminProvisioned: "অ্যাডমিন প্রদত্ত",
    loginSessionExpired: "আপনার অপারেটর সেশন শেষ হয়েছে। অনুগ্রহ করে আবার সাইন ইন করুন।",
    loginAccessDenied: "প্রবেশাধিকার প্রত্যাখ্যাত। আপনার অ্যাকাউন্টে সক্রিয় অপারেটর ভূমিকা নেই।",
    loginFailed: "সাইন ইন ব্যর্থ হয়েছে।",
    loginServerUnreachable: "প্রমাণীকরণ সার্ভারে সংযোগ করা যাচ্ছে না।",
    loginToggleTheme: "থিম পরিবর্তন করুন",
    resetEyebrow: "পাসওয়ার্ড পুনরুদ্ধার",
    resetTitle: "অপারেটর পাসওয়ার্ড রিসেট করুন",
    resetSubtitle: "পাসওয়ার্ড পুনরুদ্ধার লিঙ্ক পেতে আপনার অপারেটর ইমেইল লিখুন।",
    resetSendLink: "পুনরুদ্ধার লিঙ্ক পাঠান",
    resetSending: "পাঠানো হচ্ছে...",
    resetBackToLogin: "অপারেটর লগইনে ফিরে যান",
    resetSuccessDefault:
      "এই ইমেইলের জন্য কোনো অপারেটর অ্যাকাউন্ট থাকলে একটি পুনরুদ্ধার লিঙ্ক পাঠানো হয়েছে।",
    resetFailed: "পুনরুদ্ধার অনুরোধ ব্যর্থ হয়েছে।",
    resetServerUnreachable: "পুনরুদ্ধার সেবায় সংযোগ করা যাচ্ছে না।",

    modalConfirmTitle: "রিপোর্ট নিশ্চিত করুন",
    modalConfirmBody:
      "আপনি কি নিশ্চিতভাবে এই রিপোর্টটি নিশ্চিত ও যাচাই করতে চান? এটি যাচাইকৃত হিসেবে চিহ্নিত হবে এবং একটি সক্রিয় ঘটনা তৈরি করবে।",
    modalConfirmBtn: "নিশ্চিত ও যাচাই করুন",
    modalRejectTitle: "রিপোর্ট প্রত্যাখ্যান করুন",
    modalRejectBody:
      "এই রিপোর্টটি প্রত্যাখ্যান করলে তা প্রত্যাখ্যাত হিসেবে চিহ্নিত হবে। এটি অডিট ট্রেলে সংরক্ষিত থাকবে কিন্তু সক্রিয় ঘটনায় রূপান্তরিত হবে না।",
    modalRejectReasonLabel: "প্রত্যাখ্যানের কারণ (আবশ্যক)",
    modalRejectPlaceholder: "কেন এই রিপোর্টটি প্রত্যাখ্যান করা হচ্ছে?",
    modalRejectBtn: "রিপোর্ট প্রত্যাখ্যান করুন",
    modalEditTitle: "রিপোর্টের বিবরণ ও সম্পাদনা",
    modalEditIncidentType: "ঘটনার ধরন",
    modalEditResources: "প্রয়োজনীয় সম্পদ (কমা দিয়ে আলাদা)",
    modalEditAiTitle: "AI বিশ্লেষণ ও যাচাই",
    modalEditRetryAi: "AI বিশ্লেষণ পুনরায় চালান",
    modalEditRetryingAi: "পুনরায় চেষ্টা চলছে...",
    modalEditPriorityRule: "অগ্রাধিকার নিয়ম",
    modalEditExtractionEvidence: "নিষ্কাশন প্রমাণ",
    modalEditDupCandidates: "ডুপ্লিকেট প্রার্থী",
    modalEditRecsTitle: "সম্পদ পরামর্শ",
    modalEditSuggestionsOnly: "শুধুমাত্র পরামর্শ · স্বয়ংক্রিয় ডিসপ্যাচ নয়",
    modalEditPipelineAudit: "মাল্টি-এজেন্ট পাইপলাইন অডিট",
    modalEditAuditPassed: "অডিট উত্তীর্ণ",
    modalEditFlaggedReview: "পর্যালোচনার জন্য চিহ্নিত",
    modalEditAuditTrail: "অডিট ট্রেল",
    modalEditReqInfoTitle: "আরও তথ্যের অনুরোধ করুন",
    modalEditReqInfoPlaceholder: "রিপোর্টারের কাছ থেকে প্রয়োজনীয় ব্যাখ্যা / কারণ (কমপক্ষে ৩ অক্ষর)...",
    modalEditReqInfoBtn: "আরও তথ্য চান",
    modalEditSavedMsg: "পরিবর্তন সফলভাবে সংরক্ষিত হয়েছে",
    modalEditSaveFailedMsg: "পরিবর্তন সংরক্ষণ ব্যর্থ হয়েছে",
    modalEditMarkedInfoMsg: "আরও তথ্য প্রয়োজন হিসেবে চিহ্নিত হয়েছে",
    modalNewTitle: "নতুন ঘটনার রিপোর্ট",
    modalNewTabAi: "AI একক রিপোর্ট",
    modalNewTabBulk: "বাল্ক AI আমদানি",
    modalNewTabManual: "ম্যানুয়াল এন্ট্রি",
    modalNewBulkLabel: "নাগরিক রিপোর্ট (প্রতি লাইনে একটি, সর্বোচ্চ ২৫)",
    modalNewBulkProcessing: "রিপোর্টগুলো স্বতন্ত্রভাবে প্রক্রিয়াকরণ হচ্ছে...",
    modalNewAiHint:
      "Gemini AI সার্ভার-সাইডে ভাষা, অবস্থান, সংখ্যা ও প্রমাণ নিষ্কাশন করবে; অনিশ্চিত হলে মানব যাচাইয়ের জন্য চিহ্নিত হবে।",
    modalNewAiLocationPlaceholder: "ঐচ্ছিক অবস্থান পাঠ্য (যেমন, পাটনা, বিহার)",
    modalNewManualLang: "ভাষা",
    modalNewSubmitAi: "বিশ্লেষণ ও জমা দিন",
    modalNewSubmitBulk: "বাল্ক রিপোর্ট প্রক্রিয়া করুন",
    modalNewProcessingAi: "Gemini AI দিয়ে প্রক্রিয়াকরণ হচ্ছে...",
    modalNewOriginalMessageLabel: "মূল বার্তা (নাগরিক রিপোর্ট)",
    modalNewOriginalMessagePlaceholder:
      "মূল বার্তা বাংলা, রোমানাইজড বাংলা, হিন্দি, রোমানাইজড হিন্দি, ইংরেজি বা মিশ্র ভাষায় লিখুন...",
    modalNewLocationLabel: "ঘটনার অবস্থান (ঐচ্ছিক — অপারেটর পর্যালোচনা পর্যন্ত যাচাইহীন থাকবে)",
    modalNewUseMyLocation: "আমার অবস্থান ব্যবহার করুন",
    modalNewPinOnMap: "মানচিত্রে পিন করুন",
    modalNewHideMapPin: "মানচিত্র পিন লুকান",

    pipeAgent1Name: "এজেন্ট ১ — এক্সট্র্যাক্টর",
    pipeAgent1Role: "Zod স্কিমা ও PII মাস্কিংসহ বহুভাষিক তথ্য নিষ্কাশন",
    pipeAgent2Name: "এজেন্ট ২ — প্রায়োরিটাইজার",
    pipeAgent2Role: "প্রমাণ-ভিত্তিক নির্ধারিত অগ্রাধিকার মূল্যায়ন",
    pipeAgent3Name: "এজেন্ট ৩ — ডিডিউপার",
    pipeAgent3Role: "সম্ভাব্য ডুপ্লিকেট মিল খোঁজা (অস্পষ্ট অবস্থান কখনও স্বয়ংক্রিয়ভাবে একত্রিত করে না)",
    pipeAgent4Name: "এজেন্ট ৪ — প্ল্যানার",
    pipeAgent4Role: "মজুদ স্বচ্ছতাসহ অ-স্বয়ংক্রিয় সম্পদ পরামর্শ",
    pipeAgent5Name: "এজেন্ট ৫ — অডিটর",
    pipeAgent5Role: "নিরাপত্তা, অসঙ্গতি, প্রম্পট-ইনজেকশন ও বিশ্বাসযোগ্যতা যাচাই",
    auditEventCreated: "তৈরি হয়েছে",
    auditEventConfirmed: "নিশ্চিত হয়েছে",
    auditEventEdited: "সম্পাদিত হয়েছে",
    auditEventRejected: "প্রত্যাখ্যাত হয়েছে",
    auditEventRequestedInfo: "তথ্য চাওয়া হয়েছে",
    auditEventDuplicateDecided: "ডুপ্লিকেট সিদ্ধান্ত",
    auditEventResourceDecided: "সম্পদ সিদ্ধান্ত",
    auditEventPriorityChanged: "অগ্রাধিকার পরিবর্তিত",
    auditEventAiAnalyzed: "AI বিশ্লেষিত",
    simMapHeading: "সিমুলেটেড যাচাইকৃত মানচিত্র",
    simMapPlotted: "চিহ্নিত",
    simKindReport: "রিপোর্ট",
    simKindPriority: "অগ্রাধিকার",
    simKindDuplicate: "ডুপ্লিকেট",
    simKindResource: "সম্পদ",
    simKindVerified: "যাচাইকৃত",

    roleOperator: "অপারেটর",
    roleAdmin: "অ্যাডমিন",
    langEnglish: "ইংরেজি",
    langHindi: "হিন্দি",
    langRomanizedHindi: "রোমানাইজড হিন্দি",
    langBengali: "বাংলা",
    langRomanizedBengali: "রোমানাইজড বাংলা",
    langMixed: "মিশ্র",
    voiceSelectLanguageLabel: "ভয়েস শনাক্তকরণ ভাষা",
    mapZoomIn: "জুম ইন",
    mapZoomOut: "জুম আউট"
  }
};

export function translateRole(t: UiTranslations, role?: string | null): string {
  switch ((role || "").toLowerCase()) {
    case "admin":
      return t.roleAdmin;
    case "operator":
    default:
      return t.roleOperator;
  }
}

export function translatePriority(t: UiTranslations, priority: string): string {
  switch (priority) {
    case "critical":
      return t.priorityCritical;
    case "high":
      return t.priorityHigh;
    case "medium":
      return t.priorityMedium;
    case "low":
      return t.priorityLow;
    default:
      return priority;
  }
}

export function translateReportStatus(t: UiTranslations, status: string): string {
  switch (status) {
    case "awaiting_verification":
      return t.statusAwaitingVerification;
    case "needs_more_info":
      return t.statusNeedsMoreInfo;
    case "verified":
      return t.statusVerified;
    case "rejected":
      return t.statusRejected;
    default:
      return status.replace(/_/g, " ");
  }
}

export function translateIncidentStatus(t: UiTranslations, status: string): string {
  switch (status) {
    case "active":
      return t.incidentStatusActive;
    case "in_progress":
      return t.incidentStatusInProgress;
    case "resolved":
      return t.incidentStatusResolved;
    default:
      return status.replace(/_/g, " ");
  }
}

export function translateLocationStatus(t: UiTranslations, status?: string | null): string {
  switch (status) {
    case "verified":
      return t.locationVerified;
    case "rejected":
      return t.locationRejected;
    case "unverified":
    default:
      return t.locationUnverified;
  }
}
