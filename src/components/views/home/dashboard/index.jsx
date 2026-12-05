import { useState } from 'react';
import { Tabs } from '@heroui/react';
import { useTranslation } from 'react-i18next';

import OwnerDashboard from './OwnerDashboard';
import StaffDashboard from './StaffDashboard';

function Dashboard({ roles }) {
  const { t } = useTranslation();
  const [selectedRole, setSelectedRole] = useState(roles[0]);
  const role = roles.includes(selectedRole) ? selectedRole : roles[0];

  if (roles.length === 1) {
    return role === 'owner' ? <OwnerDashboard /> : <StaffDashboard role={ role } />;
  }

  return (
    <Tabs
      selectedKey={ role }
      onSelectionChange={ setSelectedRole }
      className="flex w-full h-full min-h-0 flex-col"
    >
      <Tabs.ListContainer className="mx-4 w-fit">
        <Tabs.List aria-label={ t('common:dashboard.selectRole') }>
          { roles.map(key =>
            <Tabs.Tab key={ key } id={ key }>
              { t(`common:dashboard.roles.${key}`) }
              <Tabs.Indicator />
            </Tabs.Tab>
          ) }
        </Tabs.List>
      </Tabs.ListContainer>
      { roles.map(key =>
        <Tabs.Panel key={ key } id={ key } className="w-full">
          { role === key && (key === 'owner' ? <OwnerDashboard /> : <StaffDashboard role={ key } />) }
        </Tabs.Panel>
      ) }
    </Tabs>
  );
}

export default Dashboard;
