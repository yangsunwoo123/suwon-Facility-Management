/**
 * 보조 기능 · 이미지 → 문서 추출 (OCR + 구조화)
 * 종이 신고서·손글씨 메모·대관 신청서·참가자 명단·학생증 사진을 찍으면
 * Gemini 멀티모달이 글자를 읽고 앱 입력 필드에 맞게 구조화한다.
 * 사진 없이 텍스트만으로는 할 수 없는 작업이므로 AI 미연결이면 null 을 돌려주고 UI 가 안내한다.
 */
import { BUILDINGS } from '../data/campus';
import type { DepartmentId, IssueCategory, Priority } from '../data/types';
import { aiAvailable, aiModelName, generateJson } from './gemini';

const CATEGORIES: IssueCategory[] = ['시설파손', '전기/전력', '수도/위생', '청결/미화', '안전위험', '기타'];
const DEPARTMENTS: DepartmentId[] = ['env', 'elec', 'fire', 'general'];
const PRIORITIES: Priority[] = ['low', 'medium', 'high'];

function pick<T extends string>(v: unknown, list: readonly T[], fallback: T): T {
  return (typeof v === 'string' && (list as readonly string[]).includes(v)) ? (v as T) : fallback;
}
function str(v: unknown): string { return typeof v === 'string' ? v.trim() : ''; }

/** 문서에 적힌 건물명(별칭·일부 표기 포함)을 캠퍼스 건물 ID 로 매칭 */
export function matchBuildingId(name: string): string | undefined {
  const n = name.replace(/\s/g, '');
  if (!n) return undefined;
  const exact = BUILDINGS.find(b => b.name.replace(/\s/g, '') === n);
  if (exact) return exact.id;
  const partial = BUILDINGS.find(b => {
    const bn = b.name.replace(/\s/g, '');
    return bn.includes(n) || n.includes(bn) || (n.length >= 3 && bn.includes(n.slice(0, 3)));
  });
  return partial?.id;
}

/* ───────────────── 1. 종이 신고서 / 메모 → 시설 신고 ───────────────── */
export interface ExtractedReport {
  title: string;
  description: string;
  category: IssueCategory;
  department: DepartmentId;
  priority: Priority;
  buildingName: string;
  buildingId?: string;
  floor?: string;
  location?: string;
  reporter?: string;
  /** 사진에서 읽은 원문 */
  rawText: string;
  confidence: number;
  model: string;
}

export async function extractReportFromImage(imageDataUrl: string): Promise<ExtractedReport | null> {
  if (!aiAvailable()) return null;
  try {
    const raw = await generateJson<Record<string, unknown>>({
      prompt: [
        '이 사진은 대학 시설 문제를 적은 종이 신고서, 손글씨 메모, 또는 메신저 캡처입니다. 글자를 모두 읽어 rawText에 넣고, 시설 신고 양식에 맞게 구조화하세요.',
        `캠퍼스 건물 목록: ${BUILDINGS.map(b => b.name).join(', ')}. buildingName은 이 목록 중 가장 가까운 이름으로 쓰고, 없으면 빈 문자열.`,
        'department: env=환경관리팀(건물 내부 일반시설), elec=전기팀, fire=소방팀, general=일반관리팀(야외·도로·계단).',
        '사진에 없는 정보는 추측하지 말고 빈 문자열로 두세요. 글자를 읽을 수 없으면 confidence를 0.2 이하로.',
      ].join('\n'),
      imageDataUrl,
      schema: {
        type: 'OBJECT',
        properties: {
          rawText: { type: 'STRING' },
          title: { type: 'STRING', description: '20자 이내 신고 제목' },
          description: { type: 'STRING', description: '문서 내용을 정리한 2~4문장' },
          category: { type: 'STRING', enum: CATEGORIES },
          department: { type: 'STRING', enum: DEPARTMENTS },
          priority: { type: 'STRING', enum: PRIORITIES },
          buildingName: { type: 'STRING' },
          floor: { type: 'STRING', description: '예) 3층' },
          location: { type: 'STRING', description: '세부 위치' },
          reporter: { type: 'STRING', description: '문서에 적힌 신고자 이름' },
          confidence: { type: 'NUMBER' },
        },
        required: ['rawText', 'title', 'description', 'category', 'department', 'priority', 'buildingName', 'confidence'],
      },
      temperature: 0.1,
    });
    if (!raw) return null;
    const buildingName = str(raw.buildingName);
    return {
      title: str(raw.title).slice(0, 40),
      description: str(raw.description),
      category: pick(raw.category, CATEGORIES, '기타'),
      department: pick(raw.department, DEPARTMENTS, 'env'),
      priority: pick(raw.priority, PRIORITIES, 'medium'),
      buildingName,
      buildingId: matchBuildingId(buildingName),
      floor: str(raw.floor) || undefined,
      location: str(raw.location) || undefined,
      reporter: str(raw.reporter) || undefined,
      rawText: str(raw.rawText),
      confidence: Math.max(0, Math.min(1, Number(raw.confidence) || 0)),
      model: aiModelName(),
    };
  } catch (e) {
    console.warn('[ai] 신고서 사진 추출 실패', e);
    return null;
  }
}

/* ───────────────── 2. 종이 대관 신청서 → 대관 신청 ───────────────── */
export interface ExtractedParticipant { name: string; id: string }

export interface ExtractedRentalForm {
  facilityHint: string;
  teamName: string;
  phone: string;
  /** YYYY-MM-DD */
  rentalDate: string;
  /** HH:MM */
  startTime: string;
  endTime: string;
  eventName: string;
  reason: string;
  department: string;
  participantCount: number | null;
  notes: string;
  participants: ExtractedParticipant[];
  rawText: string;
  confidence: number;
  model: string;
}

const PARTICIPANT_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: { name: { type: 'STRING' }, id: { type: 'STRING', description: '학번 또는 포털 아이디. 예) sw2024001' } },
    required: ['name', 'id'],
  },
};

function cleanParticipants(v: unknown): ExtractedParticipant[] {
  if (!Array.isArray(v)) return [];
  return v
    .map(p => ({ name: str((p as Record<string, unknown>)?.name), id: str((p as Record<string, unknown>)?.id).replace(/\s/g, '') }))
    .filter(p => p.name || p.id)
    .slice(0, 40);
}

export async function extractRentalFormFromImage(imageDataUrl: string): Promise<ExtractedRentalForm | null> {
  if (!aiAvailable()) return null;
  try {
    const raw = await generateJson<Record<string, unknown>>({
      prompt: [
        '이 사진은 대학 체육시설(풋살장·테니스장) 대관 신청서 또는 관련 메모입니다. 글자를 모두 읽어 rawText에 넣고 신청서 필드로 구조화하세요.',
        '날짜는 YYYY-MM-DD, 시간은 24시간 HH:MM 으로. 연도가 없으면 올해(' + new Date().getFullYear() + ')로. 없는 정보는 빈 문자열, participantCount는 모르면 null.',
        'participants: 문서에 적힌 참가자 이름·학번(아이디) 목록.',
      ].join('\n'),
      imageDataUrl,
      schema: {
        type: 'OBJECT',
        properties: {
          rawText: { type: 'STRING' },
          facilityHint: { type: 'STRING', description: '문서에 적힌 시설명. 예) 풋살장, 대운동장, 테니스장' },
          teamName: { type: 'STRING' }, phone: { type: 'STRING' },
          rentalDate: { type: 'STRING' }, startTime: { type: 'STRING' }, endTime: { type: 'STRING' },
          eventName: { type: 'STRING' }, reason: { type: 'STRING' }, department: { type: 'STRING' },
          participantCount: { type: 'INTEGER', nullable: true },
          notes: { type: 'STRING' },
          participants: PARTICIPANT_SCHEMA,
          confidence: { type: 'NUMBER' },
        },
        required: ['rawText', 'facilityHint', 'teamName', 'phone', 'rentalDate', 'startTime', 'endTime', 'eventName', 'reason', 'department', 'notes', 'participants', 'confidence'],
      },
      temperature: 0.1,
    });
    if (!raw) return null;
    const count = Number(raw.participantCount);
    return {
      facilityHint: str(raw.facilityHint),
      teamName: str(raw.teamName),
      phone: str(raw.phone),
      rentalDate: str(raw.rentalDate).match(/^\d{4}-\d{2}-\d{2}$/) ? str(raw.rentalDate) : '',
      startTime: str(raw.startTime).match(/^\d{2}:\d{2}$/) ? str(raw.startTime) : '',
      endTime: str(raw.endTime).match(/^\d{2}:\d{2}$/) ? str(raw.endTime) : '',
      eventName: str(raw.eventName),
      reason: str(raw.reason),
      department: str(raw.department),
      participantCount: Number.isFinite(count) && count > 0 ? Math.round(count) : null,
      notes: str(raw.notes),
      participants: cleanParticipants(raw.participants),
      rawText: str(raw.rawText),
      confidence: Math.max(0, Math.min(1, Number(raw.confidence) || 0)),
      model: aiModelName(),
    };
  } catch (e) {
    console.warn('[ai] 대관 신청서 사진 추출 실패', e);
    return null;
  }
}

/* ───────────────── 3. 참가자 명단 / 학생증 → 참가자 목록 ───────────────── */
export async function extractParticipantsFromImage(imageDataUrl: string): Promise<{ participants: ExtractedParticipant[]; rawText: string; model: string } | null> {
  if (!aiAvailable()) return null;
  try {
    const raw = await generateJson<{ rawText: string; participants: unknown }>({
      prompt: [
        '이 사진은 참가자 명단(손글씨·인쇄·메신저 캡처) 또는 학생증입니다. 글자를 모두 읽어 rawText에 넣고, 이름과 학번(또는 포털 아이디)을 짝지어 participants로 추출하세요.',
        '학번·아이디는 공백 없이, 읽히지 않는 글자는 빈 문자열로. 학생증 1장이면 1명만.',
      ].join('\n'),
      imageDataUrl,
      schema: {
        type: 'OBJECT',
        properties: { rawText: { type: 'STRING' }, participants: PARTICIPANT_SCHEMA },
        required: ['rawText', 'participants'],
      },
      temperature: 0.1,
    });
    if (!raw) return null;
    return { participants: cleanParticipants(raw.participants), rawText: str(raw.rawText), model: aiModelName() };
  } catch (e) {
    console.warn('[ai] 참가자 명단 추출 실패', e);
    return null;
  }
}

/* ───────────────── 4. 단순 OCR ───────────────── */
export async function ocrText(imageDataUrl: string): Promise<string | null> {
  if (!aiAvailable()) return null;
  try {
    const raw = await generateJson<{ text: string }>({
      prompt: '이미지의 모든 글자를 읽어 줄바꿈을 유지한 순수 텍스트로 옮기세요. 해석·요약 없이 원문 그대로.',
      imageDataUrl,
      schema: { type: 'OBJECT', properties: { text: { type: 'STRING' } }, required: ['text'] },
      temperature: 0,
    });
    return raw?.text?.trim() || null;
  } catch {
    return null;
  }
}
