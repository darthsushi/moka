import { useEffect, useRef, useState } from 'react';
import { Button, Chip, Skeleton } from '@heroui/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { FlatCard, Icon } from '@/components/ui';
import { useAuth } from '@/hooks/contexts';
import { dashboardService } from '@/services/dashboard.service';
import { reportsService } from '@/services/reports.service';
import { downloadInventoryReport } from '@/services/reports-download';
import { readReportConfiguration } from '@/helpers/reports.helpers';
import { ownerInventoryPath } from '@/helpers/owner-dashboard.helpers';
import { formatDate } from '@/i18n/formatters';
import { getLocale } from '@/i18n/languages';
import { translateError } from '@/i18n/errors';
import OwnerDashboardCharts from './OwnerDashboardCharts';

function MetricCard({ label, value, detail, icon, href, loading, number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return <FlatCard className="flex min-w-0 flex-col gap-4 p-5">
    <div className="flex items-start justify-between gap-3"><p className="font-medium">{ label }</p>
      <span aria-hidden="true" className="rounded-xl bg-accent-soft p-2 text-xl text-accent"><Icon name={ icon } /></span></div>
    { loading ? <Skeleton className="h-10 w-20 rounded-lg" aria-hidden="true" /> : <strong className="text-4xl tabular-nums">{ value === undefined ? '—' : number.format(value) }</strong> }
    <p className="min-h-10 text-sm text-muted">{ detail }</p>
    <Button variant="tertiary" size="sm" className="mt-auto w-fit" isDisabled={ loading || value === undefined }
      aria-label={ t('ownerDashboard:metricAction', { label }) } onPress={ () => navigate(href) }>{ t('ownerDashboard:viewPlacements') }</Button>
  </FlatCard>;
}

export default function OwnerDashboard() {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [exportState, setExportState] = useState(null);
  const exportInFlight = useRef(false);
  const number = new Intl.NumberFormat(getLocale(i18n.resolvedLanguage));
  const current = result?.userId === userId && result.attempt === attempt ? result : null;
  const loading = !current;
  const data = current?.data;
  const exporting = exportState?.userId === userId ? exportState : null;

  useEffect(() => {
    if (!userId || profile?.status !== 'active') return;
    const controller = new AbortController();
    Promise.allSettled([
      dashboardService.owner(userId, { signal: controller.signal }), reportsService.list(1, 5)
    ]).then(([summary, reports]) => {
      if (controller.signal.aborted) return;
      setResult({ userId, attempt, data: summary.status === 'fulfilled' ? summary.value : null,
        error: summary.status === 'rejected', reports: reports.status === 'fulfilled' ? reports.value.reports : [],
        reportsError: reports.status === 'rejected', updatedAt: new Date().toISOString() });
    });
    return () => controller.abort();
  }, [userId, profile?.status, attempt]);

  const exportReport = async report => {
    if (exportInFlight.current) return;
    exportInFlight.current = true;
    setExportState({ userId, id: report.id, name: report.name });
    try {
      await downloadInventoryReport({ name: report.name, filters: readReportConfiguration(report.configuration).filters,
        t: i18n.getFixedT(i18n.resolvedLanguage) });
      setExportState({ userId });
    } catch (error) { setExportState({ userId, error }); }
    finally { exportInFlight.current = false; }
  };

  if (profile?.status !== 'active') return <p role="alert" className="p-4 text-danger">{ t('ownerDashboard:activeOwnerRequired') }</p>;

  const cards = [
    { key: 'total', value: data?.total, detail: data ? t('ownerDashboard:totalHint', { count: data.faces }) : t('ownerDashboard:excludesWithdrawn'), icon: 'inventory', href: ownerInventoryPath() },
    { key: 'published', value: data?.published, detail: t('ownerDashboard:publishedHint'), icon: 'public', href: ownerInventoryPath({ visibility: ['public'], owner_status: ['active'], review_status: ['approved'] }) },
    { key: 'reviewing', value: data?.reviewing, detail: data ? t('ownerDashboard:reviewingHint', { pending: number.format(data.review.pending), reviewing: number.format(data.review.in_review) }) : t('ownerDashboard:reviewingDescription'), icon: 'schedule', href: '/inventory#reviewing' },
    { key: 'attention', value: data?.attention, detail: data ? t('ownerDashboard:attentionHint', { rejected: number.format(data.review.rejected), suspended: number.format(data.review.suspended) }) : t('ownerDashboard:attentionDescription'), icon: 'error', href: '/inventory#attention' }
  ];
  return <section className="w-full min-w-0 space-y-5 p-3 sm:p-5" aria-label={ t('ownerDashboard:title') }>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-semibold">{ t('ownerDashboard:title') }</h1><p className="mt-1 text-sm text-muted">{ t('ownerDashboard:subtitle') }</p></div>
      <div className="flex flex-wrap gap-2" aria-label={ t('ownerDashboard:quickActions') }>
        <Button onPress={ () => navigate('/placement-manager') }><Icon name="add" />{ t('ownerDashboard:newPlacement') }</Button>
        <Button variant="tertiary" onPress={ () => navigate('/inventory#all') }>{ t('ownerDashboard:inventory') }</Button>
        <Button variant="tertiary" onPress={ () => navigate('/reports/inventory') }>{ t('ownerDashboard:reports') }</Button>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
      <p>{ current ? t('ownerDashboard:updatedAt', { date: formatDate(current.updatedAt, i18n.resolvedLanguage) }) : t('ownerDashboard:loading') }</p>
      <Button size="sm" variant="ghost" isDisabled={ loading } onPress={ () => setAttempt(value => value + 1) }>{ t('ownerDashboard:refresh') }</Button>
    </div>
    { loading && <p role="status" className="text-sm text-muted">{ t('ownerDashboard:loading') }</p> }
    { current?.error && <FlatCard className="space-y-3 p-5" role="alert"><p className="text-danger">{ t('ownerDashboard:error') }</p>
      <Button variant="tertiary" onPress={ () => setAttempt(value => value + 1) }>{ t('common:actions.retry') }</Button></FlatCard> }
    <section className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label={ t('ownerDashboard:summary') } aria-busy={ loading }>
      { cards.map(({ key, ...card }) => <MetricCard key={ key } { ...card } label={ t(`ownerDashboard:metrics.${key}`) } loading={ loading } number={ number } />) }
    </section>
    { data && <>
      <FlatCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="font-semibold">{ t('ownerDashboard:availability') }</span>
          { ['active', 'paused'].map(key => <Button key={ key } size="sm" variant="ghost" onPress={ () => navigate(ownerInventoryPath({ owner_status: [key] })) }>
            { t(`placements:ownerStatuses.${key}`) }: { number.format(data.availability[key]) }</Button>) }
          <span className="text-muted">{ t('ownerDashboard:withdrawn', { count: data.withdrawn }) }</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="font-semibold">{ t('ownerDashboard:visibility') }</span>
          { ['public', 'private', 'unlisted'].map(key => <Button key={ key } size="sm" variant="ghost" onPress={ () => navigate(ownerInventoryPath({ visibility: [key] })) }>
            { t(`placements:visibility.${key}`) }: { number.format(data.visibility[key]) }</Button>) }
        </div>
        <p className="text-xs text-muted">{ t('ownerDashboard:visibilityHint') }</p>
      </FlatCard>
      { !data.total && <FlatCard className="space-y-2 border border-accent p-5"><h2 className="font-semibold">{ t('ownerDashboard:emptyTitle') }</h2>
        <p className="text-sm text-muted">{ t('ownerDashboard:emptyHint') }</p><Button onPress={ () => navigate('/placement-manager') }>{ t('ownerDashboard:newPlacement') }</Button></FlatCard> }
      <OwnerDashboardCharts data={ data } />
    </> }
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <FlatCard className="min-w-0 space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{ t('ownerDashboard:attentionTitle') }</h2>
          <Button size="sm" variant="ghost" onPress={ () => navigate('/inventory#attention') }>{ t('ownerDashboard:viewAll') }</Button></div>
        <p className="text-sm text-muted">{ t('ownerDashboard:attentionListHint') }</p>
        { loading ? <Skeleton className="h-32 rounded-xl" aria-hidden="true" /> : current?.error ? <p className="text-sm text-muted">{ t('ownerDashboard:unavailable') }</p> : !data?.items.length ?
          <p className="py-6 text-sm text-muted">{ t('ownerDashboard:noAttention') }</p> :
          <ul className="divide-y divide-default">{ data.items.map(item => <li key={ item.id } className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0 flex-1"><p className="font-medium">{ item.code }</p><p className="truncate text-sm text-muted">{ item.display_name }</p>
              <div className="mt-2 flex flex-wrap items-center gap-2"><Chip size="sm" variant="soft">{ t(`placements:reviewStatuses.${item.review_status}`) }</Chip>
                <span className="text-xs text-muted">{ formatDate(item.updated_at, i18n.resolvedLanguage) }</span></div></div>
            <Button size="sm" variant="tertiary" onPress={ () => navigate(`/p/${encodeURIComponent(item.code)}`) }>{ t('ownerDashboard:reviewPlacement') }</Button>
          </li>) }</ul> }
      </FlatCard>
      <FlatCard className="min-w-0 space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{ t('ownerDashboard:recentReports') }</h2>
          <Button size="sm" variant="ghost" onPress={ () => navigate('/reports/inventory') }>{ t('ownerDashboard:viewAll') }</Button></div>
        <p className="text-sm text-muted">{ t('ownerDashboard:recentReportsHint') }</p>
        { loading ? <Skeleton className="h-32 rounded-xl" aria-hidden="true" /> : current?.reportsError ?
          <div role="alert"><p className="text-sm text-danger">{ t('ownerDashboard:reportsError') }</p><Button size="sm" variant="tertiary" onPress={ () => setAttempt(value => value + 1) }>{ t('common:actions.retry') }</Button></div> :
          !current.reports.length ? <p className="py-6 text-sm text-muted">{ t('ownerDashboard:noReports') }</p> :
          <ul className="divide-y divide-default">{ current.reports.map(report => <li key={ report.id } className="space-y-2 py-3">
            <div className="min-w-0"><p className="break-words font-medium">{ report.name }</p><p className="text-xs text-muted">{ formatDate(report.updated_at, i18n.resolvedLanguage) }</p></div>
            <div className="flex flex-wrap gap-2"><Button size="sm" variant="tertiary" onPress={ () => navigate(`/reports/inventory/${report.id}`) }>{ t('reports:viewReport') }</Button>
              <Button size="sm" variant="ghost" isPending={ exporting?.id === report.id } isDisabled={ Boolean(exporting?.id) } onPress={ () => exportReport(report) }>{ t('reports:downloadExcel') }</Button></div>
          </li>) }</ul> }
        { exporting?.id && <p role="status" className="text-sm text-muted">{ t('ownerDashboard:exporting', { name: exporting.name }) }</p> }
        { exporting?.error && <p role="alert" className="text-sm text-danger">{ translateError(t, exporting.error, 'reports:errors.export') }</p> }
      </FlatCard>
    </div>
  </section>;
}
