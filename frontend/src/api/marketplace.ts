import { api } from './client';
import type * as T from './marketplace-types';

// One function per marketplace endpoint (backend/README.md). Types: ./marketplace-types.ts.
// Query arrays go comma-separated: Express 5's simple parser doesn't read `x[]=a`.

/** TanStack Query keys. Mutations invalidate by prefix, e.g. ['bookings']. */
export const qk = {
  countries: ['countries'] as const,
  cities: (q: T.ListCitiesQuery = {}) => ['cities', q] as const,
  categories: ['categories'] as const,
  profileMe: ['profile', 'me'] as const,
  publicProfile: (id: string) => ['profile', id] as const,
  search: (q: T.SearchServicesQuery) => ['services', 'search', q] as const,
  guides: (q: T.ListGuidesQuery) => ['guides', q] as const,
  service: (id: string) => ['services', id] as const,
  slots: (id: string, view: 'free' | 'manage') => ['services', id, 'slots', view] as const,
  myServices: ['services', 'mine'] as const,
  favorites: ['favorites'] as const,
  cards: ['cards'] as const,
  bookings: (q: T.ListBookingsQuery = {}) => ['bookings', 'list', q] as const,
  booking: (id: string) => ['bookings', id] as const,
  earnings: ['earnings'] as const,
  userReviews: (id: string) => ['reviews', 'user', id] as const,
  serviceReviews: (id: string) => ['reviews', 'service', id] as const,
  adminCities: (status: T.CityStatus) => ['admin', 'cities', status] as const,
  adminReports: (status: T.ReportStatus) => ['admin', 'reports', status] as const,
  adminUsers: (query: string) => ['admin', 'users', query] as const,
};

const get = async <R>(url: string, params?: object) => (await api.get<R>(url, { params })).data;
const post = async <R>(url: string, body?: object) => (await api.post<R>(url, body ?? {})).data;
const put = async <R>(url: string, body?: object) => (await api.put<R>(url, body ?? {})).data;
const patch = async <R>(url: string, body?: object) => (await api.patch<R>(url, body ?? {})).data;
const del = async (url: string) => {
  await api.delete(url);
};

export const locationsApi = {
  countries: () => get<T.ListCountriesResponse>('/countries').then((r) => r.countries),
  cities: (q: T.ListCitiesQuery = {}) =>
    get<T.ListCitiesResponse>('/cities', q).then((r) => r.cities),
  proposeCity: (input: T.ProposeCityInput) =>
    post<T.ProposeCityResponse>('/cities', input).then((r) => r.city),
  categories: () => get<T.ListCategoriesResponse>('/categories').then((r) => r.categories),
};

export const profilesApi = {
  me: () => get<T.GetOwnProfileResponse>('/profiles/me').then((r) => r.profile),
  update: (input: T.UpdateProfileInput) =>
    put<T.UpdateOwnProfileResponse>('/profiles/me', input).then((r) => r.profile),
  public: (id: string) =>
    get<T.GetPublicProfileResponse>(`/users/${id}/profile`).then((r) => r.profile),
};

export const servicesApi = {
  search: (q: T.SearchServicesQuery) => get<T.SearchServicesResponse>('/services', q),
  guides: (q: T.ListGuidesQuery) => get<T.ListGuidesResponse>('/guides', q),
  get: (id: string) => get<T.GetServiceResponse>(`/services/${id}`).then((r) => r.service),
  mine: () => get<T.ListMyServicesResponse>('/services/mine').then((r) => r.services),
  create: (input: T.CreateServiceInput) =>
    post<T.CreateServiceResponse>('/services', input).then((r) => r.service),
  update: (id: string, input: T.UpdateServiceInput) =>
    patch<T.UpdateServiceResponse>(`/services/${id}`, input).then((r) => r.service),
  freeSlots: (id: string, q: Omit<T.ListSlotsQuery, 'view'> = {}) =>
    get<T.ListFreeSlotsResponse>(`/services/${id}/slots`, { ...q, view: 'free' }).then(
      (r) => r.slots,
    ),
  managedSlots: (id: string) =>
    get<T.ListManagedSlotsResponse>(`/services/${id}/slots`, { view: 'manage' }).then(
      (r) => r.slots,
    ),
  addSlots: (id: string, input: T.AddSlotsInput) =>
    post<T.AddSlotsResponse>(`/services/${id}/slots`, input).then((r) => r.slots),
  removeSlot: (slotId: string) => del(`/slots/${slotId}`),
  publish: (id: string, input: T.PublishServiceInput) =>
    post<T.PublishServiceResponse>(`/services/${id}/publish`, input).then((r) => r.service),
  pause: (id: string) =>
    post<T.PauseServiceResponse>(`/services/${id}/pause`).then((r) => r.service),
  resume: (id: string) =>
    post<T.ResumeServiceResponse>(`/services/${id}/resume`).then((r) => r.service),
  paySubscription: (subscriptionId: string, input: T.PaySubscriptionInput = {}) =>
    post<T.PaySubscriptionResponse>(`/subscriptions/${subscriptionId}/pay`, input).then(
      (r) => r.service,
    ),
  changeSubscriptionCard: (subscriptionId: string, input: T.ChangeSubscriptionCardInput) =>
    put<T.ChangeSubscriptionCardResponse>(
      `/subscriptions/${subscriptionId}/payment-method`,
      input,
    ).then((r) => r.service),
};

export const favoritesApi = {
  list: () => get<T.ListFavoritesResponse>('/favorites').then((r) => r.favorites),
  add: (serviceId: string) => put<void>(`/favorites/${serviceId}`),
  remove: (serviceId: string) => del(`/favorites/${serviceId}`),
};

export const cardsApi = {
  list: () => get<T.ListCardsResponse>('/payments/methods').then((r) => r.cards),
  add: (input: T.AddCardInput) =>
    post<T.AddCardResponse>('/payments/methods', input).then((r) => r.card),
  setDefault: (id: string) =>
    put<T.SetDefaultCardResponse>(`/payments/methods/${id}/default`).then((r) => r.cards),
  remove: (id: string) => del(`/payments/methods/${id}`),
};

export const bookingsApi = {
  reserve: (input: T.ReserveBookingInput) =>
    post<T.ReserveBookingResponse>('/bookings', input).then((r) => r.booking),
  list: (q: T.ListBookingsQuery = {}) => get<T.ListBookingsResponse>('/bookings', q),
  get: (id: string) => get<T.GetBookingResponse>(`/bookings/${id}`).then((r) => r.booking),
  accept: (id: string) => post<T.AcceptBookingResponse>(`/bookings/${id}/accept`),
  decline: (id: string) =>
    post<T.DeclineBookingResponse>(`/bookings/${id}/decline`).then((r) => r.booking),
  pay: (id: string, input: T.PayBookingInput = {}) =>
    post<T.PayBookingResponse>(`/bookings/${id}/pay`, input).then((r) => r.booking),
  cancel: (id: string, input: T.CancelBookingInput = {}) =>
    post<T.CancelBookingResponse>(`/bookings/${id}/cancel`, input),
  noShow: (id: string, input: T.ReportNoShowInput = {}) =>
    post<T.ReportNoShowResponse>(`/bookings/${id}/no-show`, input).then((r) => r.booking),
  review: (id: string, input: T.CreateReviewInput) =>
    post<T.CreateReviewResponse>(`/bookings/${id}/reviews`, input).then((r) => r.review),
  earnings: () => get<T.GetEarningsResponse>('/guides/me/earnings'),
};

export const reviewsApi = {
  ofUser: (id: string) => get<T.ListUserReviewsResponse>(`/users/${id}/reviews`, { limit: 20 }),
  ofService: (id: string) =>
    get<T.ListServiceReviewsResponse>(`/services/${id}/reviews`, { limit: 20 }),
};

export const reportsApi = {
  create: (input: T.CreateReportInput) =>
    post<T.CreateReportResponse>('/reports', input).then((r) => r.report),
};

export const adminApi = {
  cities: (status: T.CityStatus = 'pending') =>
    get<T.AdminListCitiesResponse>('/admin/cities', { status }).then((r) => r.cities),
  approveCity: (id: string, input: T.ApproveCityInput = {}) =>
    post<T.ApproveCityResponse>(`/admin/cities/${id}/approve`, input),
  rejectCity: (id: string) => post<T.RejectCityResponse>(`/admin/cities/${id}/reject`),
  mergeCity: (id: string, input: T.MergeCityInput) =>
    post<T.MergeCityResponse>(`/admin/cities/${id}/merge`, input),
  reports: (status: T.ReportStatus = 'open') =>
    get<T.AdminListReportsResponse>('/admin/reports', { status }).then((r) => r.reports),
  resolveReport: (id: string, input: T.ResolveReportInput) =>
    post<T.ResolveReportResponse>(`/admin/reports/${id}/resolve`, input),
  dismissReport: (id: string, input: T.DismissReportInput) =>
    post<T.DismissReportResponse>(`/admin/reports/${id}/dismiss`, input),
  users: (query = '') =>
    get<T.AdminListUsersResponse>('/admin/users', query ? { query } : {}).then((r) => r.users),
  deactivateUser: (id: string) =>
    post<T.AdminDeactivateUserResponse>(`/admin/users/${id}/deactivate`),
  deactivateService: (id: string) =>
    post<T.AdminDeactivateServiceResponse>(`/admin/services/${id}/deactivate`),
  runJobs: () => post<T.RunJobsResponse>('/admin/jobs/run').then((r) => r.jobs),
};
