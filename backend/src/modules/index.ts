import type { FeatureModule } from '../app-context.js';
import { locationsModule } from './locations/locations.module.js';
import { categoriesModule } from './categories/categories.module.js';
import { profilesModule } from './profiles/profiles.module.js';
import { filesModule } from './files/files.module.js';
import { servicesModule } from './services/services.module.js';
import { subscriptionsModule } from './subscriptions/subscriptions.module.js';
import { paymentsModule } from './payments/payments.module.js';
import { bookingsModule } from './bookings/bookings.module.js';
import { reviewsModule } from './reviews/reviews.module.js';
import { reportsModule } from './reports/reports.module.js';
import { usersModule } from './users/users.module.js';
import { assistantModule } from './assistant/assistant.module.js';

/**
 * Every marketplace module, mounted under /api in this order. Fixed in the foundation ticket so
 * neither developer edits app wiring afterwards (spec 0003). Auth is mounted separately.
 */
export const FEATURE_MODULES: readonly FeatureModule[] = [
  locationsModule,
  categoriesModule,
  profilesModule,
  filesModule,
  servicesModule,
  subscriptionsModule,
  paymentsModule,
  bookingsModule,
  reviewsModule,
  reportsModule,
  usersModule,
  assistantModule,
];
