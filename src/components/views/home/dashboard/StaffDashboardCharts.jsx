import { Button } from '@heroui/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { FlatCard } from '@/components/ui';
import { STAFF_REVIEW_STATUSES, reviewHubPath } from '@/helpers/staff-dashboard.helpers';
import { getLocale } from '@/i18n/languages';

const COLORS = ['#d97706', '#0284c7', '#059669', '#ea580c', '#e11d48'];

export default function StaffDashboardCharts({ data, isAdmin, onRetry }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const number = new Intl.NumberFormat(getLocale(i18n.resolvedLanguage));
  const percent = new Intl.NumberFormat(getLocale(i18n.resolvedLanguage), { style: 'percent', maximumFractionDigits: 1 });
  const own = STAFF_REVIEW_STATUSES.map((key, index) => ({ key, label: t(`placements:reviewStatuses.${key}`),
    value: data.mineReview[key], color: COLORS[index], path: reviewHubPath({ status: key }) }));
  const bars = isAdmin ? STAFF_REVIEW_STATUSES.map((key, index) => ({ key,
    label: t(`placements:reviewStatuses.${key}`), value: data.globalReview?.[key] ?? 0, color: COLORS[index],
    path: reviewHubPath({ tab: 'reassign', status: key, onlyOrphaned: false }) })) : [
    { key: 'unassigned', value: data.unassigned, path: reviewHubPath({ tab: 'unassigned' }) },
    { key: 'minePending', value: data.minePending, path: reviewHubPath({ status: 'pending' }) },
    { key: 'mineReviewing', value: data.mineReviewing, path: reviewHubPath({ status: 'in_review' }) }
  ].map((item, index) => ({ ...item, label: t(`staffDashboard:metrics.${item.key}`), color: COLORS[index] }));
  const barTotal = bars.reduce((sum, item) => sum + item.value, 0);
  let end = 0;
  const segments = own.map(item => {
    const start = end;
    end += data.mineTotal ? item.value / data.mineTotal * 100 : 0;
    return `${item.color} ${start}% ${end}%`;
  });
  const actionLabel = (item, total) => t('staffDashboard:chartAction', {
    label: item.label, count: number.format(item.value), percent: percent.format(total ? item.value / total : 0)
  });
  const barTitle = t(isAdmin ? 'staffDashboard:globalChart' : 'staffDashboard:queueChart');
  return <div className="grid min-w-0 gap-4 xl:grid-cols-2">
    <FlatCard className="min-w-0 space-y-4 p-5">
      <div><h2 className="text-lg font-semibold">{ barTitle }</h2><p className="mt-1 text-sm text-muted">{ t(isAdmin ? 'staffDashboard:globalHint' : 'staffDashboard:queueHint') }</p></div>
      { data.globalError ? <div role="alert" className="space-y-2"><p className="text-sm text-danger">{ t('staffDashboard:globalError') }</p>
        <Button size="sm" variant="tertiary" onPress={ onRetry }>{ t('common:actions.retry') }</Button></div> : <>
        { !barTotal && <p className="text-sm text-muted">{ t('staffDashboard:noChartData') }</p> }
        <ul className="space-y-2" aria-label={ barTitle }>{ bars.map(item => <li key={ item.key }>
          <Button variant="ghost" className="h-auto w-full flex-col items-stretch gap-2 px-2 py-2" isDisabled={ !item.value }
            aria-label={ actionLabel(item, barTotal) } onPress={ () => navigate(item.path) }>
            <span className="flex w-full items-center justify-between gap-3 text-sm"><span>{ item.label }</span>
              <span className="font-semibold tabular-nums">{ number.format(item.value) } <span className="font-normal text-muted">({ percent.format(barTotal ? item.value / barTotal : 0) })</span></span></span>
            <span aria-hidden="true" className="block h-2 w-full overflow-hidden rounded-full bg-default"><span className="block h-full rounded-full"
              style={ { width: `${barTotal ? item.value / barTotal * 100 : 0}%`, backgroundColor: item.color } } /></span>
          </Button>
        </li>) }</ul>
      </> }
    </FlatCard>
    <FlatCard className="min-w-0 space-y-4 p-5">
      <div><h2 className="text-lg font-semibold">{ t('staffDashboard:mineChart') }</h2><p className="mt-1 text-sm text-muted">{ t('staffDashboard:mineChartHint') }</p></div>
      { !data.mineTotal && <p className="text-sm text-muted">{ t('staffDashboard:noAssignments') }</p> }
      <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
        <div aria-hidden="true" className="flex size-44 shrink-0 items-center justify-center rounded-full"
          style={ { background: data.mineTotal ? `conic-gradient(${segments.join(',')})` : 'var(--color-default)' } }>
          <div className="flex size-32 flex-col items-center justify-center rounded-full bg-surface"><strong className="text-3xl tabular-nums">{ number.format(data.mineTotal) }</strong>
            <span className="text-xs text-muted">{ t('staffDashboard:assignedLabel') }</span></div>
        </div>
        <ul className="w-full min-w-0 flex-1 space-y-1" aria-label={ t('staffDashboard:mineChart') }>{ own.map(item => <li key={ item.key }>
          <Button variant="ghost" className="h-auto w-full justify-between gap-3 whitespace-normal px-2 py-2 text-start" isDisabled={ !item.value }
            aria-label={ actionLabel(item, data.mineTotal) } onPress={ () => navigate(item.path) }>
            <span className="flex min-w-0 items-center gap-2"><span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={ { backgroundColor: item.color } } />{ item.label }</span>
            <span className="shrink-0 font-semibold tabular-nums">{ number.format(item.value) } <span className="font-normal text-muted">({ percent.format(data.mineTotal ? item.value / data.mineTotal : 0) })</span></span>
          </Button>
        </li>) }</ul>
      </div>
    </FlatCard>
  </div>;
}
