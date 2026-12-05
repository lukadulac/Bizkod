import type { Job } from '../../app-context.js';
import { createFilesService } from './files.service.js';

/** Deletes pending uploads older than PENDING_FILE_TTL_HOURS (storage object and row). */
export const cleanupPendingFiles: Job = (ctx) => createFilesService(ctx).cleanupPending();
