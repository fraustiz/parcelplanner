import * as Sentry from '@sentry/nextjs';
import { SENTRY_DSN, SENTRY_TUNNEL, serverOptions } from './sentry.shared';

if (SENTRY_DSN) {
  Sentry.init({
    ...serverOptions,
    // Leaves requests to the tunnel out of the traces. `intercept: false` leaves answering them to
    // our route: the SDK's own answer passes the visitor's address on to Sentry.
    integrations: [Sentry.serveTunnelIntegration({ path: SENTRY_TUNNEL, intercept: false })],
  });
}
