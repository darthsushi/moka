import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Tabs } from '@heroui/react';
import { useLocation, useNavigate } from 'react-router-dom';

import { Header, HeaderTitle } from '@/components/ui';
import InventoryTable from './elements/InventoryTable';
import { readOwnerInventoryFilters } from '@/helpers/owner-dashboard.helpers';

const INVENTORY_TABS = {
  all: null,
  approved: ['approved'],
  reviewing: ['pending', 'in_review'],
  attention: ['rejected', 'suspended']
};

function Inventory() {
  const { t } = useTranslation();
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const hashTab = hash.slice(1);
  const selectedTab = Object.hasOwn(INVENTORY_TABS, hashTab) ? hashTab : 'all';

  const entry = useMemo(() => {
    try { return { filters: readOwnerInventoryFilters(search, INVENTORY_TABS[selectedTab]) }; }
    catch { return { error: true }; }
  }, [search, selectedTab]);

  useEffect(() => {
    if (hashTab !== selectedTab) {
      navigate({ search, hash: `#${selectedTab}` }, { replace: true });
    }
  }, [hashTab, navigate, selectedTab, search]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <Header>
        <HeaderTitle title={ t('common:pages.inventory') } />
      </Header>
      <Tabs
        selectedKey={ selectedTab }
        onSelectionChange={ key => navigate({ search: '', hash: `#${key}` }) }
        className="flex min-h-0 flex-1 flex-col"
      >
        <Tabs.ListContainer className="mx-3 w-fit">
          <Tabs.List aria-label={ t('common:pages.inventory') }>
            { Object.keys(INVENTORY_TABS).map(key =>
              <Tabs.Tab key={ key } id={ key }>
                { t(`inventory:tabs.${key}`) }
                <Tabs.Indicator />
              </Tabs.Tab>
            ) }
          </Tabs.List>
        </Tabs.ListContainer>
        { Object.entries(INVENTORY_TABS).map(([key, reviewStatuses]) =>
          <Tabs.Panel key={ key } id={ key } className="flex min-h-0 flex-1 flex-col">
            { selectedTab === key && (entry.error ? <div role="alert" className="p-4 text-danger">
              <p>{ t('ownerDashboard:invalidFilters') }</p>
              <Button variant="tertiary" onPress={ () => navigate('/inventory#all', { replace: true }) }>{ t('ownerDashboard:clearFilters') }</Button>
            </div> : <InventoryTable key={ `${key}:${search}` } reviewStatuses={ reviewStatuses } entryFilters={ search ? entry.filters : null } />) }
          </Tabs.Panel>
        ) }
      </Tabs>
    </div>
  );
}

export default Inventory;
