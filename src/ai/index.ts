export { aiAvailable, aiMode, aiModelName, aiProxyUrl } from './gemini';
export { analyzeReportPhoto, classifyText, compressImage, type PhotoContext } from './analyzePhoto';
export { findDuplicates, lexicalScore, type DuplicateMatch, type DuplicateCandidate } from './duplicates';
export { computeBuildingRisks, riskColor, riskLevel, RISK_LEVELS } from './risk';
export { generateWeeklyReport, computeWeeklyStats } from './weeklyReport';
export { draftGongmun, type GongmunDraft } from './gongmun';
export {
  reviewReport, draftRejectReason, draftReply, draftCompletionNote, draftAnnouncement, draftRepairForm,
  draftRentalApplication, draftPenaltyDetail, buildingBriefing, REPLY_INTENTS, OFFLINE_TEMPLATE,
  type ReviewOpinion, type TextDraft, type ReplyIntent, type AnnouncementDraft, type RepairFormDraft, type RentalDraft, type BuildingBriefing,
} from './drafts';
export { inspectReturnPhoto, inspectReturnSet, toDataUrl, type ReturnInspection, type InspectOptions, type ReturnSetResult } from './inspectReturnPhoto';
export {
  extractReportFromImage, extractRentalFormFromImage, extractParticipantsFromImage, ocrText, matchBuildingId,
  type ExtractedReport, type ExtractedRentalForm, type ExtractedParticipant,
} from './extractDocument';
