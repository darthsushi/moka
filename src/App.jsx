import { Toast } from '@heroui/react';
import { useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import { MODULES, PRIMARY_MODULES, SETTINGS_ROUTES } from '@/settings/navigation.settings';

import { ProtectedRoute, PublicOnlyRoute, RoleRoute } from '@/router';

import { AppLayout } from '@/components/layouts';
import {
  AccessDenied,
  Auth,
  HomePage,
  Inventory,
  NotFound,
  PlacementManager,
  PlacementPage,
  ReviewHub,
  Settings,
  TestLab
} from '@/components/views';
// TODO: Deberiamos cambiar de lugar?
import PlacementDetailsDialog from '@/components/views/home/catalog/PlacementDetailsDialog';

import Reports from '@/components/views/reports/Reports.view';
import ProductionServiceRates from '@/components/views/settings/ProductionServiceRates.view';

import './App.css';

function App() {
  const location = useLocation();
  const [initialEntryKey] = useState(() => location.key);
  // React Router persists location.state in browser history. On a hard reload
  // the current entry becomes the initial entry, so render the full page.
  const backgroundLocation = location.key !== initialEntryKey
    ? location.state?.backgroundLocation
    : null;

  return (
    <>
      <Routes location={ backgroundLocation ?? location }>
        <Route element={ <AppLayout /> }>
          <Route index element={ <HomePage /> } />
          <Route path="home" element={ <Navigate to="/" replace /> } />
          <Route path="p/:code" element={ <PlacementPage /> } />
          <Route path="p/:id/:shareToken" element={ <PlacementPage /> } />
          <Route path={ MODULES.SETTINGS.id } element={ <Settings /> } />
          <Route path="forbidden" element={ <AccessDenied /> } />

          <Route element={ <ProtectedRoute /> }>
            <Route element={
              <RoleRoute allowedRoles={ SETTINGS_ROUTES.PRODUCTION_SERVICE_RATES.roles } requireActiveProfile />
            }>
              <Route
                path={ SETTINGS_ROUTES.PRODUCTION_SERVICE_RATES.path }
                element={ <ProductionServiceRates /> }
              />
            </Route>
          </Route>

          <Route element={ <ProtectedRoute /> }>
            <Route element={
              <RoleRoute allowedRoles={ PRIMARY_MODULES.PLACEMENT_MANAGER.roles } />
            }>
              <Route
                path={ PRIMARY_MODULES.PLACEMENT_MANAGER.id }
                element={ <PlacementManager /> }
              />
            </Route>
          </Route>

          <Route element={ <ProtectedRoute /> }>
            <Route element={
              <RoleRoute allowedRoles={ MODULES.INVENTORY.roles } />
            }>
              <Route
                path={ MODULES.INVENTORY.id }
                element={ <Inventory /> }
              />
            </Route>
          </Route>
          
          <Route element={ <ProtectedRoute /> }>
            <Route element={ <RoleRoute allowedRoles={ MODULES.REPORTS.roles } /> }>
              <Route path="reports" element={ <Navigate to="/reports/inventory" replace /> } />
              <Route path="reports/inventory" element={ <Reports /> } />
              <Route path="reports/inventory/:reportId" element={ <Reports /> } />
            </Route>
          </Route>
          <Route element={ <ProtectedRoute /> }>
            <Route element={
              <RoleRoute allowedRoles={ MODULES.REVIEW_HUB.roles } />
            }>
              <Route
                path={ MODULES.REVIEW_HUB.id }
                element={ <ReviewHub /> }
              />
            </Route>
          </Route>

          <Route element={ <ProtectedRoute /> }>
            <Route element={
              <RoleRoute allowedRoles={ MODULES.TEST_LAB.roles } />
            }>
              <Route
                path={ MODULES.TEST_LAB.id }
                element={ <TestLab /> }
              />
            </Route>
          </Route>

          <Route
            path="*"
            element={ <NotFound /> }
          />
        </Route>

        <Route element={ <PublicOnlyRoute /> }>
          <Route
            path="auth"
            element={ <Auth /> }
          />
        </Route>
        <Route path="auth/reset-password" element={ <Auth /> } />
      </Routes>
      { backgroundLocation && <Routes>
        <Route path="p/:code" element={ <PlacementDetailsDialog /> } />
        <Route path="p/:id/:shareToken" element={ <PlacementDetailsDialog /> } />
      </Routes> }
      <Toast.Provider />
    </>
  );
}

export default App;
