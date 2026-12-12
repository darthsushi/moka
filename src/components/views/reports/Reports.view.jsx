import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Header, HeaderTitle, Table } from '@/components/ui';
import { useAuth } from '@/hooks/contexts';
import { reportFilterSummary, readReportConfiguration } from '@/helpers/reports.helpers';
import { reportsService } from '@/services/reports.service';
import { downloadInventoryReport } from '@/services/reports-download';
import { formatDate } from '@/i18n/formatters';
import { translateError } from '@/i18n/errors';
import InventoryTable from '../inventory/elements/InventoryTable';
import ReportNameDialog from './ReportNameDialog';

export default function Reports() {
  const { reportId } = useParams();
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const scope = `${user?.id}:${reportId ?? 'list'}:${page}:${pageSize}`;
  const [loaded, setLoaded] = useState(null);
  const [failure, setFailure] = useState(null);
  const data = loaded?.scope === scope ? loaded.value : null;
  const error = failure?.scope === scope ? failure.error : null;
  const [actionError, setActionError] = useState(null);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const requestId = useRef(0);
  const inFlight = useRef(false);
  const load = useCallback(async () => {
    const request = ++requestId.current;
    setLoaded(null); setFailure(null);
    try {
      const result = reportId ? await reportsService.get(reportId) : await reportsService.list(page, pageSize);
      if (request === requestId.current) {
        if (!reportId && page > 1 && !result.reports.length) setPage(current => current - 1);
        else setLoaded({ scope, value: result });
      }
    } catch (err) { if (request === requestId.current) setFailure({ scope, error: err }); }
  }, [reportId, page, pageSize, scope]);
  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => { window.clearTimeout(timer); requestId.current += 1; };
  }, [load, user?.id]);
  const act = async (report, action) => {
    if (inFlight.current) return;
    if (action === 'delete' && !window.confirm(t('reports:deleteConfirm', { name: report.name }))) return;
    inFlight.current = true; setBusy(true); setActionError(null);
    try {
      if (action === 'delete') { await reportsService.remove(report); await load(); }
      else await downloadInventoryReport({ name: report.name, filters: readReportConfiguration(report.configuration).filters, t: i18n.getFixedT(i18n.resolvedLanguage) });
    } catch (err) { setActionError(err); }
    finally { inFlight.current = false; setBusy(false); }
  };
  const rows = (data?.reports ?? []).map(report => ({
    id: { value: report.id, render: <Button variant="ghost" className="max-w-70 justify-start whitespace-normal break-words text-start" onPress={ () => navigate(`/reports/inventory/${report.id}`) }>{ report.name }</Button> },
    filters: { render: <span className="block max-w-100 whitespace-normal">{ reportFilterSummary(report.configuration.filters, t).map(([key, value]) => `${key}: ${value}`).join('; ') || t('reports:allInventory') }</span> },
    updated: { render: formatDate(report.updated_at, i18n.resolvedLanguage) },
    actions: { render: <div className="flex flex-wrap gap-1">
      <Button size="sm" variant="primary" isDisabled={ busy } onPress={ () => navigate(`/reports/inventory/${report.id}`) }>{ t('reports:viewReport') }</Button>
      <Button size="sm" variant="tertiary" isDisabled={ busy } onPress={ () => setEditing(report) }>{ t('reports:rename') }</Button>
      <Button size="sm" variant="tertiary" isDisabled={ busy } onPress={ () => act(report, 'export') }>{ t('reports:downloadExcel') }</Button>
      <Button size="sm" variant="danger-soft" isDisabled={ busy } onPress={ () => act(report, 'delete') }>{ t('reports:delete') }</Button>
    </div> }
  }));
  return <div className="flex h-dvh min-w-0 flex-col overflow-hidden">
    <Header><HeaderTitle title={ reportId && data ? data.name : t('reports:title') } /></Header>
    <div className="flex flex-wrap items-center justify-between gap-2 p-3">
      <p className="text-sm text-muted">{ t(reportId ? 'reports:liveHint' : 'reports:listHint') }</p>
      <Button variant="tertiary" onPress={ () => navigate(reportId ? '/reports/inventory' : '/inventory') }>{ t(reportId ? 'reports:back' : 'reports:createView') }</Button>
    </div>
    { error && <div role="alert" className="p-3 text-danger"><p>{ translateError(t, error, 'reports:errors.load') }</p><Button onPress={ load }>{ t('common:actions.retry') }</Button></div> }
    { actionError && <p role="alert" className="p-3 text-danger">{ translateError(t, actionError, 'reports:errors.action') }</p> }
    { busy && <p role="status" className="p-3">{ t('reports:working') }</p> }
    { reportId ? (!data && !error ? <p role="status" className="p-3">{ t('common:loading.loading') }</p> : data &&
      <InventoryTable key={ `${user?.id}:${data.id}` } savedReport={ data } onReportSaved={ value => setLoaded({ scope, value }) } />) :
      <Table name="savedReports" cols={ [
        { id: 'id', displayText: t('reports:name'), isRowHeader: true },
        { id: 'filters', displayText: t('reports:filterSummary') },
        { id: 'updated', displayText: t('reports:updatedAt') },
        { id: 'actions', displayText: t('inventory:actions') }
      ] } rows={ rows } states={ { isFechingData: !data && !error, errorObject: error, updateContent: load, isEmpty: data?.total === 0 } }
        pagination={ { page, pageSize, totalContent: data?.total ?? 0, totalPages: Math.ceil((data?.total ?? 0) / pageSize), setPage,
          setPageSize: size => { setPage(1); setPageSize(size); } } }>
        <p className="p-5">{ t('reports:empty') }</p>
      </Table> }
    { editing && <ReportNameDialog report={ editing } configuration={ editing.configuration } onClose={ () => setEditing(null) }
      onSaved={ () => { setEditing(null); load(); } } /> }
  </div>;
}
