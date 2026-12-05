import { useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { reportConfiguration, reportFilterSummary, readReportConfiguration } from '@/helpers/reports.helpers';
import { translateError } from '@/i18n/errors';
import { downloadInventoryReport } from '@/services/reports-download';
import ReportNameDialog from './ReportNameDialog';

export default function InventoryReportActions({ filters, report, onSaved, disabled }) {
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
  const dirty = report && configuration && JSON.stringify(readReportConfiguration(report.configuration)) !== JSON.stringify(configuration);
  return <div className="flex flex-col gap-2 border-b border-default p-3">
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="tertiary" isDisabled={ disabled || exporting || Boolean(configurationError) } onPress={ () => setDialog(true) }>
        { t(report ? 'reports:editView' : 'reports:saveView') }
      </Button>
      <Button variant="tertiary" isPending={ exporting } isDisabled={ disabled || exporting || Boolean(configurationError) } onPress={ exportReport }>
        { t('reports:downloadExcel') }
      </Button>
      { dirty && <p role="status" className="text-sm text-muted">{ t('reports:unsavedChanges') }</p> }
    </div>
    { report && <p className="text-sm text-muted">{ summary.length ? summary.map(([key, value]) => `${key}: ${value}`).join('; ') : t('reports:allInventory') }</p> }
    { exporting && <p role="status" className="text-sm">{ t('reports:exportProgress', { count: progress }) }</p> }
    { (error || configurationError) && <p role="alert" className="text-danger">{ translateError(t, error || configurationError, 'reports:errors.export') }</p> }
    { dialog && configuration && <ReportNameDialog report={ report } configuration={ configuration } onClose={ () => setDialog(false) }
      onSaved={ saved => {
        setDialog(false);
        if (saved.id === report?.id) onSaved?.(saved);
        else navigate(`/reports/inventory/${saved.id}`);
      } } /> }
  </div>;
}
