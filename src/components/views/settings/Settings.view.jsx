import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card } from '@heroui/react';

import { Header, HeaderTitle } from '@/components/ui';
import { useAuth } from '@/hooks/contexts';
import { SETTINGS_ROUTES } from '@/settings/navigation.settings';

import Account from './elements/AccountSettings';
import SystemSettings from './elements/SystemSettings';

function Settings() {
  const { t } = useTranslation();
  const { hasAnyRole, profile } = useAuth();
  const ratesRoute = SETTINGS_ROUTES.PRODUCTION_SERVICE_RATES;

  return (
    <div className="flex flex-col">
      <Header>
        <HeaderTitle title={ t('common:pages.settings') } />
      </Header>
      <div className="w-full h-auto pt-4 p-2">
        <div className="grid grid-cols-1 gap-2 mx-auto w-full max-w-300 p-4 sm:grid-cols-6 sm:p-6 lg:p-8">
          <div aria-label={ t('common:pages.settings') } className="p-1 grid grid-cols-1 h-fit sm:col-span-2">
            <Card>
              <Account />
            </Card>
          </div>
          <div aria-label={ t('common:pages.settings') } className="p-1 grid grid-cols-1 gap-5 h-fit sm:col-span-4">
            <section className="w-full">
              <SystemSettings />
            </section>
            { profile?.status === 'active' && hasAnyRole(ratesRoute.roles) && (
              <section aria-labelledby="pricing-settings-heading">
                <h2 id="pricing-settings-heading" className="pb-2 font-medium">
                  { t('settings:pricing.heading') }
                </h2>
                <Card>
                  <Card.Content>
                    <Link to={ ratesRoute.path } className="w-fit font-medium text-accent hover:underline">
                      { t('settings:pricing.serviceRates') }
                    </Link>
                  </Card.Content>
                </Card>
              </section>
            ) }
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
