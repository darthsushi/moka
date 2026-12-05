import { useRef, useState } from 'react';
import { Button, Input, Label, TextField } from '@heroui/react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/ui';
import { translateError } from '@/i18n/errors';
import { reportsService } from '@/services/reports.service';
import { hasInventoryReportFilters } from '@/helpers/reports.helpers';

export default function ReportNameDialog({ report, configuration, onClose, onSaved }) {
  const { t } = useTranslation();
  const [name, setName] = useState(report?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const inFlight = useRef(false);
  const canCopy = hasInventoryReportFilters(configuration.filters);
  const save = async (copy = false) => {
    if (inFlight.current || (copy && !canCopy)) return;
    inFlight.current = true; setBusy(true); setError(null);
    try {
      const saved = await reportsService.save({
        id: copy ? undefined : report?.id, name, configuration,
        updatedAt: report?.updated_at
      });
      onSaved(saved);
    } catch (err) { setError(err); }
    finally { inFlight.current = false; setBusy(false); }
  };
  return <Dialog isModalOpen isLoading={ busy } placement="center" title={ t(report ? 'reports:editView' : 'reports:saveView') }
    setIsModalOpen={ open => { if (!open && !busy) onClose(); } } dismissOptions={ { enabled: true, showCloseButton: true } }>
    <form className="flex flex-col gap-4 p-5" onSubmit={ event => { event.preventDefault(); save(); } }>
      <p className="text-sm text-muted">{ t('reports:saveHint') }</p>
      <TextField isRequired value={ name } onChange={ setName } isDisabled={ busy }>
        <Label>{ t('reports:name') }</Label><Input autoFocus maxLength={ 120 } />
      </TextField>
      { error && <p role="alert" className="text-danger">{ translateError(t, error, 'reports:errors.save') }</p> }
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="tertiary" isDisabled={ busy } onPress={ onClose }>{ t('common:actions.cancel') }</Button>
        { report && canCopy && <Button variant="tertiary" isDisabled={ busy || !name.trim() } onPress={ () => save(true) }>{ t('reports:saveCopy') }</Button> }
        <Button type="submit" isPending={ busy } isDisabled={ busy || !name.trim() }>{ t(report ? 'reports:saveChanges' : 'reports:saveView') }</Button>
      </div>
    </form>
  </Dialog>;
}
