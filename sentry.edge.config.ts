import * as Sentry from '@sentry/nextjs';
import { SENTRY_DSN, serverOptions } from './sentry.shared';

if (SENTRY_DSN) Sentry.init(serverOptions);
