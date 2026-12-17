// Main window only: notices shown once after an update that changed stored data.
import { noticeQueue } from './queue';

export {
  createNoticeQueue,
  NOTICES_FILE,
  type NoticeIo,
  type NoticeQueue,
  noticeQueue,
  sanitizeNotices,
  withNotices,
} from './queue';
export { CHARACTER_NAMES_NOTICE, NOTICES, type Notice, type NoticeAction } from './registry';

export const useNotices = noticeQueue.useNotices;
export const loadNotices = () => noticeQueue.load();
export const queueNotices = (ids: readonly string[]) => noticeQueue.queue(ids);
export const dismissNotice = (id: string) => noticeQueue.dismiss(id);
