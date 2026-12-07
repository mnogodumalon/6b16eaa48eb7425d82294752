import { useMemo, useState } from 'react';
import { differenceInYears, parseISO } from 'date-fns';
import { IconAlertTriangle, IconPlus, IconTent, IconDroplet, IconPill, IconUsers, IconUserPlus } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import type { EnrichedKinder } from '@/types/enriched';
import { appLabel, tx } from '@/i18n';
import { countOf } from '@/config/plan';
import { useClock, gruss, namen } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { Button } from '@/components/ui/button';
import { ChartWidget, type ChartRow, type ChartSegment } from '@/components/widgets/ChartWidget';
import { ZeltlagerAnmeldungQr } from '@/components/widgets/JoinQr';

type KidFilter = 'all' | 'allergie' | 'nichtschwimmer';

const hasAllergy = (k: EnrichedKinder) => !!k.fields.allergien_medikamente?.trim();
const isNonSwimmer = (k: EnrichedKinder) => !k.fields.schwimmer;

// Wishes: Anmeldungen/Kinder overview, Kinder je Wunschgruppe, Allergien, Nichtschwimmer, T-Shirt-Größen.
// Composition: no urgent hero unless no Zeltgruppen exist; split grid, StatStrip KPIs, primary = Kinderliste
// (no widget covers a filterable people list), aside = Wunschgruppen chart (filter), T-Shirt chart, Zeltgruppen list.
export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { zeltgruppen, anmeldungen, kinder } = data;
  const crud = useEntityCrud(data);
  const enrichedKinder = crud.enriched.kinder;
  const clock = useClock();
  const [filter, setFilter] = useState<KidFilter>('all');
  const [sel, setSel] = useState<ChartSegment<EnrichedKinder> | null>(null);
  const [showAll, setShowAll] = useState(false);

  const rows = useMemo<ChartRow<EnrichedKinder>[]>(
    () => enrichedKinder.map(k => ({ id: `kinder:${k.record_id}`, data: k })),
    [enrichedKinder],
  );

  const allergie = enrichedKinder.filter(hasAllergy);
  const nichtschwimmer = enrichedKinder.filter(isNonSwimmer);

  const visible = useMemo(() => {
    const base = filter === 'allergie' ? allergie : filter === 'nichtschwimmer' ? nichtschwimmer : enrichedKinder;
    const bySel = base.filter(k => !sel || sel.test({ id: `kinder:${k.record_id}`, data: k }));
    return [...bySel].sort((a, b) =>
      (a.fields.kind_nachname ?? '').localeCompare(b.fields.kind_nachname ?? '') ||
      (a.fields.kind_vorname ?? '').localeCompare(b.fields.kind_vorname ?? ''));
  }, [filter, sel, enrichedKinder, allergie, nichtschwimmer]);

  const shown = showAll ? visible : visible.slice(0, 10);

  const kidsOf = (gid: string) => enrichedKinder.filter(k => k.fields.wunschgruppe?.endsWith(gid)).length;

  const nameOf = (k: EnrichedKinder) => `${k.fields.kind_vorname ?? ''} ${k.fields.kind_nachname ?? ''}`.trim();

  const context = (() => {
    if (kinder.length === 0) return tx('Noch keine Anmeldungen — sobald Eltern den Link nutzen, erscheinen die Kinder hier.');
    if (nichtschwimmer.length > 0) {
      const n = namen(nichtschwimmer.map(k => k.fields.kind_vorname ?? ''));
      return nichtschwimmer.length === 1
        ? tx`${n} ist Nichtschwimmer — bitte im Lager beachten.`
        : tx`${n} sind Nichtschwimmer — bitte im Lager beachten.`;
    }
    const n = namen(allergie.map(k => k.fields.kind_vorname ?? ''));
    return allergie.length > 0
      ? tx`Alle Kinder sind Schwimmer — Allergien bei ${n}.`
      : tx`Alle Kinder sind Schwimmer, keine Allergien gemeldet.`;
  })();

  const toggle = (f: KidFilter) => setFilter(cur => (cur === f ? 'all' : f));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{context}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <a href="#/intents/kinder-anmelden">
              <IconUserPlus size={16} className="shrink-0" />
              {tx('Kinder anmelden')}
            </a>
          </Button>
          {crud.zeltgruppen.canWrite && (
            <Button variant="outline" onClick={() => crud.zeltgruppen.openCreate({})}>
              <IconPlus size={16} className="shrink-0" />
              {tx('Zeltgruppe anlegen')}
            </Button>
          )}
        </div>
      </div>

      <DashboardGrid
        variant="split"
        hero={zeltgruppen.length === 0 && crud.zeltgruppen.canWrite ? (
          <HeroBanner
            icon={<IconAlertTriangle size={18} />}
            action={{ label: tx('Erste Zeltgruppe anlegen'), onClick: () => crud.zeltgruppen.openCreate({}) }}
          >
            {tx('Es gibt noch keine Zeltgruppen — lege Füchse, Eulen, Biber und Dachse an, bevor die Anmeldung startet.')}
          </HeroBanner>
        ) : undefined}
        kpis={
          <StatStrip>
            <StatStripItem
              title={appLabel('anmeldungen')}
              value={anmeldungen.length}
              icon={<IconUsers size={18} className="text-muted-foreground" />}
            />
            <StatStripItem
              title={appLabel('kinder')}
              value={kinder.length}
              icon={<IconTent size={18} className="text-muted-foreground" />}
              onClick={() => setFilter('all')}
              active={filter === 'all'}
            />
            <StatStripItem
              title={tx('Mit Allergien / Medikamenten')}
              value={allergie.length}
              icon={<IconPill size={18} className="text-muted-foreground" />}
              tone={allergie.length > 0 ? 'warning' : 'default'}
              onClick={() => toggle('allergie')}
              active={filter === 'allergie'}
            />
            <StatStripItem
              title={tx('Nichtschwimmer')}
              value={nichtschwimmer.length}
              icon={<IconDroplet size={18} className="text-muted-foreground" />}
              tone={nichtschwimmer.length > 0 ? 'warning' : 'default'}
              onClick={() => toggle('nichtschwimmer')}
              active={filter === 'nichtschwimmer'}
            />
          </StatStrip>
        }
        aside={
          <>
            <ChartWidget<EnrichedKinder>
              title={tx('Kinder je Wunschgruppe')}
              rows={rows}
              dimension={{ kind: 'category', accessor: r => r.data.wunschgruppeName || null, label: tx('Wunschgruppe') }}
              interaction={{ mode: 'filter', selectedKey: sel?.key ?? null, onSelect: setSel }}
            />
            <ChartWidget<EnrichedKinder>
              title={tx('T-Shirt-Größen für die Bestellung')}
              rows={rows}
              dimension={{ kind: 'category', accessor: r => r.data.fields.tshirt_groesse, label: tx('Größe') }}
            />
            <WorkList
              title={appLabel('zeltgruppen')}
              items={zeltgruppen.map(g => {
                const n = kidsOf(g.record_id);
                return {
                  id: g.record_id,
                  title: g.fields.gruppenname ?? '—',
                  secondLine: <span className="text-muted-foreground">{countOf('kinder', n, appLabel('kinder'))}</span>,
                };
              })}
              onItemClick={id => { const g = zeltgruppen.find(x => x.record_id === id); if (g) crud.zeltgruppen.openDetail(g); }}
              empty={{
                text: tx('Noch keine Zeltgruppen angelegt.'),
                action: crud.zeltgruppen.canWrite ? { label: tx('Zeltgruppe anlegen'), onClick: () => crud.zeltgruppen.openCreate({}) } : undefined,
              }}
            />
            <div className="rounded-[27px] bg-card p-5 shadow-lg overflow-hidden">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">{tx('Link zur Anmeldung')}</h3>
              <ZeltlagerAnmeldungQr size={160} />
            </div>
          </>
        }
        primary={
          <div className="rounded-[27px] bg-card p-5 shadow-lg overflow-hidden">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {appLabel('kinder')} · {visible.length}
                {sel ? ` · ${sel.label}` : ''}
              </h2>
            </div>
            {visible.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {kinder.length === 0 ? tx('Noch keine Kinder angemeldet.') : tx('Keine Kinder für diesen Filter.')}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {shown.map(k => {
                  const age = k.fields.geburtsdatum ? differenceInYears(clock, parseISO(k.fields.geburtsdatum)) : null;
                  return (
                    <li key={k.record_id}>
                      <button
                        type="button"
                        onClick={() => crud.kinder.openDetail(k)}
                        className="flex w-full min-w-0 items-center gap-3 py-3 text-left hover:bg-muted/50"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{nameOf(k)}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {[age !== null ? tx`${age} Jahre` : null, k.wunschgruppeName, k.anmeldungName].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs font-medium">
                          {k.fields.tshirt_groesse && <span className="text-muted-foreground">{k.fields.tshirt_groesse.label}</span>}
                          {isNonSwimmer(k) && <span className="text-amber-600">{tx('Nichtschwimmer')}</span>}
                          {hasAllergy(k) && <span className="text-amber-600">{tx('Allergie')}</span>}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {visible.length > 10 && (
              <Button variant="ghost" className="mt-2 w-full" onClick={() => setShowAll(v => !v)}>
                {showAll ? tx('Weniger anzeigen') : tx`Alle ${visible.length} anzeigen`}
              </Button>
            )}
          </div>
        }
      />
      {crud.surfaces}
    </div>
  );
}
