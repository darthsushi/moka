
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ListBox, Tooltip } from '@heroui/react';

import { not } from '@/helpers/ramda.helpers';
import { canAccessModule, classNameParser } from '@/helpers/utilities.helpers';
import { useAuth, useUI } from '@/hooks/contexts';
import { useIsMobile } from '@/hooks/useIsMobile';
import { NAVIGATION_ITEMS, PRIMARY_NAVEGATION_ITEMS } from '@/settings/navigation.settings';

import FlatCard from '../containers/FlatCard.ui';
import Icon from '../icons/Icon.ui';
import Logo from '../brand/Logo.ui';
import { isPositiveNumber } from '@/helpers/validators.helper';
import Notifications from './elements/Notifications';

function SideBar() {
  const { isAuthenticated, roles } = useAuth();
  const { isSidebarOpen } = useUI();
  const isMobile = useIsMobile();

  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const primaryNavigationItems = PRIMARY_NAVEGATION_ITEMS.filter(
    item => canAccessModule(item, isAuthenticated, roles)
  );

  const navigationItems = NAVIGATION_ITEMS.filter(
    item => canAccessModule(item, isAuthenticated, roles)
  );

  const SIDE_BAR_CLASS = [
    isSidebarOpen ? 'w-[280px] md:w-[350px]' : 'w-[50px] md:w-[100px]',
    'h-screen p-1 flex-col justify-between bg-background',
    'transition-all duration-100',
    'hidden  sm:flex'
  ];

  const LIST_ITEM_CLASS = [
    not(isSidebarOpen) && 'justify-center',
    'flex items-center'
  ];

  const ICON_CLASS = [
    isSidebarOpen ? 'text-xl' : 'w-full items-center text-2xl',
    'transition-all duration-200',
    'flex h-8 items-center justify-center',
    'text-black dark:text-white'
  ];

  const LABEL_CLASS = [
    isSidebarOpen ? 'opacity-100' : 'opacity-0',
    'flex flex-col',
    'transition-all duration-100',
  ];

  return (
    <nav className={ classNameParser(SIDE_BAR_CLASS) } >
      <div className="w-full h-auto flex flex-col items-center">
        <Logo small={ not(isSidebarOpen) } />
        <div className="w-full flex flex-col min-h-2 pt-2 px-3 gap-2">
          { isPositiveNumber(primaryNavigationItems.length) &&
            <FlatCard
              id="principal-menu"
              className="w-full p-1"
            >
              <ListBox
                aria-label={ t('common:a11y.mainNavigation') }
                className="w-full"
                selectionMode="none"
                onAction={ (key) => navigate(String(key)) }
              >
                <ListBox.Section className="flex flex-col gap-1">
                  {
                  primaryNavigationItems.map(item => {
                      const label = t(`common:sidebar.${item.id === 'review-hub' ? 'reviewHub' : item.id}`);
                      const isActive = location.pathname === item.path;

                      return (
                        <ListBox.Item
                          key={ item.id }
                          id={ item.path }
                          textValue={ label }
                          className={
                            classNameParser([
                              ...LIST_ITEM_CLASS,
                              'flex justify-center',
                              isActive ? 'bg-accent' : 'bg-accent-soft'
                            ])
                          }
                        >
                          <Tooltip isDisabled={ isSidebarOpen }>
                            <Tooltip.Trigger>
                              <div
                                className={ classNameParser([...ICON_CLASS, isActive && 'text-white']) }
                              >
                                <Icon
                                  filled
                                  name={ item.icon }
                                />
                              </div>
                            </Tooltip.Trigger>
                            <Tooltip.Content
                              placement="left"
                            >
                              { label }
                            </Tooltip.Content>
                          </Tooltip>
                          { isSidebarOpen &&
                            <div className={ classNameParser([...LABEL_CLASS]) }>
                              <p className={ `text-base ${isActive && 'text-white'}` }>
                                { label }
                              </p>
                            </div>
                          }
                        </ListBox.Item>
                      );
                    })
                  }
                </ListBox.Section>
              </ListBox>
            </FlatCard>
          }
          <FlatCard
            id="general-menu"
            className="w-full p-1"
            variant="transparent"
          >
            <ListBox
              aria-label={ t('common:a11y.navigation') }
              className="w-full"
              selectionMode="none"
              onAction={ (key) => navigate(String(key)) }
            >
              <ListBox.Section className="flex flex-col gap-1">
                {
                  navigationItems.map(item => {
                    const label = t(`common:sidebar.${item.id === 'review-hub' ? 'reviewHub' : item.id}`);
                    const isActive = (location.pathname === item.path || (item.id === 'reports' && location.pathname.startsWith('/reports/')));

                    return (
                      <ListBox.Item
                        key={ item.id }
                        id={ item.path }
                        textValue={ label }
                        className={
                          classNameParser([
                            ...LIST_ITEM_CLASS,
                            isActive && 'bg-default'
                          ])
                        }
                      >
                        <Tooltip isDisabled={ isSidebarOpen }>
                          <Tooltip.Trigger>
                            <div
                              className={ classNameParser(ICON_CLASS) }
                            >
                              <Icon
                                filled
                                name={ item.icon }
                              />
                            </div>
                          </Tooltip.Trigger>
                          <Tooltip.Content
                            placement="left"
                          >
                            { label }
                          </Tooltip.Content>
                        </Tooltip>
                        { isSidebarOpen &&
                          <div className={ classNameParser(LABEL_CLASS) }>
                            <p className="text-base">
                              { label }
                            </p>
                          </div>
                        }
                      </ListBox.Item>
                    );
                  })
                }
              </ListBox.Section>
            </ListBox>
          </FlatCard>
        </div>
      </div>
      { !isMobile && <Notifications /> }
    </nav>
  );
}

export default SideBar;
