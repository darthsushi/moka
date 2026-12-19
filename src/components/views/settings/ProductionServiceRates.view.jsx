import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { Header, HeaderTitle } from '@/components/ui';
import { MODULES } from '@/settings/navigation.settings';

import ProductionServiceRatePanel from './elements/ProductionServiceRatePanel';

export default function ProductionServiceRates() {
  const { t } = useTranslation();

  return (
    <div className="min-w-0">
      <Header><HeaderTitle title={ t('settings:pricing.serviceRates') } /></Header>
      <div className="mx-auto flex w-full max-w-300 flex-col gap-5 p-4 sm:p-6 lg:p-8">
        <Link to={ MODULES.SETTINGS.path } className="w-fit text-sm font-medium text-accent hover:underline">
          { t('settings:pricing.back') }
        </Link>
        <p className="text-sm text-muted">{ t('settings:pricing.coverage') }</p>
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          <ProductionServiceRatePanel service="installation" title={ t('settings:pricing.installation') } />
          <ProductionServiceRatePanel service="printing" title={ t('settings:pricing.printing') } />
        </div>
      </div>
    </div>
  );
}
