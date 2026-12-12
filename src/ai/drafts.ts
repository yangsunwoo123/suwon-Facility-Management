/**
 * 보조 기능 · AI 문서/문구 초안 모음
 * 앱 안에서 사람이 직접 타이핑하던 글(검토 의견·반려 사유·답변·처리 메모·공지·신청서·제재 사유·점검 브리핑)을
 * Gemini 가 초안으로 써 주고, 미연결이면 규칙 기반 템플릿을 돌려준다.
 * 모든 결과는 "초안"이며 사용자가 검토·수정한 뒤 사용한다.
 */
import type { BuildingRisk, IssueReport, IssueStatus, PenaltyReason, SportsApplication } from '../data/types';
import { aiAvailable, aiModelName, generateJson } from './gemini';
import { lexicalScore } from './duplicates';

/** Gemini 모델명 또는 'offline-template' */
export type DraftModel = string;
export const OFFLINE_TEMPLATE = 'offline-template';
const DEPT_NAME = { env: '환경관리팀', elec: '전기팀', fire: '소방팀', general: '일반관리팀' } as const;
const PRIORITY_KO = { low: '낮음', medium: '보통', high: '긴급' } as const;
const RISK_KO: Record<string, string> = { low: '낮음', mid: '주의', moderate: '주의', medium: '주의', high: '높음', critical: '매우 높음' };

function place(r: IssueReport): string {
  return `${r.buildingName}${r.floor ? ` ${r.floor}` : ''}${r.location ? ` ${r.location}` : ''}`;
}

function reportContext(r: IssueReport): string {
  return [
    `신고 ID: ${r.id} / 접수일: ${r.reportedAt.slice(0, 10)} / 접수 경로: ${r.source ?? 'manual'}`,
    `장소: ${place(r)} / 분류: ${r.category} / 담당: ${DEPT_NAME[r.department]} / 긴급도: ${PRIORITY_KO[r.priority]}`,
    `제목: ${r.title}`,
    `내용: ${r.description || '(설명 없음)'}`,
    r.imageUrl ? '사진: 첨부됨' : '사진: 없음',
    r.aiAnalysis ? `AI 사진 분석: 확신도 ${Math.round(r.aiAnalysis.confidence * 100)}%${r.aiAnalysis.hazards.length ? `, 위험요소 ${r.aiAnalysis.hazards.join(', ')}` : ''}` : '',
    r.duplicateCount ? `동일 문제 추가 신고 ${r.duplicateCount}건` : '',
  ].filter(Boolean).join('\n');
}

async function ask<T>(prompt: string, schema: Record<string, unknown>, temperature = 0.35): Promise<T | null> {
  if (!aiAvailable()) return null;
  try {
    return await generateJson<T>({
      prompt,
      schema,
      temperature,
      systemInstruction: '당신은 수원대학교 시설관리팀의 문서 작성 보조원입니다. 항상 한국어, 정중한 격식체(~합니다/~바랍니다)로 간결하게 씁니다. 주어진 정보에 없는 사실을 지어내지 않습니다.',
    });
  } catch {
    return null;
  }
}

/* ────────────────────────────────────────────────────────────────
 * 1. 중간관리자 1차 검토 의견
 * ──────────────────────────────────────────────────────────────── */
export interface ReviewOpinion {
  recommendation: 'approve' | 'reject' | 'check';
  /** 판단 근거 2~4개 */
  reasons: string[];
  /** 반려 추천이면 신고자에게 보낼 사유 초안, 그 외에는 담당 관리자에게 넘길 메모 */
  suggestedNote: string;
  /** 같은 건물의 비슷한 미완료 신고 ID */
  similarIds: string[];
  model: DraftModel;
}

function reviewFallback(r: IssueReport, all: IssueReport[]): ReviewOpinion {
  const reasons: string[] = [];
  let score = 0;
  const descLen = r.description.trim().length;
  if (descLen >= 20) { reasons.push('신고 내용이 구체적으로 작성되어 있습니다'); score += 1; }
  else if (descLen === 0) { reasons.push('상세 설명이 없어 현장 확인이 필요합니다'); score -= 1; }
  else reasons.push('상세 설명이 짧습니다');
  if (r.imageUrl) { reasons.push('현장 사진이 첨부되어 있습니다'); score += 1; }
  else reasons.push('사진이 없어 상황 파악이 어렵습니다');
  if (r.location || r.floor) { reasons.push('세부 위치가 기재되어 있습니다'); score += 1; }
  else reasons.push('세부 위치가 비어 있습니다');
  if (r.aiAnalysis) {
    if (r.aiAnalysis.confidence >= 0.7) { reasons.push(`AI 사진 분석 확신도 ${Math.round(r.aiAnalysis.confidence * 100)}%`); score += 1; }
    if (r.aiAnalysis.hazards.length) { reasons.push(`위험요소 감지: ${r.aiAnalysis.hazards.join(', ')}`); score += 1; }
  }
  const similarIds = all
    .filter(o => o.id !== r.id && o.buildingId === r.buildingId && o.status !== '완료')
    .map(o => ({ id: o.id, s: lexicalScore({ title: r.title, description: r.description, category: r.category, buildingId: r.buildingId, location: r.location }, o) }))
    .filter(x => x.s >= 0.45)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map(x => x.id);
  if (similarIds.length) reasons.push(`비슷한 미완료 신고 ${similarIds.length}건 (${similarIds.join(', ')})`);

  const recommendation: ReviewOpinion['recommendation'] = similarIds.length ? 'check' : score >= 2 ? 'approve' : score <= 0 ? 'reject' : 'check';
  const suggestedNote = recommendation === 'reject'
    ? `신고해 주셔서 감사합니다. 접수된 내용만으로는 ${!r.imageUrl ? '현장 상황' : '세부 위치'} 확인이 어려워 반려합니다. 사진과 상세 위치를 포함해 다시 신고해 주시기 바랍니다.`
    : recommendation === 'check'
      ? (similarIds.length ? `기존 신고(${similarIds[0]})와 동일 사안인지 확인 후 처리 바랍니다.` : '현장 확인 후 승인 여부를 결정해 주세요.')
      : `${place(r)} ${r.category} 사안으로 ${DEPT_NAME[r.department]} 처리가 필요합니다. 우선 처리 바랍니다.`;
  return { recommendation, reasons: reasons.slice(0, 4), suggestedNote, similarIds, model: OFFLINE_TEMPLATE };
}

export async function reviewReport(r: IssueReport, all: IssueReport[]): Promise<ReviewOpinion> {
  const fb = reviewFallback(r, all);
  const similar = all
    .filter(o => o.id !== r.id && o.buildingId === r.buildingId && o.status !== '완료')
    .slice(0, 8)
    .map(o => `- ${o.id} [${o.status}] ${o.title}: ${o.description.slice(0, 60)}`);
  const d = await ask<Omit<ReviewOpinion, 'model'>>(
    [
      '구역 중간관리자의 1차 검토를 돕습니다. 아래 시설 신고를 보고 승인(approve)/반려(reject)/현장확인 필요(check) 중 하나를 추천하고 근거를 2~4개 적으세요.',
      '승인 기준: 시설 문제가 맞고 위치·내용이 처리 가능할 만큼 구체적. 반려 기준: 시설 문제가 아님, 정보 부족, 명백한 중복.',
      'suggestedNote: reject이면 신고자에게 보낼 정중한 반려 사유 1~2문장, 그 외에는 담당 관리자에게 넘길 처리 메모 1문장.',
      'similarIds: 같은 건물의 기존 신고 중 동일 사안으로 보이는 ID만 (없으면 빈 배열).',
      '',
      reportContext(r),
      similar.length ? `\n같은 건물의 미완료 신고:\n${similar.join('\n')}` : '',
    ].join('\n'),
    {
      type: 'OBJECT',
      properties: {
        recommendation: { type: 'STRING', enum: ['approve', 'reject', 'check'] },
        reasons: { type: 'ARRAY', items: { type: 'STRING' } },
        suggestedNote: { type: 'STRING' },
        similarIds: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['recommendation', 'reasons', 'suggestedNote', 'similarIds'],
    },
    0.2,
  );
  if (!d || !['approve', 'reject', 'check'].includes(d.recommendation)) return fb;
  const known = new Set(all.map(o => o.id));
  return {
    recommendation: d.recommendation,
    reasons: (d.reasons ?? []).filter(Boolean).slice(0, 4),
    suggestedNote: d.suggestedNote || fb.suggestedNote,
    similarIds: (d.similarIds ?? []).filter(id => known.has(id)),
    model: aiModelName(),
  };
}

/* ────────────────────────────────────────────────────────────────
 * 2. 반려 사유 (중간관리자 → 신고자)
 * ──────────────────────────────────────────────────────────────── */
export interface TextDraft { text: string; model: DraftModel }

export async function draftRejectReason(r: IssueReport, hint?: string): Promise<TextDraft> {
  const h = hint?.trim();
  const fallback = h
    ? `신고해 주셔서 감사합니다. 검토 결과 "${h}" 사유로 이번 신고는 반려되었습니다. 추가 정보가 있으면 다시 신고해 주시기 바랍니다.`
    : `신고해 주셔서 감사합니다. 검토 결과 ${place(r)} 관련 신고는 현재 처리 대상에 해당하지 않아 반려되었습니다. 문의 사항은 ${DEPT_NAME[r.department]}으로 연락 바랍니다.`;
  const d = await ask<{ text: string }>(
    [
      '시설 신고를 반려하면서 신고자(학생·교직원)에게 보여줄 반려 사유를 2~3문장으로 작성하세요. 감사 인사 → 반려 이유 → 다음 행동 안내 순서. 비난하지 말고 정중하게.',
      h ? `반려 핵심 사유(관리자 메모): ${h}` : '반려 핵심 사유는 신고 내용을 보고 가장 타당한 것으로 추정하세요.',
      '',
      reportContext(r),
    ].join('\n'),
    { type: 'OBJECT', properties: { text: { type: 'STRING' } }, required: ['text'] },
  );
  return d?.text ? { text: d.text.trim(), model: aiModelName() } : { text: fallback, model: OFFLINE_TEMPLATE };
}

/* ────────────────────────────────────────────────────────────────
 * 3. 관리자 답변 메시지 / 처리 메모
 * ──────────────────────────────────────────────────────────────── */
export type ReplyIntent = 'ack' | 'progress' | 'done' | 'hold';
export const REPLY_INTENTS: { id: ReplyIntent; label: string }[] = [
  { id: 'ack', label: '접수 안내' }, { id: 'progress', label: '진행 상황' }, { id: 'done', label: '완료 안내' }, { id: 'hold', label: '지연 양해' },
];

function replyFallback(r: IssueReport, intent: ReplyIntent, note?: string): string {
  const n = note?.trim();
  const dept = DEPT_NAME[r.department];
  switch (intent) {
    case 'ack': return `${r.title} 신고가 ${dept}에 접수되었습니다. ${r.priority === 'high' ? '긴급 사안으로 우선 처리하겠습니다.' : '현장 확인 후 처리 일정을 안내드리겠습니다.'}${n ? ` ${n}` : ''}`;
    case 'progress': return `${place(r)} 현장 확인을 완료했으며 ${n || '보수 작업을 진행 중입니다'}. 완료되면 다시 안내드리겠습니다.`;
    case 'done': return `${r.title} 건이 처리 완료되었습니다.${n ? ` ${n}` : ''} 같은 문제가 다시 발생하면 다시 신고해 주시기 바랍니다. 감사합니다.`;
    case 'hold': return `${r.title} 건은 ${n || '부품 수급 및 업체 일정 조율'} 관계로 처리가 지연되고 있습니다. 양해 부탁드리며 진행 상황은 다시 안내드리겠습니다.`;
  }
}

export async function draftReply(r: IssueReport, intent: ReplyIntent, note?: string): Promise<TextDraft> {
  const label = REPLY_INTENTS.find(i => i.id === intent)?.label ?? intent;
  const d = await ask<{ text: string }>(
    [
      `시설관리 담당자가 신고자에게 보내는 짧은 답변 메시지를 작성하세요. 목적: ${label}. 2~3문장, 존댓말, 메신저 말풍선에 들어갈 길이.`,
      note?.trim() ? `담당자 메모(반드시 반영): ${note.trim()}` : '',
      `현재 처리 상태: ${r.status}`,
      '',
      reportContext(r),
    ].filter(Boolean).join('\n'),
    { type: 'OBJECT', properties: { text: { type: 'STRING' } }, required: ['text'] },
    0.5,
  );
  return d?.text ? { text: d.text.trim(), model: aiModelName() } : { text: replyFallback(r, intent, note), model: OFFLINE_TEMPLATE };
}

/** 완료/보류 전환 시 남기는 처리 메모 */
export function draftCompletionNote(r: IssueReport, status: IssueStatus, hint?: string): Promise<TextDraft> {
  return draftReply(r, status === '완료' ? 'done' : 'hold', hint);
}

/* ────────────────────────────────────────────────────────────────
 * 4. 공지사항 (요점 → 제목 + 본문)
 * ──────────────────────────────────────────────────────────────── */
export interface AnnouncementDraft { title: string; content: string; model: DraftModel }

function announcementFallback(points: string, report?: IssueReport): AnnouncementDraft {
  const lines = points.split(/\n|,|·/).map(s => s.trim()).filter(Boolean);
  if (report) {
    return {
      title: `${report.buildingName} ${report.category} 조치 안내`,
      content: `${place(report)}에서 접수된 "${report.title}" 관련 조치를 진행합니다.\n${lines.length ? lines.map(l => `- ${l}`).join('\n') + '\n' : ''}작업 중 해당 구역 이용에 불편이 있을 수 있으니 양해 바랍니다.\n문의: ${DEPT_NAME[report.department]}`,
      model: OFFLINE_TEMPLATE,
    };
  }
  return {
    title: (lines[0] ?? '시설 안내').slice(0, 40),
    content: `${lines.length ? lines.map(l => `- ${l}`).join('\n') : points}\n\n이용에 참고하시기 바라며, 문의 사항은 시설관리팀으로 연락 바랍니다.`,
    model: OFFLINE_TEMPLATE,
  };
}

export async function draftAnnouncement(points: string, report?: IssueReport): Promise<AnnouncementDraft> {
  const fb = announcementFallback(points, report);
  const d = await ask<{ title: string; content: string }>(
    [
      '학생·교직원 앱 홈에 노출될 대학 시설 공지사항을 작성하세요. title은 25자 이내(날짜·장소가 있으면 포함), content는 3~6줄. 핵심(무엇·언제·어디·영향·문의)을 빠짐없이, 과장 없이.',
      points.trim() ? `관리자가 적은 요점:\n${points.trim()}` : '요점이 비어 있으면 신고 내용으로 점검/보수 안내 공지를 쓰세요.',
      report ? `\n관련 신고:\n${reportContext(report)}` : '',
    ].filter(Boolean).join('\n'),
    { type: 'OBJECT', properties: { title: { type: 'STRING' }, content: { type: 'STRING' } }, required: ['title', 'content'] },
    0.4,
  );
  return d?.title && d.content ? { title: d.title.trim().slice(0, 60), content: d.content.trim(), model: aiModelName() } : fb;
}

/* ────────────────────────────────────────────────────────────────
 * 5. 시설보수신청서 필드
 * ──────────────────────────────────────────────────────────────── */
export interface RepairFormDraft {
  /** 보수 건명 */
  title: string;
  /** 상세 내용(현상·원인 추정·요청 작업) */
  description: string;
  /** 요청 작업 항목 */
  requestedWork: string[];
  /** 비고 (안전조치·접근통제 등) */
  note: string;
  model: DraftModel;
}

function repairFallback(r: IssueReport): RepairFormDraft {
  return {
    title: `${r.buildingName} ${r.title}`,
    description: `[현상] ${r.description || r.title}\n[위치] ${place(r)}\n[접수] ${r.reportedAt.slice(0, 10)} · ${r.reportedBy}${r.aiAnalysis?.hazards.length ? `\n[위험요소] ${r.aiAnalysis.hazards.join(', ')}` : ''}`,
    requestedWork: ['현장 확인 및 원인 파악', `${r.category} 관련 보수·교체 작업`, '작업 후 기능 점검 및 결과 회신'],
    note: r.priority === 'high' ? '긴급 — 작업 전 이용자 접근 통제 및 안전 표지 설치 요망' : '보수 일정 확정 시 사전 공지 요망',
    model: OFFLINE_TEMPLATE,
  };
}

export async function draftRepairForm(r: IssueReport): Promise<RepairFormDraft> {
  const fb = repairFallback(r);
  const d = await ask<Omit<RepairFormDraft, 'model'>>(
    [
      '대학 "시설보수신청서" 양식의 빈칸을 채웁니다. title=보수 건명(20자 내외), description=상세 내용(현상/추정 원인/요청 작업을 줄바꿈으로 3~5줄, 신고 내용에 없는 사실은 "확인 필요"로 표기), requestedWork=요청 작업 2~4개, note=비고(안전조치·접근 통제 등 1문장).',
      '',
      reportContext(r),
    ].join('\n'),
    {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' }, description: { type: 'STRING' },
        requestedWork: { type: 'ARRAY', items: { type: 'STRING' } }, note: { type: 'STRING' },
      },
      required: ['title', 'description', 'requestedWork', 'note'],
    },
  );
  return d?.title ? { ...fb, ...d, requestedWork: (d.requestedWork ?? []).filter(Boolean).length ? (d.requestedWork ?? []).filter(Boolean) : fb.requestedWork, note: d.note ?? fb.note, description: d.description ?? fb.description, model: aiModelName() } : fb;
}

/* ────────────────────────────────────────────────────────────────
 * 6. 체육시설 대관 신청서 도우미
 * ──────────────────────────────────────────────────────────────── */
export interface RentalDraft { eventName: string; reason: string; participantNotes: string; model: DraftModel }

/** 글자 수 제한을 넘기면 단어(공백) 경계에서 자른다 — 단어 중간에서 끊기지 않게 */
const cutAtWord = (text: string, max: number) => {
  const t = text.trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max);
  const sp = head.lastIndexOf(' ');
  return (sp > max / 2 ? head.slice(0, sp) : head).trim();
};

export async function draftRentalApplication(input: { facilityName: string; teamName?: string; department?: string; count?: number; hint?: string }): Promise<RentalDraft> {
  const team = input.teamName?.trim() || input.department?.trim() || '학생 단체';
  const sport = input.facilityName.includes('테니스') ? '테니스' : '풋살';
  const hint = input.hint?.trim();
  const fb: RentalDraft = {
    eventName: hint ? cutAtWord(hint, 24) : `${team} ${sport} 친선 경기`,
    reason: `${team} 구성원의 체력 증진과 친목 도모를 위한 ${sport} 활동입니다. ${hint ? `${hint}. ` : ''}사용 후 시설을 정리·반납하겠습니다.`,
    participantNotes: input.count ? `총 ${input.count}명 참가 예정 (명단 별도 기재)` : '참가자 명단 별도 기재',
    model: OFFLINE_TEMPLATE,
  };
  const d = await ask<Omit<RentalDraft, 'model'>>(
    [
      '대학 체육시설 대관 신청서의 행사명(eventName, 20자 이내), 신청 사유(reason, 2~3문장, 목적·안전·반납 약속 포함), 참가자/비고(participantNotes, 1~2줄)를 작성하세요.',
      `시설: ${input.facilityName}`,
      input.teamName ? `단체명: ${input.teamName}` : '',
      input.department ? `소속: ${input.department}` : '',
      input.count ? `참가 인원: ${input.count}명` : '',
      hint ? `신청자 메모: ${hint}` : '',
    ].filter(Boolean).join('\n'),
    { type: 'OBJECT', properties: { eventName: { type: 'STRING' }, reason: { type: 'STRING' }, participantNotes: { type: 'STRING' } }, required: ['eventName', 'reason', 'participantNotes'] },
    0.5,
  );
  return d?.eventName ? { ...fb, ...d, reason: d.reason ?? fb.reason, participantNotes: d.participantNotes ?? fb.participantNotes, model: aiModelName() } : fb;
}

/* ────────────────────────────────────────────────────────────────
 * 7. 대관 제재 상세 사유
 * ──────────────────────────────────────────────────────────────── */
export async function draftPenaltyDetail(app: SportsApplication, reason: PenaltyReason, hint?: string): Promise<TextDraft> {
  const h = hint?.trim();
  const base: Record<PenaltyReason, string> = {
    '예약 후 미이용': `${app.rentalDate} ${app.rentalStartTime}~${app.rentalEndTime} ${app.facilityName} 예약 후 사전 취소 없이 미이용`,
    '시설 훼손': `${app.rentalDate} ${app.facilityName} 사용 후 시설물 훼손 확인`,
    '시설 불결 사용': `${app.rentalDate} ${app.facilityName} 사용 후 쓰레기·장비 미정리 상태로 반납`,
    '규정 위반': `${app.rentalDate} ${app.facilityName} 이용 중 대관 규정 위반`,
    '기타': `${app.rentalDate} ${app.facilityName} 이용 관련`,
  };
  const fallback = `${base[reason]}${h ? ` — ${h}` : ''}. 누적 3회 시 이용정지 대상입니다.`;
  const d = await ask<{ text: string }>(
    [
      '체육시설 대관 제재 기록의 상세 사유를 1~2문장으로 작성하세요. 사실만 간결하게(일시·시설·확인된 사항), 신청자에게 표시되므로 정중하게.',
      `제재 사유 분류: ${reason}`,
      h ? `관리자 메모: ${h}` : '',
      `신청: ${app.facilityName} / ${app.rentalDate} ${app.rentalStartTime}~${app.rentalEndTime} / 단체 ${app.teamName} / 행사 ${app.eventName}`,
    ].filter(Boolean).join('\n'),
    { type: 'OBJECT', properties: { text: { type: 'STRING' } }, required: ['text'] },
  );
  return d?.text ? { text: d.text.trim(), model: aiModelName() } : { text: fallback, model: OFFLINE_TEMPLATE };
}

/* ────────────────────────────────────────────────────────────────
 * 8. 건물 점검 브리핑 (히트맵)
 * ──────────────────────────────────────────────────────────────── */
export interface BuildingBriefing { summary: string; actions: string[]; model: DraftModel }

export async function buildingBriefing(risk: BuildingRisk, reports: IssueReport[]): Promise<BuildingBriefing> {
  const open = reports.filter(r => r.buildingId === risk.buildingId && r.status !== '완료');
  const cats = Object.entries(risk.categories ?? {}).sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, 2).map(([k]) => k);
  const fb: BuildingBriefing = {
    summary: `${risk.buildingName}은(는) 미해결 ${risk.openCount}건(긴급 ${risk.highCount}건), 평균 ${Math.round(risk.avgAgeDays)}일 경과로 위험도 ${RISK_KO[risk.level] ?? risk.level} 단계입니다.${cats.length ? ` 주요 유형은 ${cats.join('·')}입니다.` : ''}`,
    actions: [
      risk.highCount > 0 ? `긴급 ${risk.highCount}건 우선 현장 확인` : '미해결 신고 순차 점검',
      cats[0] ? `${cats[0]} 반복 여부 확인 및 근본 원인 점검` : '구역 순찰 시 점검 항목에 포함',
      '점검 결과 공지 게시',
    ],
    model: OFFLINE_TEMPLATE,
  };
  const d = await ask<Omit<BuildingBriefing, 'model'>>(
    [
      '시설 관리자용 건물 점검 브리핑을 작성합니다. summary는 2문장(현재 상태·왜 위험한지), actions는 오늘 할 점검 행동 3개(구체적 장소·유형 포함).',
      `건물: ${risk.buildingName} (${risk.zone}구역) / 위험 점수 ${risk.score} (${risk.level}) / 미해결 ${risk.openCount} / 긴급 ${risk.highCount} / 평균 경과 ${Math.round(risk.avgAgeDays)}일 / 반복 ${risk.recurrence}`,
      `위험 요인: ${risk.reasons.join(' / ')}`,
      open.length ? `미해결 신고:\n${open.slice(0, 10).map(r => `- ${r.id} [${PRIORITY_KO[r.priority]}] ${r.title} (${r.category}, ${r.location ?? '위치 미상'}, ${r.reportedAt.slice(0, 10)})`).join('\n')}` : '',
    ].filter(Boolean).join('\n'),
    { type: 'OBJECT', properties: { summary: { type: 'STRING' }, actions: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['summary', 'actions'] },
  );
  return d?.summary ? { summary: d.summary, actions: (d.actions ?? []).filter(Boolean).slice(0, 4), model: aiModelName() } : fb;
}
