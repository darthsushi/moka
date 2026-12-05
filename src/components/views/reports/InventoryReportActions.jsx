import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { hasInventoryReportFilters, reportConfiguration, reportFilterSummary, reportConfigurationsEqual } from '@/helpers/reports.helpers';
import { translateError } from '@/i18n/errors';
import { downloadInventoryReport } from '@/services/reports-download';
import ReportNameDialog from './ReportNameDialog';

export default function InventoryReportActions({ filters, report, onSaved, disabled, children }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const inFlight = useRef(false);
  const exportReport = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setExporting(true); setError(null); setProgress(0);
    // Bind translations to the language chosen when the export starts.
    const exportT = i18n.getFixedT(i18n.resolvedLanguage);
    try {
      await downloadInventoryReport({ name: report?.name ?? t('reports:inventory'), filters, t: exportT, onProgress: setProgress });
    } catch (err) { setError(err); }
    finally { inFlight.current = false; setExporting(false); }
  };
  let configuration;
  let configurationError;
  try { configuration = reportConfiguration(filters); } catch (err) { configurationError = err; }
  const summary = configuration ? reportFilterSummary(configuration.filters, t) : [];
  const dirty = report && configuration && !reportConfigurationsEqual(report.configuration, configuration);
  const canSave = configuration && (report ? dirty : hasInventoryReportFilters(configuration.filters));
  const actionsDisabled = disabled || exporting || Boolean(configurationError);
  const actions = [
    ...(canSave ? [{ id: 'save-view', displayText: t(report ? 'reports:editView' : 'reports:saveView'),
      isDisabled: actionsDisabled, onPress: () => setDialog(true) }] : []),
    { id: 'download-excel', displayText: t('reports:downloadExcel'), isDisabled: actionsDisabled,
      isPending: exporting, onPress: exportReport }
  ];
  return <>
    { (report || exporting || error || configurationError) && <div className="flex flex-col gap-2 px-3 py-2">
      { report && <p className="text-sm text-muted">{ summary.length ? summary.map(([key, value]) => `${key}: ${value}`).join('; ') : t('reports:allInventory') }</p> }
      { dirty && <p role="status" className="text-sm text-muted">{ t('reports:unsavedChanges') }</p> }
      { exporting && <p role="status" className="text-sm">{ t('reports:exportProgress', { count: progress }) }</p> }
      { (error || configurationError) && <p role="alert" className="text-danger">{ translateError(t, error || configurationError, 'reports:errors.export') }</p> }
    </div> }
    { children(actions) }
    { dialog && configuration && <ReportNameDialog report={ report } configuration={ configuration } onClose={ () => setDialog(false) }
      onSaved={ saved => {
        setDialog(false);
        if (saved.id === report?.id) onSaved?.(saved);
        else navigate(`/reports/inventory/${saved.id}`);
      } } /> }
  </>;
}
