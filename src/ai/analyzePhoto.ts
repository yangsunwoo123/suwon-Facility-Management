/**
 * A-1 · 사진 1장 → 신고서 자동 작성
 *
 * analyzeReportPhoto(): Gemini 멀티모달로 제목/설명/분류/담당부서/긴급도를 뽑는다.
 * AI 미연결 시 classifyText()의 키워드 규칙으로 폴백해 confidence 를 낮게 돌려준다.
 */
import type { AiAnalysis, DepartmentId, IssueCategory, Priority } from '../data/types';
import { aiAvailable, aiModelName, generateJson } from './gemini';

const CATEGORIES: IssueCategory[] = ['시설파손', '전기/전력', '수도/위생', '청결/미화', '안전위험', '기타'];
const DEPARTMENTS: DepartmentId[] = ['env', 'elec', 'fire', 'general'];
const PRIORITIES: Priority[] = ['low', 'medium', 'high'];

export interface PhotoContext {
  buildingName?: string;
  floor?: string;
  location?: string;
  /** 사용자가 적은 한 줄 메모 (있으면 분석 정확도 ↑) */
  userNote?: string;
}

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING', description: '20자 이내 신고 제목. 위치+문제 형태. 예) 3층 복도 천장 누수' },
    description: { type: 'STRING', description: '2~3문장. 보이는 현상, 위험성, 필요한 조치 추정' },
    category: { type: 'STRING', enum: CATEGORIES },
    department: { type: 'STRING', enum: DEPARTMENTS, description: 'env=환경관리팀(건물 내부 일반시설), elec=전기팀, fire=소방팀(소화기·스프링클러·화재감지기·비상등), general=일반관리팀(도로·야외·계단·조경)' },
    priority: { type: 'STRING', enum: PRIORITIES, description: 'high=부상·화재·감전·침수 등 즉시 위험, medium=이용 불편·확산 가능, low=미관·경미' },
    confidence: { type: 'NUMBER', description: '0~1. 사진이 흐리거나 시설 문제가 아닌 것 같으면 낮게' },
    hazards: { type: 'ARRAY', items: { type: 'STRING' }, description: '감지된 위험요소 0~4개. 짧은 명사구' },
    isFacilityIssue: { type: 'BOOLEAN', description: '사진이 실제 시설 문제를 담고 있는가' },
  },
  required: ['title', 'description', 'category', 'department', 'priority', 'confidence', 'hazards', 'isFacilityIssue'],
};

interface RawResult {
  title: string; description: string; category: string; department: string; priority: string;
  confidence: number; hazards: string[]; isFacilityIssue: boolean;
}

function buildPrompt(ctx: PhotoContext): string {
  const where = [ctx.buildingName, ctx.floor, ctx.location].filter(Boolean).join(' ');
  return [
    '당신은 수원대학교 시설관리팀의 접수 담당자입니다. 학생이 보낸 사진 한 장을 보고 시설 신고서를 작성하세요.',
    where ? `촬영 위치 정보: ${where}` : '촬영 위치 정보는 없습니다. 사진만으로 판단하세요.',
    ctx.userNote ? `학생 메모: "${ctx.userNote}"` : '',
    '규칙:',
    '- 한국어, 존댓말 없이 간결한 보고체(예: "~됨", "~필요").',
    '- 제목은 위치가 있으면 위치를 앞에 둔다.',
    '- 소방시설(소화기, 소화전, 스프링클러, 화재감지기, 비상등, 방화문)은 department=fire, category=안전위험.',
    '- 전등, 콘센트, 배전반, 정전, 누전은 department=elec, category=전기/전력.',
    '- 야외 도로, 보도블록, 계단(외부), 가로등, 조경, 운동장은 department=general.',
    '- 그 외 건물 내부(문, 창문, 천장, 벽, 화장실, 책상, 엘리베이터)는 department=env.',
    '- 누수/침수는 category=수도/위생, 쓰레기/오염은 청결/미화.',
    '- 사진이 시설 문제가 아니면 isFacilityIssue=false, confidence<=0.3.',
  ].filter(Boolean).join('\n');
}

const pick = <T extends string>(v: string, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

export async function analyzeReportPhoto(imageDataUrl: string, ctx: PhotoContext = {}): Promise<AiAnalysis & { isFacilityIssue: boolean }> {
  if (aiAvailable()) {
    try {
      const raw = await generateJson<RawResult>({
        prompt: buildPrompt(ctx),
        imageDataUrl,
        schema: SCHEMA,
        temperature: 0.2,
      });
      if (raw) {
        return {
          title: raw.title?.slice(0, 40) || '시설 문제 신고',
          description: raw.description || '',
          category: pick(raw.category, CATEGORIES, '기타'),
          department: pick(raw.department, DEPARTMENTS, 'env'),
          priority: pick(raw.priority, PRIORITIES, 'medium'),
          confidence: Math.max(0, Math.min(1, Number(raw.confidence) || 0)),
          hazards: Array.isArray(raw.hazards) ? raw.hazards.slice(0, 4) : [],
          isFacilityIssue: raw.isFacilityIssue !== false,
          model: aiModelName(),
          analyzedAt: new Date().toISOString(),
        };
      }
    } catch (e) {
      console.warn('[ai] 사진 분석 실패 — 규칙 기반으로 폴백', e);
    }
  }
  // 폴백: 메모/위치 텍스트로만 추정
  const guess = classifyText(`${ctx.userNote ?? ''} ${ctx.location ?? ''}`);
  return {
    title: ctx.userNote?.slice(0, 30) || (ctx.location ? `${ctx.location} 시설 문제` : ''),
    description: ctx.userNote ?? '',
    category: guess.category,
    department: guess.department,
    priority: guess.priority,
    confidence: ctx.userNote ? 0.35 : 0,
    hazards: guess.hazards,
    isFacilityIssue: true,
    model: 'offline-heuristic',
    analyzedAt: new Date().toISOString(),
  };
}

// ── 규칙 기반 텍스트 분류 (오프라인 폴백 + 입력 중 실시간 제안) ───────────
const RULES: { re: RegExp; category: IssueCategory; department: DepartmentId; hazard?: string }[] = [
  { re: /소화기|소화전|스프링클러|화재|감지기|비상등|방화문|연기|탄 냄새/, category: '안전위험', department: 'fire', hazard: '소방시설 이상' },
  { re: /전등|형광등|LED|조명|콘센트|전기|정전|누전|배전|스파크|전선|플러그|깜빡/, category: '전기/전력', department: 'elec', hazard: '전기 설비 이상' },
  { re: /누수|물 ?새|침수|변기|세면대|수도|배수|하수|악취|막힘|물이/, category: '수도/위생', department: 'env', hazard: '누수·배수 문제' },
  { re: /쓰레기|오염|낙서|청소|곰팡이|먼지|지저분|더럽/, category: '청결/미화', department: 'env' },
  { re: /도로|보도블록|가로등|주차|운동장|조경|나무|잔디|외부 계단|야외|벤치|배수로/, category: '시설파손', department: 'general' },
  { re: /추락|낙하|붕괴|날카|깨진|유리|감전|위험|다칠|넘어|미끄/, category: '안전위험', department: 'env', hazard: '부상 위험' },
  { re: /파손|고장|부서|깨짐|균열|떨어|문|창문|천장|벽|엘리베이터|책상|의자|손잡이|타일|바닥/, category: '시설파손', department: 'env' },
];
const HIGH_RE = /화재|감전|추락|붕괴|침수|누전|스파크|연기|깨진 유리|부상|다쳤|위험/;
const LOW_RE = /낙서|미관|먼지|지저분|살짝|약간|조금/;

export function classifyText(text: string): { category: IssueCategory; department: DepartmentId; priority: Priority; hazards: string[] } {
  const t = text.trim();
  for (const rule of RULES) {
    if (rule.re.test(t)) {
      const priority: Priority = HIGH_RE.test(t) ? 'high' : LOW_RE.test(t) ? 'low' : 'medium';
      return { category: rule.category, department: rule.department, priority, hazards: rule.hazard ? [rule.hazard] : [] };
    }
  }
  return { category: '기타', department: 'env', priority: 'medium', hazards: [] };
}

/** 카메라/갤러리 파일 → 가로 최대 1024px JPEG data URL (localStorage/업로드 용량 절약) */
export async function compressImage(file: File, maxSide = 1024, quality = 0.78): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = reject;
      fr.readAsDataURL(file);
    });
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', quality);
}
