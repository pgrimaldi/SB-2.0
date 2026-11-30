import { googleMapsApiKey } from './google-maps-api-key';

// Published DEV environment, optimized like production: the `dev` build answers with the mock API,
// `dev-backend` calls the real backend (angular.json, fileReplacements).
export const environment = {
  production: true,
  apiBaseUrl: '/api',
  authApp: 'hub',
  stripeClientId: 'ca_JisDtZSHRochs17qUa9Cd9QSd6jzP4yX',
  stripeConnectReturnUrl: 'https://devhub.summerbooking.it/settings',
  googleMapsApiKey,
  googleMapsMapId: 'DEMO_MAP_ID',
} as const;
