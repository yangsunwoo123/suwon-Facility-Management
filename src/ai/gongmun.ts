/**
 * 보조 기능 · AI 공문 초안
 * 관리자가 신고를 공문(협조요청/작업지시)으로 보낼 때 본문을 자동으로 쓴다.
 * AI 미연결이면 신고 내용을 조합한 템플릿 본문을 돌려준다.
 */
import type { IssueReport } from '../data/types';
import { aiAvailable, aiModelName, generateJson } from './gemini';

export interface GongmunDraft {
  subject: string;
  body: string;
  /** 요청 조치사항 2~4개 */
  actions: string[];
  deadlineDays: number;
  /** 실제 생성 주체. 'offline-template' 이면 규칙 기반 템플릿 */
  model: string;
}

const DEPT_NAME = { env: '환경관리팀', elec: '전기팀', fire: '소방팀', general: '일반관리팀' } as const;

function fallback(r: IssueReport): GongmunDraft {
  const urgent = r.priority === 'high';
  return {
    subject: `${r.buildingName} ${r.title} 관련 시설 ${urgent ? '긴급 ' : ''}조치 요청`,
    body: `1. 귀 부서의 노고에 감사드립니다.\n2. ${r.reportedAt.slice(0, 10)} 접수된 ${r.buildingName}${r.location ? ` ${r.location}` : ''} 시설 신고(${r.id}, 분류: ${r.category})와 관련하여 아래와 같이 조치를 요청합니다.\n3. 신고 내용: ${r.description || r.title}`,
    actions: [
      `${r.buildingName}${r.location ? ` ${r.location}` : ''} 현장 확인 및 원인 파악`,
      urgent ? '이용자 접근 통제 및 임시 안전조치' : '보수 일정 수립 및 통보',
      '조치 완료 후 결과 회신',
    ],
    deadlineDays: urgent ? 2 : 7,
    model: 'offline-template',
  };
}

export async function draftGongmun(r: IssueReport): Promise<GongmunDraft> {
  if (!aiAvailable()) return fallback(r);
  try {
    const d = await generateJson<GongmunDraft>({
      prompt: [
        '대학 시설관리 공문 초안을 작성합니다. 한국 공문서 관례(1. 2. 3. 항목, "~하여 주시기 바랍니다")를 따르되 간결하게.',
        `수신 부서: ${DEPT_NAME[r.department]}`,
        `신고 ID: ${r.id} / 접수일: ${r.reportedAt.slice(0, 10)} / 긴급도: ${r.priority}`,
        `장소: ${r.buildingName} ${r.location ?? ''} / 분류: ${r.category}`,
        `제목: ${r.title}`,
        `내용: ${r.description}`,
        r.aiAnalysis?.hazards.length ? `AI 감지 위험요소: ${r.aiAnalysis.hazards.join(', ')}` : '',
        'body는 3개 항목(인사, 경위, 요청) 각 1~2문장. actions는 2~4개. deadlineDays는 긴급 2, 보통 7, 낮음 14.',
      ].filter(Boolean).join('\n'),
      schema: {
        type: 'OBJECT',
        properties: {
          subject: { type: 'STRING' },
          body: { type: 'STRING' },
          actions: { type: 'ARRAY', items: { type: 'STRING' } },
          deadlineDays: { type: 'INTEGER' },
        },
        required: ['subject', 'body', 'actions', 'deadlineDays'],
      },
      temperature: 0.3,
    });
    return d?.subject ? { ...fallback(r), ...d, actions: (d.actions ?? []).filter(Boolean), model: aiModelName() } : fallback(r);
  } catch {
    return fallback(r);
  }
}
