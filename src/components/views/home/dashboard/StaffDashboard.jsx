import { useEffect, useState } from 'react';
import { Button, Skeleton } from '@heroui/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { FlatCard, Icon } from '@/components/ui';
import { useAuth } from '@/hooks/contexts';
import { dashboardService } from '@/services/dashboard.service';
import { reviewHubPath } from '@/helpers/staff-dashboard.helpers';
import { formatDate } from '@/i18n/formatters';
import { getLocale } from '@/i18n/languages';
import ReviewStatus from '../../review-hub/elements/ReviewStatus';
import ReviewPlacementDialog from '../../review-hub/elements/ReviewPlacementDialog';
import ReviewAssignmentDialog from '../../review-hub/elements/ReviewAssignmentDialog';
import StaffDashboardCharts from './StaffDashboardCharts';

function QueuePreview({ title, hint, items, loading, error, path, onOpen }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  return <FlatCard className="min-w-0 space-y-4 p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{ title }</h2>
      <Button size="sm" variant="ghost" onPress={ () => navigate(path) }>{ t('staffDashboard:openQueue') }</Button></div>
    <p className="text-sm text-muted">{ hint }</p>
    { loading ? <Skeleton className="h-36 rounded-xl" aria-hidden="true" /> : error ? <p className="text-sm text-muted">{ t('staffDashboard:unavailable') }</p>
      : !items?.length ? <p className="py-5 text-sm text-muted">{ t('staffDashboard:emptyQueue') }</p>
        : <ul className="divide-y divide-default">{ items.map(item => <li key={ item.id } className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0 flex-1"><p className="font-medium">{ item.code }</p><p className="truncate text-sm text-muted">{ item.display_name }</p>
            <p className="truncate text-xs text-muted">{ t('staffDashboard:owner', { name: item.owner_name || t('reviewHub:unavailable') }) }</p>
            <div className="mt-2 flex flex-wrap items-center gap-2"><ReviewStatus status={ item.review_status } />
              <span className="text-xs text-muted">{ t('staffDashboard:createdAt', { date: formatDate(item.created_at, i18n.resolvedLanguage) }) }</span></div>
            { item.needs_reassignment && <p className="mt-1 text-xs text-warning">{ t('reviewHub:reassignmentNeeded') }</p> }</div>
          <Button size="sm" variant="tertiary" onPress={ () => onOpen(item) }>{ t('staffDashboard:openTask') }</Button>
        </li>) }</ul> }
  </FlatCard>;
}

export default function StaffDashboard({ role }) {
  const { user, profile } = useAuth();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [review, setReview] = useState(null);
  const [assignment, setAssignment] = useState(null);
  const userId = user?.id;
  const isAdmin = role === 'admin';
  const allowed = profile?.status === 'active' && ['admin', 'moderator'].includes(role) && profile?.roles?.includes(role);
  const key = `${userId}:${role}:${allowed}:${attempt}`;
  const current = result?.key === key ? result : null;
  const loading = !current;
  const data = current?.data;
  const number = new Intl.NumberFormat(getLocale(i18n.resolvedLanguage));
  const refresh = () => setAttempt(value => value + 1);
  useEffect(() => {
    if (!userId || !allowed) return;
    const controller = new AbortController();
    dashboardService.staff(role, { signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setResult({ key, data: value, updatedAt: new Date().toISOString() }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ key, error: true }); });
    return () => controller.abort();
  }, [userId, allowed, role, key]);
  if (!allowed) return <p role="alert" className="p-4 text-danger">{ t('staffDashboard:forbidden') }</p>;
  const mine = reviewHubPath();
  const unassigned = reviewHubPath({ tab: 'unassigned' });
  const reassign = reviewHubPath({ tab: 'reassign' });
  const cards = isAdmin ? [
    { id: 'globalTotal', value: data?.globalTotal, detail: t('staffDashboard:globalTotalHint'), path: reviewHubPath({ tab: 'reassign', onlyOrphaned: false }), icon: 'inventory' },
    { id: 'unassigned', value: data?.unassigned, detail: t('staffDashboard:unassignedHint'), path: unassigned, icon: 'schedule' },
    { id: 'mineTotal', value: data?.mineTotal, detail: t('staffDashboard:mineTotalHint'), path: mine, icon: 'fact-check' },
    { id: 'reassign', value: data?.reassign, detail: t('staffDashboard:reassignHint'), path: reassign, icon: 'error' }
  ] : [
    { id: 'mineTotal', value: data?.mineTotal, detail: t('staffDashboard:mineTotalHint'), path: mine, icon: 'inventory' },
    { id: 'unassigned', value: data?.unassigned, detail: t('staffDashboard:unassignedHint'), path: unassigned, icon: 'schedule' },
    { id: 'minePending', value: data?.minePending, detail: t('staffDashboard:minePendingHint'), path: reviewHubPath({ status: 'pending' }), icon: 'schedule' },
    { id: 'mineReviewing', value: data?.mineReviewing, detail: t('staffDashboard:mineReviewingHint'), path: reviewHubPath({ status: 'in_review' }), icon: 'error' }
  ];
  return <section className="w-full min-w-0 space-y-5 p-3 sm:p-5" aria-label={ t(`staffDashboard:titles.${role}`) }>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold">{ t(`staffDashboard:titles.${role}`) }</h1>
      <p className="mt-1 text-sm text-muted">{ t(`staffDashboard:subtitles.${role}`) }</p></div>
      <div className="flex flex-wrap gap-2" aria-label={ t('staffDashboard:quickActions') }>
        <Button onPress={ () => navigate(mine) }>{ t('staffDashboard:myQueue') }</Button>
        <Button variant="tertiary" onPress={ () => navigate(unassigned) }>{ t('staffDashboard:availableQueue') }</Button>
        { isAdmin && <Button variant="tertiary" onPress={ () => navigate(reassign) }>{ t('staffDashboard:reassignQueue') }</Button> }
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted"><p>{ current?.updatedAt
      ? t('staffDashboard:updatedAt', { date: formatDate(current.updatedAt, i18n.resolvedLanguage) }) : t(loading ? 'staffDashboard:loading' : 'staffDashboard:unavailable') }</p>
      <Button size="sm" variant="ghost" isDisabled={ loading } onPress={ refresh }>{ t('staffDashboard:refresh') }</Button></div>
    { loading && <p role="status" className="text-sm text-muted">{ t('staffDashboard:loading') }</p> }
    { current?.error && <FlatCard className="space-y-3 p-5" role="alert"><p className="text-danger">{ t('staffDashboard:error') }</p>
      <Button variant="tertiary" onPress={ refresh }>{ t('common:actions.retry') }</Button></FlatCard> }
    <section className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label={ t('staffDashboard:summary') } aria-busy={ loading }>
      { cards.map(card => <FlatCard key={ card.id } className="flex min-w-0 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3"><p className="font-medium">{ t(`staffDashboard:metrics.${card.id}`) }</p>
          <span aria-hidden="true" className="rounded-xl bg-accent-soft p-2 text-xl text-accent"><Icon name={ card.icon } /></span></div>
        { loading ? <Skeleton className="h-10 w-20 rounded-lg" aria-hidden="true" /> : <strong className="text-4xl tabular-nums">{ card.value === undefined ? '—' : number.format(card.value) }</strong> }
        <p className="min-h-10 text-sm text-muted">{ card.detail }</p>
        <Button size="sm" variant="tertiary" className="mt-auto w-fit" isDisabled={ loading || card.value === undefined }
          aria-label={ t('staffDashboard:metricAction', { label: t(`staffDashboard:metrics.${card.id}`) }) } onPress={ () => navigate(card.path) }>{ t('staffDashboard:openQueue') }</Button>
      </FlatCard>) }
    </section>
    <p className="text-xs text-muted">{ t('staffDashboard:scopeHint') }</p>
    { data && <StaffDashboardCharts data={ data } isAdmin={ isAdmin } onRetry={ refresh } /> }
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <QueuePreview title={ t('staffDashboard:myTasks') } hint={ t('staffDashboard:myTasksHint') } items={ data?.mineItems } loading={ loading } error={ current?.error }
        path={ mine } onOpen={ item => setReview({ id: item.id, userId, role }) } />
      <QueuePreview title={ t('staffDashboard:availableTasks') } hint={ t('staffDashboard:availableTasksHint') } items={ data?.unassignedItems } loading={ loading } error={ current?.error }
        path={ unassigned } onOpen={ item => setAssignment({ placement: item, action: 'claim', userId, role }) } />
    </div>
    { isAdmin && <QueuePreview title={ t('staffDashboard:reassignTasks') } hint={ t('staffDashboard:reassignTasksHint') } items={ data?.reassignItems } loading={ loading } error={ current?.error }
      path={ reassign } onOpen={ item => setAssignment({ placement: item, action: 'reassign', userId, role }) } /> }
    { assignment?.userId === userId && assignment.role === role && <ReviewAssignmentDialog key={ `${assignment.action}:${assignment.placement.id}` }
      placement={ assignment.placement } action={ assignment.action } onClose={ () => setAssignment(null) } onSuccess={ () => {
        setAssignment(null); refresh();
        if (assignment.action === 'claim') setReview({ id: assignment.placement.id, userId, role });
      } } /> }
    { review?.userId === userId && review.role === role && <ReviewPlacementDialog placementId={ review.id } onClose={ () => setReview(null) } onSuccess={ refresh } /> }
  </section>;
}
