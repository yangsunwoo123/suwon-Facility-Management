import { useState } from 'react';
import { Megaphone } from 'lucide-react';
import { EmptyState, TopBar } from '../../components/ui';
import type { Announcement } from '../../data/types';
import { NoticeCard } from './components';

export default function NoticesScreen({ announcements }: { announcements: Announcement[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const sorted = [...announcements].sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  return (
    <div className="app-container pb-28 min-h-screen">
      <TopBar large title="공지사항" subtitle={`${announcements.length}건`} />
      <div className="px-4 pt-3 space-y-2.5">
        {sorted.length === 0 ? (
          <EmptyState icon={<Megaphone size={28} />} title="게시된 공지가 없어요" desc="시설관리팀의 새 소식이 올라오면 여기에 표시돼요" />
        ) : (
          sorted.map((a, i) => (
            <NoticeCard key={a.id} a={a} expanded={openId === a.id} onClick={() => setOpenId(id => (id === a.id ? null : a.id))} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }} />
          ))
        )}
      </div>
    </div>
  );
}
