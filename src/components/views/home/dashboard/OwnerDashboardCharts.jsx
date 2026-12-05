import { Button } from '@heroui/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { FlatCard } from '@/components/ui';
import { OWNER_PLACEMENT_TYPES, OWNER_REVIEW_STATUSES, ownerInventoryPath } from '@/helpers/owner-dashboard.helpers';
import { getLocale } from '@/i18n/languages';

const REVIEW_COLORS = ['#d97706', '#0284c7', '#059669', '#ea580c', '#e11d48'];
const TYPE_COLORS = ['var(--color-accent)', '#0d9488', '#8b5cf6', '#d97706'];

export default function OwnerDashboardCharts({ data }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const number = new Intl.NumberFormat(getLocale(i18n.resolvedLanguage));
  const percent = new Intl.NumberFormat(getLocale(i18n.resolvedLanguage), { style: 'percent', maximumFractionDigits: 1 });
  let end = 0;
  const segments = OWNER_PLACEMENT_TYPES.map((key, index) => {
    const start = end;
    end += data.total ? data.types[key] / data.total * 100 : 0;
    return `${TYPE_COLORS[index]} ${start}% ${end}%`;
  });
  return <div className="grid min-w-0 gap-4 xl:grid-cols-2">
    <FlatCard className="min-w-0 space-y-4 p-5">
      <div><h2 className="text-lg font-semibold">{ t('ownerDashboard:reviewChart') }</h2>
        <p className="mt-1 text-sm text-muted">{ t('ownerDashboard:reviewChartHint') }</p></div>
      <ul className="space-y-2" aria-label={ t('ownerDashboard:reviewChart') }>
        { OWNER_REVIEW_STATUSES.map((key, index) => {
          const value = data.review[key];
          const share = data.total ? value / data.total : 0;
          const label = t(`placements:reviewStatuses.${key}`);
          return <li key={ key }>
            <Button variant="ghost" className="h-auto w-full flex-col items-stretch gap-2 px-2 py-2"
              isDisabled={ !value } aria-label={ t('ownerDashboard:chartAction', { label, count: number.format(value), percent: percent.format(share) }) }
              onPress={ () => navigate(ownerInventoryPath({ review_status: [key] })) }>
              <span className="flex w-full items-center justify-between gap-3 text-sm">
                <span>{ label }</span><span className="font-semibold tabular-nums">{ number.format(value) } <span className="font-normal text-muted">({ percent.format(share) })</span></span>
              </span>
              <span aria-hidden="true" className="block h-2 w-full overflow-hidden rounded-full bg-default">
                <span className="block h-full rounded-full" style={ { width: `${share * 100}%`, backgroundColor: REVIEW_COLORS[index] } } />
              </span>
            </Button>
          </li>;
        }) }
      </ul>
    </FlatCard>
    <FlatCard className="min-w-0 space-y-4 p-5">
      <div><h2 className="text-lg font-semibold">{ t('ownerDashboard:typeChart') }</h2>
        <p className="mt-1 text-sm text-muted">{ t('ownerDashboard:typeChartHint') }</p></div>
      <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
        <div aria-hidden="true" className="relative flex size-44 shrink-0 items-center justify-center rounded-full"
          style={ { background: data.total ? `conic-gradient(${segments.join(',')})` : 'var(--color-default)' } }>
          <div className="flex size-32 flex-col items-center justify-center rounded-full bg-surface">
            <strong className="text-3xl tabular-nums">{ number.format(data.total) }</strong>
            <span className="text-xs text-muted">{ t('ownerDashboard:placementsLabel') }</span>
          </div>
        </div>
        <ul className="w-full min-w-0 flex-1 space-y-2" aria-label={ t('ownerDashboard:typeChart') }>
          { OWNER_PLACEMENT_TYPES.map((key, index) => {
            const value = data.types[key];
            const share = data.total ? value / data.total : 0;
            const label = t(`placements:types.${key}`);
            return <li key={ key }><Button variant="ghost" className="h-auto w-full justify-between gap-3 whitespace-normal px-2 py-2 text-start"
              isDisabled={ !value } aria-label={ t('ownerDashboard:chartAction', { label, count: number.format(value), percent: percent.format(share) }) }
              onPress={ () => navigate(ownerInventoryPath({ type: [key] })) }>
              <span className="flex min-w-0 items-center gap-2"><span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={ { backgroundColor: TYPE_COLORS[index] } } />{ label }</span>
              <span className="shrink-0 font-semibold tabular-nums">{ number.format(value) } <span className="font-normal text-muted">({ percent.format(share) })</span></span>
            </Button></li>;
          }) }
        </ul>
      </div>
    </FlatCard>
  </div>;
}
