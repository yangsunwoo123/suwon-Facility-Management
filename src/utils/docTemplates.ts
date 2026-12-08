import { ZONES } from '../data/campus';
import type { IssueReport } from '../data/types';

/** 공문 본문 편집 필드 (AI 초안 또는 관리자 직접 입력). 비우면 기본 템플릿 문장을 사용 */
export interface GongmunFields {
  subject: string;
  /** 줄바꿈으로 구분된 본문 항목. "1. " 같은 번호는 자동 제거 후 다시 매김 */
  body: string;
  actions: string[];
  deadlineDays: number;
  /** 수신 부서명 (기본: 구역 환경관리팀) */
  recipient?: string;
}

/** HTML 이스케이프. 문서 데이터는 다른 기기(클라우드)에서 올 수 있으므로 모든 삽입 값에 적용한다 */
export function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
}

function bodyItems(body: string): string[] {
  return body
    .split(/\n+/)
    .map(l => l.replace(/^\s*(\d+[.)]|[-•·])\s*/, '').trim())
    .filter(Boolean);
}

export function buildGongmunHtml(
  report: IssueReport,
  managerTitle: string,
  managerName: string,
  fields?: GongmunFields,
): string {
  const now = new Date();
  const today = fmtDate(now);
  const zone = ZONES.find(z => z.id === report.zone);
  const priorityLabel = report.priority === 'high' ? '긴급' : report.priority === 'medium' ? '보통' : '낮음';
  const recipient = fields?.recipient?.trim() || `수원대학교 환경관리과 ${zone?.adminName ?? ''}`;
  const subject = fields?.subject?.trim() || `${report.title} 시설보수 요청`;

  const detailBlock = `
          <strong>보수 요청 내용</strong><br>
          &nbsp;&nbsp;- 위 &nbsp;치: ${esc(report.buildingName)}${report.location ? ' ' + esc(report.location) : ''}<br>
          &nbsp;&nbsp;- 문제유형: ${esc(report.category)}<br>
          &nbsp;&nbsp;- 신고일자: ${new Date(report.reportedAt).toLocaleDateString('ko-KR')}<br>
          &nbsp;&nbsp;- 우선순위: ${priorityLabel}<br>
          &nbsp;&nbsp;- 상세내용: ${esc(report.description || '별첨 참고')}`;

  let bodyHtml: string;
  if (fields) {
    const items = bodyItems(fields.body);
    const deadlineDays = Math.min(365, Math.max(0, Math.floor(Number(fields.deadlineDays)) || 0));
    const deadline = new Date(now.getTime() + deadlineDays * 86_400_000);
    const actions = fields.actions.map(a => a.trim()).filter(Boolean);
    bodyHtml = `
      <ol>
        ${items.map(t => `<li>${esc(t)}</li>`).join('\n        ')}
        <li>${detailBlock}
        </li>
        ${actions.length ? `<li>
          <strong>요청 조치사항</strong><br>
          ${actions.map((a, i) => `&nbsp;&nbsp;${['가', '나', '다', '라', '마', '바'][i] ?? i + 1}. ${esc(a)}`).join('<br>\n          ')}
        </li>` : ''}
        <li><strong>조치 기한</strong>: 시행일로부터 ${deadlineDays}일 이내 (${fmtDate(deadline)}까지)</li>
      </ol>`;
  } else {
    bodyHtml = `
      <ol>
        <li>귀 과의 노고에 감사드립니다.</li>
        <li>아래와 같이 시설보수를 요청하오니 조치하여 주시기 바랍니다.</li>
        <li>${detailBlock}
        </li>
        <li>상기 사항에 대한 신속한 처리를 부탁드립니다.</li>
      </ol>`;
  }

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: '맑은 고딕', 'Malgun Gothic', sans-serif; font-size: 11pt; color: #000; background: #fff; }
  .page { width: 210mm; min-height: 297mm; padding: 25mm 20mm 20mm 30mm; position: relative; }
  .vertical-title { writing-mode: vertical-rl; text-orientation: upright; font-size: 22pt; font-weight: 900; letter-spacing: 4px; color: #003670; position: absolute; left: 5mm; top: 25mm; }
  .doc-title { text-align: center; font-size: 20pt; font-weight: 900; margin-bottom: 8mm; letter-spacing: 2px; }
  .stamp-grid { float: right; border: 1px solid #000; border-collapse: collapse; margin-bottom: 6mm; }
  .stamp-grid td { border: 1px solid #000; width: 28mm; height: 20mm; text-align: center; vertical-align: middle; font-size: 9pt; }
  .stamp-grid .sh { background: #f0f0f0; font-weight: bold; height: 10mm; }
  .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 8mm; clear: both; }
  .meta-table td { border: 1px solid #000; padding: 5px 10px; font-size: 10.5pt; vertical-align: top; }
  .meta-table .lbl { background: #f0f0f0; font-weight: bold; width: 100px; text-align: center; }
  .body-title { font-size: 13pt; font-weight: 900; margin: 6mm 0 4mm 0; text-align: center; text-decoration: underline; }
  .body-content { line-height: 2.2; font-size: 11pt; }
  .body-content ol { padding-left: 20px; }
  .body-content li { margin-bottom: 2mm; }
  .seal-area { margin-top: 10mm; text-align: right; font-size: 11pt; line-height: 2; }
  .seal-box { display: inline-block; width: 25mm; height: 25mm; border: 2px solid #cc0000; border-radius: 50%; line-height: 25mm; text-align: center; font-size: 9pt; color: #cc0000; font-weight: bold; margin-left: 5mm; vertical-align: middle; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style>
</head>
<body>
<div class="page">
  <div class="vertical-title">수원대학교</div>
  <div style="margin-left: 18mm;">
    <div class="doc-title">시 설 보 수 공 문</div>
    <table class="stamp-grid">
      <tr><td class="sh">담당</td><td class="sh">팀장</td><td class="sh">학과장</td></tr>
      <tr><td></td><td></td><td></td></tr>
    </table>
    <table class="meta-table">
      <tr>
        <td class="lbl">문서번호</td><td>${esc(report.id)}-${new Date().getFullYear()}</td>
        <td class="lbl">시행일자</td><td>${today}</td>
      </tr>
      <tr><td class="lbl">수 신</td><td colspan="3">${esc(recipient)}</td></tr>
      <tr><td class="lbl">발 신</td><td colspan="3">${esc(managerTitle)} (${esc(managerName)})</td></tr>
      <tr><td class="lbl">제 목</td><td colspan="3">${esc(subject)}</td></tr>
    </table>
    <div class="body-title">- 아 래 -</div>
    <div class="body-content">${bodyHtml}
    </div>
    <div class="seal-area">
      ${today}<br>
      수원대학교 ${esc(managerTitle)}<br>
      담당자: ${esc(managerName)} <span class="seal-box">직인</span>
    </div>
  </div>
</div>
</body>
</html>`;
}

/** 시설보수신청서 편집 필드 (AI 초안 또는 관리자 직접 입력). 비우면 신고 내용을 그대로 사용 */
export interface FormFields {
  title: string;
  description: string;
  requestedWork: string[];
  note: string;
  contact?: string;
}

export function buildFormHtml(
  report: IssueReport,
  managerTitle: string,
  managerName: string,
  fields?: FormFields,
): string {
  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
  const title = fields?.title?.trim() || report.title;
  const description = fields?.description?.trim() || report.description || '';
  const work = (fields?.requestedWork ?? []).map(w => w.trim()).filter(Boolean);
  const note = fields?.note?.trim() ?? '';
  const contact = fields?.contact?.trim() ?? '';
  const nl = (s: string) => esc(s).replace(/\n/g, '<br>');
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: '맑은 고딕', 'Malgun Gothic', sans-serif; font-size: 11pt; color: #000; background: #fff; }
  .page { width: 210mm; min-height: 297mm; padding: 20mm; }
  h1 { text-align: center; font-size: 18pt; font-weight: 900; letter-spacing: 3px; margin-bottom: 8mm; border-top: 3px solid #000; border-bottom: 3px solid #000; padding: 4mm 0; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 5mm; }
  td { border: 1px solid #000; padding: 5px 8px; font-size: 10.5pt; vertical-align: middle; }
  .lbl { background: #f0f0f0; font-weight: bold; width: 110px; text-align: center; }
  .section-title { font-size: 12pt; font-weight: 900; margin: 6mm 0 3mm 0; }
  .sign-table td { height: 30mm; vertical-align: bottom; text-align: center; font-size: 10pt; padding-bottom: 4px; }
  .sign-table .sh { background: #f0f0f0; font-weight: bold; height: auto; padding: 5px; }
  .notice { margin-top: 4mm; font-size: 9pt; color: #555; line-height: 1.8; border: 1px solid #ccc; padding: 4mm; background: #fafafa; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style>
</head>
<body>
<div class="page">
  <h1>시 설 보 수 신 청 서</h1>
  <div class="section-title">■ 신청 기본 정보</div>
  <table>
    <tr><td class="lbl">신청일자</td><td>${today}</td><td class="lbl">문서번호</td><td>${esc(report.id)}</td></tr>
    <tr><td class="lbl">신청부서</td><td colspan="3">${esc(managerTitle)}</td></tr>
    <tr><td class="lbl">신청담당자</td><td>${esc(managerName)}</td><td class="lbl">연락처</td><td>${esc(contact)}</td></tr>
  </table>
  <div class="section-title">■ 보수 요청 내용</div>
  <table>
    <tr><td class="lbl">보수 건명</td><td colspan="3">${esc(title)}</td></tr>
    <tr><td class="lbl">보수 위치</td><td>${esc(report.buildingName)}</td><td class="lbl">세부 위치</td><td>${esc(report.location || '-')}</td></tr>
    <tr><td class="lbl">문제 유형</td><td>${esc(report.category)}</td><td class="lbl">우선순위</td><td>${report.priority === 'high' ? '긴급' : report.priority === 'medium' ? '보통' : '낮음'}</td></tr>
    <tr><td class="lbl">최초 신고일</td><td>${new Date(report.reportedAt).toLocaleDateString('ko-KR')}</td><td class="lbl">신고자</td><td>${esc(report.reportedBy)}</td></tr>
    <tr><td class="lbl">상세 내용</td><td colspan="3" style="height:${work.length || note ? 28 : 40}mm;vertical-align:top;padding:6px;line-height:1.7;">${nl(description)}</td></tr>${work.length ? `
    <tr><td class="lbl">요청 작업</td><td colspan="3" style="vertical-align:top;padding:6px;line-height:1.7;">${work.map((w, i) => `${i + 1}. ${esc(w)}`).join('<br>')}</td></tr>` : ''}${note ? `
    <tr><td class="lbl">비고</td><td colspan="3" style="padding:6px;">${nl(note)}</td></tr>` : ''}
  </table>
  <div class="section-title">■ 서명란</div>
  <table class="sign-table">
    <tr>
      <td class="sh">신청자</td><td class="sh">중간관리자 확인</td>
      <td class="sh">환경관리팀 접수</td><td class="sh">처리 담당자</td>
    </tr>
    <tr><td></td><td>(인)</td><td></td><td></td></tr>
  </table>
  <div class="notice">
    ※ 작성 안내<br>
    1. 본 신청서는 시설보수 요청을 위한 공식 서류입니다.<br>
    2. 긴급한 경우 환경관리과에 직접 유선 연락 후 본 서류를 제출하세요.<br>
    3. 사진 자료가 있을 경우 별지로 첨부하시기 바랍니다.
  </div>
</div>
</body>
</html>`;
}

export function printDoc(html: string): void {
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => { win.print(); }, 400);
}

export function downloadDoc(html: string, filename: string): void {
  const blob = new Blob(
    [`<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>${html}</html>`],
    { type: 'application/msword' },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
