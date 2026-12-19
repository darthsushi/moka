import { useEffect, useRef, useState } from 'react';
import { Button, Card, Input, Label, TextField } from '@heroui/react';
import { useTranslation } from 'react-i18next';

import { Dialog } from '@/components/ui';
import { formatCurrency } from '@/i18n/formatters';
import { getLocale } from '@/i18n/languages';
import { productionServiceRates } from '@/services/production-service-rates.service';

function writeErrorKey(error) {
  if (error.code === '23P01') return 'settings:pricing.errors.overlap';
  if (error.code === '23514') return 'settings:pricing.errors.invalidValues';
  if (error.message === 'RATE_CONFLICT') return 'settings:pricing.errors.conflict';
  return 'settings:pricing.errors.save';
}

function RateEditor({ service, title, rate, onClose, onSaved }) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [errorKey, setErrorKey] = useState(null);
  const inFlight = useRef(false);

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current) return;

    const form = new FormData(event.currentTarget);
    const minArea = form.get('min_area_m2');
    const maxArea = form.get('max_area_m2') || null;
    if (maxArea !== null && Number(maxArea) <= Number(minArea)) {
      setErrorKey('settings:pricing.errors.bounds');
      return;
    }

    inFlight.current = true;
    setSaving(true);
    setErrorKey(null);
    try {
      const saved = await productionServiceRates.save(service, {
        min_area_m2: minArea,
        max_area_m2: maxArea,
        price_mxn_per_m2: form.get('price_mxn_per_m2'),
      }, rate);
      onSaved(saved);
    } catch (error) {
      setErrorKey(writeErrorKey(error));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog
      isModalOpen
      isLoading={ saving }
      placement="center"
      title={ t(rate ? 'settings:pricing.editTitle' : 'settings:pricing.addTitle', { service: title }) }
      setIsModalOpen={ open => { if (!open) onClose(); } }
      dismissOptions={ { enabled: true, showCloseButton: true } }
    >
      <form className="flex flex-col gap-4 p-5" onSubmit={ submit }>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField name="min_area_m2" defaultValue={ String(rate?.min_area_m2 ?? '') } isRequired isDisabled={ saving }>
            <Label>{ t('settings:pricing.minimum') }</Label>
            <Input type="number" min={ 0 } step="any" />
          </TextField>
          <TextField name="max_area_m2" defaultValue={ String(rate?.max_area_m2 ?? '') } isDisabled={ saving }>
            <Label>{ t('settings:pricing.maximum') }</Label>
            <Input type="number" min={ 0 } step="any" placeholder={ t('settings:pricing.noMaximum') } />
          </TextField>
        </div>
        <TextField name="price_mxn_per_m2" defaultValue={ String(rate?.price_mxn_per_m2 ?? '') } isRequired isDisabled={ saving }>
          <Label>{ t('settings:pricing.price') }</Label>
          <Input type="number" min={ 0 } step="0.01" />
        </TextField>
        { errorKey && <p role="alert" className="text-sm text-danger">{ t(errorKey) }</p> }
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="tertiary" isDisabled={ saving } onPress={ onClose }>{ t('common:actions.cancel') }</Button>
          <Button type="submit" isPending={ saving } isDisabled={ saving }>{ t('common:actions.save') }</Button>
        </div>
      </form>
    </Dialog>
  );
}

export default function ProductionServiceRatePanel({ service, title }) {
  const { t, i18n } = useTranslation();
  const [rates, setRates] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState(null);
  const numberFormat = new Intl.NumberFormat(getLocale(i18n.resolvedLanguage), { maximumFractionDigits: 20 });
  const headingId = `production-service-${service}`;

  useEffect(() => {
    const controller = new AbortController();
    productionServiceRates.list(service, controller.signal)
      .then(data => { if (!controller.signal.aborted) setRates(data); })
      .catch(() => { if (!controller.signal.aborted) setLoadFailed(true); });
    return () => controller.abort();
  }, [service, refreshCount]);

  function refresh() {
    setRates(null);
    setLoadFailed(false);
    setNotice(null);
    setRefreshCount(count => count + 1);
  }

  function openEditor(rate) {
    setNotice(null);
    setEditor({ rate });
  }

  function acceptSaved(saved) {
    setRates(current => [...current.filter(rate => rate.id !== saved.id), saved]
      .sort((a, b) => a.min_area_m2 - b.min_area_m2));
    setEditor(null);
    setNotice({ key: 'settings:pricing.saved' });
  }

  function formatRange(rate) {
    const min = numberFormat.format(rate.min_area_m2);
    if (rate.max_area_m2 === null) {
      return Number(rate.min_area_m2) === 0
        ? t('settings:pricing.anyArea')
        : t('settings:pricing.fromArea', { min });
    }
    return t('settings:pricing.boundedArea', { min, max: numberFormat.format(rate.max_area_m2) });
  }

  async function remove(rate) {
    if (deleting || !window.confirm(t('settings:pricing.deleteConfirm', { service: title, range: formatRange(rate) }))) return;
    setDeleting(true);
    setNotice(null);
    try {
      await productionServiceRates.remove(rate);
      setRates(current => current.filter(item => item.id !== rate.id));
      setNotice({ key: 'settings:pricing.deleted' });
    } catch (error) {
      setNotice({
        isError: true,
        key: error.message === 'RATE_CONFLICT' ? 'settings:pricing.errors.conflict' : 'settings:pricing.errors.delete',
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section aria-labelledby={ headingId } className="min-w-0">
      <Card>
        <Card.Header className="flex-row flex-wrap items-center justify-between gap-2">
          <h2 id={ headingId } className="text-lg font-semibold">{ title }</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="tertiary" onPress={ refresh } isDisabled={ (!rates && !loadFailed) || deleting }>
              { t(loadFailed ? 'common:actions.retry' : 'common:actions.refresh') }
            </Button>
            <Button size="sm" onPress={ () => openEditor(null) } isDisabled={ !rates || deleting }>
              { t('settings:pricing.addRange') }
            </Button>
          </div>
        </Card.Header>
        <Card.Content className="flex flex-col gap-3">
          { loadFailed && <p role="alert" className="text-sm text-danger">{ t('settings:pricing.errors.load') }</p> }
          { !rates && !loadFailed && <p role="status">{ t('common:loading.loading') }</p> }
          { rates?.length === 0 && <p className="text-sm text-muted">{ t('settings:pricing.empty') }</p> }
          { Boolean(rates?.length) && (
            <ul className="divide-y divide-separator">
              { rates.map(rate => (
                <li key={ rate.id } className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0 break-words">
                    <p className="font-medium">{ formatRange(rate) }</p>
                    <p className="text-sm text-muted">
                      { t('settings:pricing.priceValue', { price: formatCurrency(rate.price_mxn_per_m2, 'MXN', i18n.resolvedLanguage) }) }
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Button size="sm" variant="tertiary" onPress={ () => openEditor(rate) } isDisabled={ deleting }>
                      { t('common:tooltips.edit') }
                    </Button>
                    <Button size="sm" variant="danger-soft" onPress={ () => remove(rate) } isDisabled={ deleting }>
                      { t('common:actions.delete') }
                    </Button>
                  </div>
                </li>
              )) }
            </ul>
          ) }
          { notice && (
            <p role={ notice.isError ? 'alert' : 'status' } className={ notice.isError ? 'text-sm text-danger' : 'text-sm' }>
              { t(notice.key) }
            </p>
          ) }
        </Card.Content>
      </Card>
      { editor && (
        <RateEditor
          service={ service }
          title={ title }
          rate={ editor.rate }
          onClose={ () => setEditor(null) }
          onSaved={ acceptSaved }
        />
      ) }
    </section>
  );
}
