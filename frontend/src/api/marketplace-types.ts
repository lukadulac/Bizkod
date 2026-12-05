/**
 * Exact request and response types for every marketplace endpoint, derived from the backend code
 * (backend/src/modules/*, backend/src/jobs). Auth endpoints (/api/auth/*) are not covered here.
 *
 * Conventions:
 * - Every path below is relative to the API base URL, e.g. `GET /api/services` -> `api.get('/services')`
 *   when the axios baseURL already ends in `/api`.
 * - Dates in JSON are ISO 8601 strings (`DateString`).
 * - Money is ALWAYS an integer amount in minor units (cents) plus a `currency` code (ISO 4217,
 *   currently always "EUR"). Never floats. Fields ending in `Amount` are cents.
 * - Ids are uuids. A non-uuid id in a path is a 404, never a 400.
 * - Errors: every non-2xx response is `ApiErrorResponse`.
 * - Query arrays (`categoryIds`, `status`): send "a,b" or repeated `?x=a&x=b`. Express 5 uses the
 *   simple query parser, so axios' default `x[]=a` form is NOT understood.
 *
 * This file is standalone (no imports). It does not redeclare the auth types (PublicUser, Role,
 * TokenPair); the role union is kept as a private alias below.
 */

// ---------------------------------------------------------------------------------------------
// Primitives and enums (database/prisma/schema.prisma)
// ---------------------------------------------------------------------------------------------

/** ISO 8601 date-time string, e.g. "2026-12-05T10:00:00.000Z". */
export type DateString = string;
/** Calendar date "YYYY-MM-DD". */
export type LocalDateString = string;

/** Same values as the auth `Role`; private alias so this file stays standalone. */
type UserRole = 'admin' | 'tourist' | 'guide';

export type CategoryKind = 'theme' | 'audience';
export type CityStatus = 'pending' | 'approved' | 'rejected' | 'merged';
export type ServiceStatus = 'draft' | 'active' | 'paused' | 'archived';
export type SubscriptionStatus = 'active' | 'past_due' | 'canceled' | 'expired';
export type BookingStatus =
  | 'pending'
  | 'payment_failed'
  | 'paid'
  | 'declined'
  | 'expired'
  | 'canceled'
  | 'completed'
  | 'no_show';
export type Actor = 'tourist' | 'guide' | 'admin' | 'system';
export type PaymentPurpose = 'booking' | 'subscription';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'partially_refunded' | 'refunded';
export type RefundStatus = 'pending' | 'succeeded' | 'failed';
export type ReviewDirection = 'tourist_to_guide' | 'guide_to_tourist';
export type FilePurpose = 'avatar' | 'service_photo' | 'review_photo';
export type FileStatus = 'pending' | 'ready';
export type ReportReason = 'no_show' | 'inappropriate_content' | 'safety' | 'fraud' | 'other';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';

/** The caller's role inside a booking (`booking.myRole`). */
export type BookingRole = 'tourist' | 'guide' | 'admin';
/** What a Guide's profile still needs before publishing (`missingContact`, PROFILE_INCOMPLETE details). */
export type MissingContactField = 'phone' | 'whatsappOrViber';

// ---------------------------------------------------------------------------------------------
// Errors (backend/src/lib/errors.ts)
// ---------------------------------------------------------------------------------------------

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_JSON'
  | 'PAYLOAD_TOO_LARGE'
  | 'EMAIL_TAKEN'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_REFRESH_TOKEN'
  | 'INVALID_OR_EXPIRED_TOKEN'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'INVALID_STATE'
  | 'DEADLINE_PASSED'
  | 'SLOT_TAKEN'
  | 'SLOT_OVERLAP'
  | 'SLOT_HAS_BOOKING'
  | 'CITY_EXISTS'
  | 'CITY_NOT_APPROVED'
  | 'PROFILE_INCOMPLETE'
  | 'LIMIT_REACHED'
  | 'PAYMENT_FAILED'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'FILE_TOO_LARGE';

/**
 * `details` by code:
 * - VALIDATION_ERROR (400): `Record<field, string[]>` (`ValidationErrorDetails`).
 * - CITY_EXISTS (409): `{ cityId }` of the existing (or merged-into) city.
 * - PROFILE_INCOMPLETE (409): `{ missing }`, e.g. ["photos", "phone", "whatsappOrViber"].
 * - PAYMENT_FAILED (402): `{ failureCode }`, e.g. "insufficient_funds", "card_declined", "card_unusable".
 * - FILE_TOO_LARGE (413): `{ maxBytes }`.
 * - INVALID_STATE (409) on a Service with a rejected/merged city: `{ cityId? }` (the merge target).
 * Wrong role -> 403 FORBIDDEN; someone else's resource -> 404 NOT_FOUND.
 */
export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  };
}
export type ValidationErrorDetails = Record<string, string[] | undefined>;
export interface CityExistsErrorDetails {
  cityId: string;
}
export interface ProfileIncompleteErrorDetails {
  missing: ('photos' | MissingContactField)[];
}
export interface PaymentFailedErrorDetails {
  failureCode: string;
}
export interface FileTooLargeErrorDetails {
  maxBytes: number;
}

// ---------------------------------------------------------------------------------------------
// Shared building blocks
// ---------------------------------------------------------------------------------------------

/**
 * An image. `url` and `thumbnailUrl` are RELATIVE paths ("/api/files/<id>", "/api/files/<id>/thumbnail"):
 * prefix them with the API origin before passing them to <Image>.
 */
export interface ImageRef {
  id: string;
  url: string;
  thumbnailUrl: string;
}

/** Average of published ratings rounded to 2 decimals; `average` is null until the first rating. */
export interface Rating {
  average: number | null;
  count: number;
}

export interface CountryRef {
  id: string;
  code: string;
  name: string;
}

/**
 * The public face of a User (service card Guide block, booking counterpart, review author).
 * Never contains contact fields. `languages` are ISO 639-1 codes.
 */
export interface UserBlock {
  id: string;
  firstName: string;
  lastName: string;
  avatar: ImageRef | null;
  languages: string[];
  rating: Rating;
}

/** Common pagination query. limit 1-100 (default 50), offset >= 0 (default 0). */
export interface PageQuery {
  limit?: number;
  offset?: number;
}

/** Paginated lists return `{ total, <items> }`; `total` counts all matches, not just this page. */
export interface Paginated {
  total: number;
}

// ---------------------------------------------------------------------------------------------
// Locations: countries, cities (modules/locations)
// ---------------------------------------------------------------------------------------------

export interface Country {
  id: string;
  /** ISO 3166-1 alpha-2. */
  code: string;
  name: string;
  /** IANA time zone, null for countries with several zones. */
  defaultTimezone: string | null;
}

export interface City {
  id: string;
  name: string;
  slug: string;
  latitude: number;
  longitude: number;
  /** IANA time zone; may be null only for a pending city in a country without a default zone. */
  timezone: string | null;
  status: CityStatus;
  country: CountryRef;
}

/** Admin list row: City plus who proposed it and how many Services use it. */
export interface AdminCity extends City {
  proposedBy: { id: string; firstName: string; lastName: string } | null;
  servicesCount: number;
  createdAt: DateString;
}

export interface ListCitiesQuery {
  /** Case-insensitive substring of the name, max 100 chars. */
  query?: string;
  /** ISO 3166-1 alpha-2, any case. */
  countryCode?: string;
}

export interface ProposeCityInput {
  countryCode: string;
  /** 1-100 chars. */
  name: string;
  latitude: number;
  longitude: number;
}

export interface AdminCitiesQuery {
  /** Default 'pending'. */
  status?: CityStatus;
}

export interface ApproveCityInput {
  /** IANA zone; required when the country has no default zone (else VALIDATION_ERROR). */
  timezone?: string;
}

export interface MergeCityInput {
  /** Must be an approved city, not the same city. */
  targetCityId: string;
}

// GET /api/countries (public)
export interface ListCountriesResponse {
  countries: Country[];
}

// GET /api/cities?query=&countryCode= (public; a Guide token also returns their own pending proposals; max 200)
export interface ListCitiesResponse {
  cities: City[];
}

// POST /api/cities (guide) -> 201. 409 CITY_EXISTS with details.cityId.
export interface ProposeCityResponse {
  city: City;
}

// GET /api/admin/cities?status= (admin; oldest first)
export interface AdminListCitiesResponse {
  cities: AdminCity[];
}

// POST /api/admin/cities/:id/approve (admin). 409 INVALID_STATE if not pending.
export interface ApproveCityResponse {
  city: City;
}

// POST /api/admin/cities/:id/merge (admin). Moves its Services to the target. Returns the merged city.
export interface MergeCityResponse {
  city: City;
}

// POST /api/admin/cities/:id/reject (admin, no body)
export interface RejectCityResponse {
  city: City;
}

// ---------------------------------------------------------------------------------------------
// Categories (modules/categories)
// ---------------------------------------------------------------------------------------------

export interface Category {
  id: string;
  slug: string;
  name: string;
  kind: CategoryKind;
  icon: string | null;
  /** "#RRGGBB" for chips and map markers; null falls back to the sage brand colour. */
  color: string | null;
}

// GET /api/categories (public; active only, by sortOrder then name)
export interface ListCategoriesResponse {
  categories: Category[];
}

// ---------------------------------------------------------------------------------------------
// Files (modules/files)
// ---------------------------------------------------------------------------------------------

/**
 * Multipart form fields for POST /api/files: the image in field `file` (JPEG, PNG, WebP or HEIC;
 * re-encoded to WebP, long side <= 1600 px) plus `purpose`. The file stays `pending` until it is
 * attached (profile avatar, service photos, review photos) and is deleted after 24 h otherwise.
 */
export interface UploadFileFields {
  purpose: FilePurpose;
}

export interface UploadedFile extends ImageRef {
  purpose: FilePurpose;
  width: number;
  height: number;
}

// POST /api/files (user, multipart) -> 201. 415 UNSUPPORTED_FILE_TYPE, 413 FILE_TOO_LARGE (details.maxBytes).
export interface UploadFileResponse {
  file: UploadedFile;
}

// GET /api/files/:id and GET /api/files/:id/thumbnail return image bytes (image/webp), not JSON.
// Review photos are 404 until their review is published.

// ---------------------------------------------------------------------------------------------
// Profiles (modules/profiles)
// ---------------------------------------------------------------------------------------------

/** The caller's own profile, including private contact fields (only ever returned to the owner). */
export interface OwnProfile {
  userId: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  bio: string | null;
  languages: string[];
  homeCountry: CountryRef | null;
  avatar: ImageRef | null;
  /** E.164, e.g. "+34600123456". */
  phone: string | null;
  hasWhatsapp: boolean;
  hasViber: boolean;
  contactHours: string | null;
  rating: Rating;
  /** Categories the user likes, most important first; the app lists them first. */
  favoriteCategories: Category[];
  /** Guides only: phone plus WhatsApp or Viber are set (needed to publish). */
  contactComplete?: boolean;
  /** Guides only: what is still missing. */
  missingContact?: MissingContactField[];
}

/** Every field optional; `null` clears it. Creates the profile on first save. */
export interface UpdateProfileInput {
  /** Max 1000 chars. */
  bio?: string | null;
  /** ISO 639-1 codes, max 10, duplicates removed. */
  languages?: string[];
  homeCountryId?: string | null;
  /** A pending upload with purpose 'avatar'; the previous avatar is deleted. null removes it. */
  avatarFileId?: string | null;
  /** E.164: "+" and 7-15 digits. */
  phone?: string | null;
  hasWhatsapp?: boolean;
  hasViber?: boolean;
  /** Max 200 chars. */
  contactHours?: string | null;
  /** Replaces the favorite categories, most important first (max 10). [] clears them. */
  favoriteCategoryIds?: string[];
}

/** Public profile: never phone, messenger flags or contact hours. */
export interface PublicProfile {
  id: string;
  firstName: string;
  lastName: string;
  /** Admins are 404. */
  role: 'tourist' | 'guide';
  avatar: ImageRef | null;
  bio: string | null;
  languages: string[];
  homeCountry: CountryRef | null;
  rating: Rating;
  memberSince: DateString;
  /** Guides only: their active Services, newest published first. */
  services?: ServiceCard[];
}

// GET /api/profiles/me (user)
export interface GetOwnProfileResponse {
  profile: OwnProfile;
}

// PUT /api/profiles/me (user)
export interface UpdateOwnProfileResponse {
  profile: OwnProfile;
}

// GET /api/users/:id/profile (public). Deactivated users and admins are 404.
export interface GetPublicProfileResponse {
  profile: PublicProfile;
}

// ---------------------------------------------------------------------------------------------
// Services (modules/services)
// ---------------------------------------------------------------------------------------------

/** A Service in lists (search, public profile, favorites). */
export interface ServiceCard {
  id: string;
  title: string;
  /** Cents per Booking, the same for any number of guests. */
  priceAmount: number;
  currency: string;
  durationMinutes: number;
  maxGuests: number;
  latitude: number;
  longitude: number;
  cityId: string;
  status: ServiceStatus;
  /** First photo, or null. */
  coverPhoto: ImageRef | null;
  categories: Category[];
  rating: Rating;
}

/** The subscription of a Service; only shown to the owner and Admins. */
export interface ServiceSubscriptionView {
  id: string;
  status: SubscriptionStatus;
  currentPeriodStart: DateString;
  currentPeriodEnd: DateString;
  /** True after a pause: the subscription ends at currentPeriodEnd. */
  cancelAtPeriodEnd: boolean;
  /** Null when it will not renew. */
  nextChargeAt: DateString | null;
  paymentMethodId: string | null;
  /** Cents per period. */
  priceAmount: number;
  currency: string;
}

/** The full Service page. */
export interface ServiceDetail extends ServiceCard {
  description: string;
  meetingPoint: string;
  city: City;
  /** All photos in order. */
  photos: ImageRef[];
  guide: UserBlock;
  publishedAt: DateString | null;
  createdAt: DateString;
  updatedAt: DateString;
  /**
   * Owner and Admin only: the latest subscription (null if never published). The key is ABSENT for
   * everyone else. Always present in `/services/mine` and in owner action responses.
   */
  subscription?: ServiceSubscriptionView | null;
}

/** Search result row: card plus the Guide and the next free Slot start. */
export interface ServiceSearchResult extends ServiceCard {
  guide: UserBlock;
  nextSlotAt: DateString | null;
}

export interface GuideListItem extends UserBlock {
  bio: string | null;
  /** Active Services in the requested city (and category, if filtered). */
  activeServicesCount: number;
}

export interface Slot {
  id: string;
  startsAt: DateString;
  endsAt: DateString;
}

/** `view=manage` row (owner's calendar): the live Booking holding the Slot, if any. */
export interface ManagedSlot extends Slot {
  booking: { id: string; status: BookingStatus; guestsCount: number } | null;
}

export interface CreateServiceInput {
  /** 5-120 chars. */
  title: string;
  /** 20-5000 chars. */
  description: string;
  /** Cents per Booking (any number of guests), 100-100000 (EUR 1 - 1000). */
  priceAmount: number;
  /** 15-1440. */
  durationMinutes: number;
  /** 1-50. */
  maxGuests: number;
  /** 3-300 chars. */
  meetingPoint: string;
  latitude: number;
  longitude: number;
  /** Approved city, or a pending city the Guide proposed. */
  cityId: string;
  /** 1-5 unique ids, at least one of kind 'theme'. */
  categoryIds: string[];
  /** 0-10 unique pending uploads with purpose 'service_photo', in display order. Default []. */
  photoFileIds?: string[];
}

/**
 * Every field optional. `cityId` only while draft. `categoryIds` replaces all. `photoFileIds` is the
 * full new ordered list: a photo left out is deleted; [] is refused once published.
 */
export interface UpdateServiceInput {
  title?: string;
  description?: string;
  priceAmount?: number;
  durationMinutes?: number;
  maxGuests?: number;
  meetingPoint?: string;
  latitude?: number;
  longitude?: number;
  cityId?: string;
  categoryIds?: string[];
  photoFileIds?: string[];
}

export interface SearchServicesQuery extends PageQuery {
  /** Required. */
  cityId: string;
  /** Comma-separated uuids ("a,b"); a Service matches if it has ANY of them. */
  categoryIds?: string;
  /** "YYYY-MM-DD": has a free Slot on that local date in the city's time zone. */
  date?: LocalDateString;
  /** 1-50: maxGuests >= guests. */
  guests?: number;
  /** Cents. */
  minPrice?: number;
  /** Cents. */
  maxPrice?: number;
  /** Map bounds: give all four or none. west > east means the box crosses the antimeridian. */
  north?: number;
  south?: number;
  east?: number;
  west?: number;
  /** Default 'rating'. */
  sort?: 'rating' | 'price' | 'soonest';
}

export interface ListGuidesQuery extends PageQuery {
  cityId: string;
  /** ISO 639-1. */
  language?: string;
  categoryId?: string;
  sort?: 'rating';
}

export interface ListSlotsQuery {
  /** ISO date-time; default now (earlier values are clamped to now). */
  from?: DateString;
  /** ISO date-time; default from + 90 days. */
  to?: DateString;
  /** 'free' (default): bookable Slots. 'manage': owner only, every live future Slot with its booking. */
  view?: 'free' | 'manage';
}

export interface AddSlotsInput {
  /** ISO date-time(s) in the future: one, or 1-24 distinct starts. endsAt = startsAt + durationMinutes. */
  startsAt: DateString | DateString[];
  /** 1-12 weekly occurrences of each start at the same local time, the first included. Default 1. */
  repeatWeeks?: number;
}

// GET /api/services?cityId=&... (public; active Services of active Guides; 404 if the city is unknown)
export interface SearchServicesResponse extends Paginated {
  services: ServiceSearchResult[];
}

// GET /api/guides?cityId=&language=&categoryId= (public)
export interface ListGuidesResponse extends Paginated {
  guides: GuideListItem[];
}

// POST /api/services (guide) -> 201, created as draft. `subscription` is present (null).
export interface CreateServiceResponse {
  service: ServiceDetail;
}

// GET /api/services/mine (guide; every status, newest first; `subscription` always present)
export interface ListMyServicesResponse {
  services: ServiceDetail[];
}

// GET /api/services/:id (public, token optional). Non-active: owner and Admins only (else 404).
// `subscription` only for the owner and Admins.
export interface GetServiceResponse {
  service: ServiceDetail;
}

// PATCH /api/services/:id (guide, owner)
export interface UpdateServiceResponse {
  service: ServiceDetail;
}

// GET /api/services/:id/slots?from=&to=&view= (public, token optional). Max 500 rows.
// Items are `Slot` for view=free and `ManagedSlot` for view=manage.
export interface ListSlotsResponse<TSlot extends Slot = Slot> {
  slots: TSlot[];
}
export type ListFreeSlotsResponse = ListSlotsResponse<Slot>;
export type ListManagedSlotsResponse = ListSlotsResponse<ManagedSlot>;

// POST /api/services/:id/slots (guide, owner) -> 201. 409 SLOT_OVERLAP, 409 LIMIT_REACHED (200 future slots),
// 409 INVALID_STATE when archived.
export interface AddSlotsResponse {
  slots: Slot[];
}

// DELETE /api/slots/:id (guide, owner) -> 204, no body. 409 SLOT_HAS_BOOKING.

// POST /api/admin/services/:id/deactivate (admin, no body). Archived, live subscription canceled.
export interface AdminDeactivateServiceResponse {
  service: ServiceDetail;
}

// ---------------------------------------------------------------------------------------------
// Favorites (modules/services/discovery.service.ts)
// ---------------------------------------------------------------------------------------------

export interface AvailableFavorite {
  savedAt: DateString;
  available: true;
  service: ServiceSearchResultWithoutSlot;
}

/** A saved Service that is no longer active: minimal data only. */
export interface UnavailableFavorite {
  savedAt: DateString;
  available: false;
  /** "This experience is no longer available." (English, from the API). */
  note: string;
  service: { id: string; title: string };
}

/** Card plus Guide (no nextSlotAt). */
export interface ServiceSearchResultWithoutSlot extends ServiceCard {
  guide: UserBlock;
}

export type Favorite = AvailableFavorite | UnavailableFavorite;

// GET /api/favorites (tourist; newest first; discriminate on `available`)
export interface ListFavoritesResponse {
  favorites: Favorite[];
}

// PUT /api/favorites/:serviceId (tourist) -> 204, idempotent; 404 if the Service is not visible.
// DELETE /api/favorites/:serviceId (tourist) -> 204, idempotent.

// ---------------------------------------------------------------------------------------------
// Subscriptions (modules/subscriptions). Every response is the owner's ServiceDetail.
// ---------------------------------------------------------------------------------------------

export interface PublishServiceInput {
  paymentMethodId: string;
}

export interface PaySubscriptionInput {
  /** Defaults to the subscription's card; a given card becomes the renewal card. */
  paymentMethodId?: string;
}

export interface ChangeSubscriptionCardInput {
  paymentMethodId: string;
}

// POST /api/services/:id/publish (guide) — draft or archived only; charges the first month.
// 402 PAYMENT_FAILED, 409 CITY_NOT_APPROVED, 409 PROFILE_INCOMPLETE (details.missing), 409 INVALID_STATE.
export interface PublishServiceResponse {
  service: ServiceDetail;
}

// POST /api/services/:id/pause (guide, no body) — active only; hidden at once, no renewal.
export interface PauseServiceResponse {
  service: ServiceDetail;
}

// POST /api/services/:id/resume (guide, no body) — paused only, within the paid period (else 409).
export interface ResumeServiceResponse {
  service: ServiceDetail;
}

// POST /api/subscriptions/:id/pay (guide) — past_due only. 402 PAYMENT_FAILED.
export interface PaySubscriptionResponse {
  service: ServiceDetail;
}

// PUT /api/subscriptions/:id/payment-method (guide) — active or past_due only.
export interface ChangeSubscriptionCardResponse {
  service: ServiceDetail;
}

// ---------------------------------------------------------------------------------------------
// Payment methods (modules/payments)
// ---------------------------------------------------------------------------------------------

/** A saved card. The provider token and full number are never returned. */
export interface PaymentCard {
  id: string;
  /** e.g. "visa". */
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
  createdAt: DateString;
}

/** Demo cards: 4242 4242 4242 4242 succeeds; 4000 0000 0000 9995 / ...0002 are declined on charge. */
export interface AddCardInput {
  /** 12-23 chars (spaces allowed). */
  number: string;
  /** 1-12. */
  expMonth: number;
  /** 2000-2100, four digits. */
  expYear: number;
  /** 3-4 chars. */
  cvc: string;
}

// POST /api/payments/methods (user) -> 201. The first card becomes the default.
// Bad card -> 400 VALIDATION_ERROR on `number`, `expMonth` or `cvc`.
export interface AddCardResponse {
  card: PaymentCard;
}

// GET /api/payments/methods (user; default first, then newest)
export interface ListCardsResponse {
  cards: PaymentCard[];
}

// PUT /api/payments/methods/:id/default (user, no body) — returns the whole updated list.
export interface SetDefaultCardResponse {
  cards: PaymentCard[];
}

// DELETE /api/payments/methods/:id (user) -> 204. 409 INVALID_STATE while a live subscription or unpaid booking uses it.

// ---------------------------------------------------------------------------------------------
// Bookings (modules/bookings)
// ---------------------------------------------------------------------------------------------

/** A published guide_to_tourist review about the Tourist (shown to the Guide/Admin). */
export interface TouristReview {
  id: string;
  rating: number;
  comment: string | null;
  publishedAt: DateString | null;
  author: UserBlock;
}

/** The Guide's contact, as the Tourist sees it. */
export interface GuideContact {
  phone: string | null;
  hasWhatsapp: boolean;
  hasViber: boolean;
  contactHours: string | null;
}

/** The Tourist's contact, as the Guide sees it (the phone given when reserving). */
export interface TouristContact {
  phone: string;
}

export type BookingContact = GuideContact | TouristContact;

export interface BookingReviewEntry {
  id: string;
  rating: number;
  comment: string | null;
  publishedAt: DateString | null;
}

/** Reviews on the booking page (participants only, not Admins). */
export interface BookingReviewSection {
  /** Completed, caller has not reviewed, and the window is open. */
  canReview: boolean;
  /** Slot end + review window (days). */
  deadline: DateString;
  /** The caller's own review (published or not). */
  mine: BookingReviewEntry | null;
  /** The other side's review, only once published (blind until then). */
  theirs: BookingReviewEntry | null;
  /** Whether the other side has written one, even if not published yet. */
  theirsWritten: boolean;
}

export interface BookingTourist extends UserBlock {
  homeCountry: { code: string; name: string } | null;
  /**
   * Guide/Admin only, and only in single-booking responses (GET /bookings/:id and action responses):
   * published reviews about this Tourist by Guides (max 20). Absent for the Tourist and in lists.
   */
  reviews?: TouristReview[];
}

/** A Booking as one of its participants (or an Admin) sees it. */
export interface Booking {
  id: string;
  status: BookingStatus;
  myRole: BookingRole;
  guestsCount: number;
  /** The Service price in cents, copied at reservation time. */
  unitPriceAmount: number;
  /** Cents: equals unitPriceAmount (guests don't change the price). */
  totalAmount: number;
  currency: string;
  /** Guide/Admin only: commission in basis points (e.g. 1500 = 15%). */
  commissionBps?: number;
  /** Guide/Admin only: cents. */
  platformFeeAmount?: number;
  /** Guide/Admin only: cents, totalAmount - platformFeeAmount. */
  guideAmount?: number;
  /** Guide must accept or decline before this. */
  respondBy: DateString;
  /** Set when the charge on accept failed: the Tourist must pay before this. */
  payBy: DateString | null;
  /** Slot start - free-cancellation hours: a Tourist canceling before this gets a full refund. */
  freeCancellationUntil: DateString;
  acceptedAt: DateString | null;
  paidAt: DateString | null;
  declinedAt: DateString | null;
  expiredAt: DateString | null;
  canceledAt: DateString | null;
  canceledBy: Actor | null;
  cancelReason: string | null;
  completedAt: DateString | null;
  noShowAt: DateString | null;
  createdAt: DateString;
  slot: Slot;
  service: {
    id: string;
    title: string;
    status: ServiceStatus;
    durationMinutes: number;
    meetingPoint: string;
    latitude: number;
    longitude: number;
    coverPhoto: ImageRef | null;
    city: { id: string; name: string; timezone: string | null };
  };
  guide: UserBlock;
  tourist: BookingTourist;
  /** Tourist only: the card that will be (or was) charged. */
  paymentMethod?: { id: string; brand: string; last4: string };
  /** Latest charge attempt, or null if never charged. */
  lastPayment: { status: PaymentStatus; failureCode: string | null; createdAt: DateString } | null;
  /** Tourist/Guide only (absent for Admins). */
  review?: BookingReviewSection;
  /**
   * The other side's contact. ABSENT in list responses (GET /bookings). In single-booking responses:
   * `GuideContact` for the Tourist, `TouristContact` for the Guide, while `paid` or `completed` within
   * the review window; otherwise null. Always null for Admins.
   */
  contact?: BookingContact | null;
}

/** A booking in GET /bookings: no `contact` and no `tourist.reviews`. */
export type BookingListItem = Omit<Booking, 'contact'>;

export interface ReserveBookingInput {
  slotId: string;
  /** 1-50, at most the Service's maxGuests. */
  guestsCount: number;
  /** E.164; revealed to the Guide once paid. Optional: defaults to the phone on the Tourist's profile. */
  touristPhone?: string;
  /** Must be the Tourist's own usable card; nothing is charged until the Guide accepts. */
  paymentMethodId: string;
}

export interface ListBookingsQuery extends PageQuery {
  /** Default: 'guide' for Guides, else 'tourist'. */
  role?: 'tourist' | 'guide';
  /** Comma-separated BookingStatus values, e.g. "pending,payment_failed". */
  status?: string;
}

export interface PayBookingInput {
  /** Defaults to the booking's card; a given card replaces it. */
  paymentMethodId?: string;
}

export interface CancelBookingInput {
  /** Max 500 chars. */
  reason?: string;
}

export interface ReportNoShowInput {
  /** Max 2000 chars. */
  details?: string;
}

export interface EarningsRow {
  bookingId: string;
  status: BookingStatus;
  service: { id: string; title: string };
  slotStartsAt: DateString;
  paidAt: DateString | null;
  /** Cents. */
  totalAmount: number;
  /** Cents. */
  platformFeeAmount: number;
  refunded: boolean;
  /** Cents: totalAmount - platformFeeAmount, or 0 once refunded. */
  netAmount: number;
  currency: string;
}

// POST /api/bookings (tourist) -> 201, status 'pending'. 409 SLOT_TAKEN, 409 DEADLINE_PASSED (too close to start),
// 404 for an unknown/removed slot or inactive Service, 400 on guestsCount > maxGuests.
export interface ReserveBookingResponse {
  booking: Booking;
}

// GET /api/bookings?role=&status=&limit=&offset= (user; newest first)
export interface ListBookingsResponse extends Paginated {
  bookings: BookingListItem[];
}

// GET /api/bookings/:id (participant or admin)
export interface GetBookingResponse {
  booking: Booking;
}

// POST /api/bookings/:id/accept (guide, no body). Charges the card at once. A failed charge is NOT an
// HTTP error: the booking becomes 'payment_failed' (with payBy) and payment.ok is false.
// 409 DEADLINE_PASSED after respondBy, 409 INVALID_STATE if not pending.
export interface AcceptBookingResponse {
  booking: Booking;
  payment: {
    ok: boolean;
    /** e.g. "insufficient_funds", "card_declined", "card_unusable"; null when ok. */
    failureCode: string | null;
  };
}

// POST /api/bookings/:id/decline (guide, no body). Pending only.
export interface DeclineBookingResponse {
  booking: Booking;
}

// POST /api/bookings/:id/pay (tourist). payment_failed only, before payBy. 402 PAYMENT_FAILED, 409 DEADLINE_PASSED.
export interface PayBookingResponse {
  booking: Booking;
}

// POST /api/bookings/:id/cancel (participant). From pending, payment_failed or paid.
// Refund: always when the Guide cancels; for the Tourist only before freeCancellationUntil.
export interface CancelBookingResponse {
  booking: Booking;
  /** True when a paid charge was refunded. */
  refunded: boolean;
}

// POST /api/bookings/:id/no-show (participant). Completed only, within the no-show window after the end.
// Booking becomes 'no_show' and a report goes to the Admin.
export interface ReportNoShowResponse {
  booking: Booking;
}

// GET /api/guides/me/earnings (guide; newest paid first)
export interface GetEarningsResponse {
  /** Always "EUR". */
  currency: string;
  /** Cents. */
  totalNetAmount: number;
  bookings: EarningsRow[];
}

// ---------------------------------------------------------------------------------------------
// Reviews (modules/reviews)
// ---------------------------------------------------------------------------------------------

export interface Review {
  id: string;
  bookingId: string;
  direction: ReviewDirection;
  /** 1-5. */
  rating: number;
  comment: string | null;
  /** Null until published (both sides wrote, or the window closed). */
  publishedAt: DateString | null;
  createdAt: DateString;
  subjectId: string;
  author: UserBlock;
  service: { id: string; title: string };
  /** Empty until published (photos are served only for published reviews). */
  photos: ImageRef[];
}

export interface CreateReviewInput {
  /** 1-5. */
  rating: number;
  /** Max 2000 chars. */
  comment?: string;
  /** Tourist only, max 5 unique pending uploads with purpose 'review_photo'. */
  photoFileIds?: string[];
}

// POST /api/bookings/:id/reviews (participant) -> 201. Completed only, within the window.
// 409 INVALID_STATE (not completed, no_show, already reviewed), 409 DEADLINE_PASSED.
export interface CreateReviewResponse {
  review: Review;
}

// GET /api/users/:id/reviews?limit=&offset= (public, token optional). Reviews ABOUT the user:
// published tourist_to_guide for everyone; published guide_to_tourist only for Guides, Admins and
// the subject; plus the caller's own unpublished ones.
export interface ListUserReviewsResponse extends Paginated {
  reviews: Review[];
}

// GET /api/services/:id/reviews?limit=&offset= (public, token optional). Published tourist_to_guide
// reviews of the Service, plus the caller's own unpublished one.
export interface ListServiceReviewsResponse extends Paginated {
  reviews: Review[];
}

// ---------------------------------------------------------------------------------------------
// Reports (modules/reports)
// ---------------------------------------------------------------------------------------------

interface CreateReportBase {
  /** 'no_show' is not allowed here: use POST /bookings/:id/no-show. */
  reason: Exclude<ReportReason, 'no_show'>;
  /** Max 2000 chars. */
  details?: string;
}

/** Exactly one target. */
export type CreateReportInput = CreateReportBase &
  (
    | {
        targetUserId: string;
        targetServiceId?: never;
        targetReviewId?: never;
        targetBookingId?: never;
      }
    | {
        targetUserId?: never;
        targetServiceId: string;
        targetReviewId?: never;
        targetBookingId?: never;
      }
    | {
        targetUserId?: never;
        targetServiceId?: never;
        targetReviewId: string;
        targetBookingId?: never;
      }
    | {
        targetUserId?: never;
        targetServiceId?: never;
        targetReviewId?: never;
        targetBookingId: string;
      }
  );

export interface CreatedReport {
  id: string;
  reason: ReportReason;
  status: ReportStatus;
  createdAt: DateString;
}

/** Admin view: the raw report row plus its people and target summaries. */
export interface AdminReport {
  id: string;
  reporterId: string;
  reason: ReportReason;
  details: string | null;
  targetUserId: string | null;
  targetServiceId: string | null;
  targetReviewId: string | null;
  targetBookingId: string | null;
  status: ReportStatus;
  resolvedById: string | null;
  resolvedAt: DateString | null;
  adminNote: string | null;
  createdAt: DateString;
  updatedAt: DateString;
  reporter: { id: string; firstName: string; lastName: string; role: UserRole };
  resolvedBy: { id: string; firstName: string; lastName: string } | null;
  targetUser: {
    id: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    deactivatedAt: DateString | null;
  } | null;
  targetService: { id: string; title: string; status: ServiceStatus; guideId: string } | null;
  targetReview: {
    id: string;
    rating: number;
    comment: string | null;
    direction: ReviewDirection;
    authorId: string;
    subjectId: string;
    publishedAt: DateString | null;
  } | null;
  targetBooking: {
    id: string;
    status: BookingStatus;
    touristId: string;
    guideId: string;
    serviceId: string;
    /** Cents. */
    totalAmount: number;
    noShowAt: DateString | null;
  } | null;
}

export interface AdminReportsQuery {
  /** Default 'open'. */
  status?: ReportStatus;
}

export interface ResolveReportInput {
  /** 1-2000 chars. */
  adminNote: string;
  /** Booking reports only: refund the Tourist (a live booking is canceled first). Default false. */
  refund?: boolean;
}

export interface DismissReportInput {
  /** 1-2000 chars. */
  adminNote: string;
}

// POST /api/reports (user, rate limited) -> 201. 404 if the target is not visible to the caller.
export interface CreateReportResponse {
  report: CreatedReport;
}

// GET /api/admin/reports?status= (admin; oldest first, max 200)
export interface AdminListReportsResponse {
  reports: AdminReport[];
}

// POST /api/admin/reports/:id/resolve (admin). 409 INVALID_STATE if already handled.
export interface ResolveReportResponse {
  report: AdminReport;
}

// POST /api/admin/reports/:id/dismiss (admin). A dismissed no-show puts the booking back to 'completed'.
export interface DismissReportResponse {
  report: AdminReport;
}

// ---------------------------------------------------------------------------------------------
// Admin users (modules/users) and jobs (jobs/)
// ---------------------------------------------------------------------------------------------

export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  createdAt: DateString;
  deactivatedAt: DateString | null;
}

export interface AdminUsersQuery {
  /** Substring of email, first or last name (case-insensitive), max 100 chars. */
  query?: string;
}

// GET /api/admin/users?query= (admin; newest first, max 100)
export interface AdminListUsersResponse {
  users: AdminUser[];
}

// POST /api/admin/users/:id/deactivate (admin, no body). Logs out, archives Services, cancels future
// live bookings with refunds. 409 INVALID_STATE for an admin or an already deactivated user.
export interface AdminDeactivateUserResponse {
  userId: string;
  deactivatedAt: DateString;
  canceledBookings: number;
}

export type JobName =
  | 'expireBookings'
  | 'completeBookings'
  | 'renewSubscriptions'
  | 'publishDueReviews'
  | 'cleanupPendingFiles';

// POST /api/admin/jobs/run (admin, no body). Rows changed per job, run in this order.
export interface RunJobsResponse {
  jobs: Record<JobName, number>;
}
