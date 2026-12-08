import { useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Card, ListRow, SectionTitle, TopBar } from '../../components/ui';
import { BUILDINGS } from '../../data/campus';
import type { Building, IssueReport } from '../../data/types';
import { BuildingSheet, CampusMap } from './components';
import { isActiveReport, zoneOf, zoneShort } from './utils';

export default function MapScreen({ reports, onOpenReport, onAiReport, onManualReport }: {
  reports: IssueReport[];
  onOpenReport: (r: IssueReport) => void;
  onAiReport: (buildingId: string) => void;
  onManualReport: (buildingId: string) => void;
}) {
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [sel, setSel] = useState<{ building: Building; reports: IssueReport[] } | null>(null);

  const active = useMemo(() => reports.filter(isActiveReport), [reports]);
  const ranked = useMemo(() => {
    const m = new Map<string, IssueReport[]>();
    active.forEach(r => m.set(r.buildingId, [...(m.get(r.buildingId) ?? []), r]));
    return BUILDINGS
      .filter(b => m.has(b.id) && (zoneFilter === 'ALL' || b.zone === zoneFilter))
      .map(b => ({ b, list: m.get(b.id)! }))
      .sort((a, c) => c.list.length - a.list.length);
  }, [active, zoneFilter]);

  return (
    <div className="app-container pb-28 min-h-screen">
      <TopBar large title="캠퍼스 지도" subtitle={`진행 중 신고 ${active.length}건 · 건물 ${new Set(active.map(r => r.buildingId)).size}곳`} />
      <div className="px-4 pt-3">
        <CampusMap reports={reports} zoneFilter={zoneFilter} onZoneFilter={setZoneFilter} onBuildingTap={(building, list) => setSel({ building, reports: list })} tall />
      </div>

      <section className="px-4 mt-6">
        <SectionTitle>{zoneFilter === 'ALL' ? '신고가 진행 중인 건물' : `${zoneShort(zoneFilter)} 진행 중인 건물`}</SectionTitle>
        {ranked.length === 0 ? (
          <Card className="text-center py-6"><p className="text-[13.5px] text-ink-3">진행 중인 신고가 없어요</p></Card>
        ) : (
          <Card padded={false} className="overflow-hidden divide-y divide-line">
            {ranked.map(({ b, list }, i) => {
              const z = zoneOf(b.zone)!;
              const high = list.filter(r => r.priority === 'high').length;
              return (
                <ListRow
                  key={b.id}
                  className="animate-fade-up"
                  onClick={() => setSel({ building: b, reports: list })}
                  leading={<span className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-[12px] font-extrabold" style={{ background: z.color, animationDelay: `${i * 30}ms` }}>{z.id}</span>}
                  title={b.name}
                  desc={`${zoneShort(b.zone)} · 진행 중 ${list.length}건${high ? ` · 긴급 ${high}건` : ''}`}
                  trailing={<span className="flex items-center gap-1 text-ink-4"><span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-danger text-white text-[11px] font-extrabold flex items-center justify-center">{list.length}</span><ChevronRight size={18} /></span>}
                />
              );
            })}
          </Card>
        )}
      </section>

      <BuildingSheet
        sel={sel}
        onClose={() => setSel(null)}
        onOpenReport={r => { setSel(null); onOpenReport(r); }}
        onAiReport={id => { setSel(null); onAiReport(id); }}
        onManualReport={id => { setSel(null); onManualReport(id); }}
      />
    </div>
  );
}
