import { useState } from 'react';
import { ChevronDown, Copy, KeyRound } from 'lucide-react';
import { toast } from '../../lib/notify';
import { ACCOUNT_GROUPS } from './data';

async function copyText(text: string, what: string) {
  try {
    if (!navigator.clipboard) throw new Error('clipboard unavailable');
    await navigator.clipboard.writeText(text);
    toast({ title: `${what} 복사됨`, body: text, tone: 'success', duration: 1800 });
  } catch {
    toast({ title: '복사할 수 없어요', body: `직접 입력하세요: ${text}`, tone: 'warning' });
  }
}

/** 접이식 데모 계정 표 (다크 글라스). 아이디·비밀번호를 탭하면 클립보드로 복사 */
export default function DemoAccounts() {
  const [open, setOpen] = useState(false);
  const total = ACCOUNT_GROUPS.reduce((n, g) => n + g.rows.length, 0);

  return (
    <div className="glass-ink rounded-xl3 overflow-hidden text-white">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        aria-controls="demo-accounts-panel"
        className="press w-full flex items-center gap-3 px-5 sm:px-6 py-5 text-left hover:bg-white/5"
      >
        <span className="w-12 h-12 rounded-leaf bg-white/10 text-white flex items-center justify-center shrink-0 ring-1 ring-white/15"><KeyRound size={20} /></span>
        <span className="flex-1 min-w-0">
          <span className="block display text-[18px] font-extrabold">데모 계정 {total}개</span>
          <span className="block text-[13px] text-white/60 mt-0.5">아이디를 탭하면 복사됩니다 · 비밀번호는 모두 1234</span>
        </span>
        <ChevronDown size={20} className={`text-white/60 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div id="demo-accounts-panel" className="border-t border-white/10 divide-y divide-white/10 animate-fade-in">
          {ACCOUNT_GROUPS.map(g => (
            <section key={g.key} className="px-4 sm:px-6 py-4">
              <header className="flex items-center gap-2 mb-2 px-1">
                <span className="w-2 h-2 rounded-full" style={{ background: g.color, boxShadow: `0 0 10px ${g.color}` }} />
                <h4 className="text-[13.5px] font-extrabold">{g.name}</h4>
                <code className="ml-auto text-[11.5px] font-bold text-white/55 bg-white/10 rounded-md px-1.5 py-0.5">{g.path}</code>
              </header>
              <table className="w-full table-fixed text-[13px] border-separate border-spacing-0">
                <thead className="sr-only"><tr><th>아이디</th><th>비밀번호</th><th>비고</th><th>복사</th></tr></thead>
                <tbody>
                  {g.rows.map(r => (
                    <tr key={r.id} className="group">
                      <td className="py-0.5 pr-2 w-[36%] sm:w-[28%]">
                        <button
                          type="button"
                          onClick={() => void copyText(r.id, '아이디')}
                          className="press w-full h-11 text-left font-mono font-bold text-white rounded-lg px-2 hover:bg-white/10 truncate"
                          title="아이디 복사"
                        >{r.id}</button>
                      </td>
                      <td className="py-0.5 pr-2 w-[24%] sm:w-[18%] font-mono text-[12px] sm:text-[13px] text-white/60 break-words leading-snug">{r.pw}</td>
                      <td className="py-0.5 text-white/60 text-[12px] sm:text-[13px] leading-snug">{r.note}</td>
                      <td className="py-0.5 w-11">
                        <button
                          type="button"
                          onClick={() => void copyText(r.id, '아이디')}
                          aria-label={`${r.id} 복사`}
                          className="press w-11 h-11 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10"
                        ><Copy size={15} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
