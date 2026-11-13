/**
 * TombFinder System-Wide Real-Time Activity Synchronization Bus
 * Enables instant multi-tab, multi-window, and inter-component synchronization
 * for all system mutations (OCR Tasks, Deceased Registry, Plot Map, Team & Analytics).
 */

export type ActivitySyncType =
  | 'ALL_SYNC'
  | 'OCR_MUTATED'
  | 'RECORD_MUTATED'
  | 'PLOT_MUTATED'
  | 'CEMETERY_MUTATED'
  | 'USER_MUTATED'
  | 'ACTIVITY_MUTATED';

export interface ActivitySyncEvent {
  type: ActivitySyncType;
  action: 'create' | 'update' | 'delete' | 'verify' | 'import' | 'refresh';
  timestamp: number;
  entityId?: string | number;
  detail?: string;
  sourceTabId: string;
}

const TAB_ID = typeof crypto !== 'undefined' && crypto.randomUUID
  ? crypto.randomUUID()
  : `tab_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;

const CHANNEL_NAME = 'tombfinder_activity_sync';

let broadcastChannel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
  } catch (err) {
    console.warn('[SystemSync] BroadcastChannel init warning:', err);
  }
}

/**
 * Broadcasts an activity event to all other open tabs and components in real time.
 */
export function broadcastActivityMutation(
  type: ActivitySyncType,
  action: ActivitySyncEvent['action'] = 'update',
  entityId?: string | number,
  detail?: string
) {
  const event: ActivitySyncEvent = {
    type,
    action,
    timestamp: Date.now(),
    entityId,
    detail,
    sourceTabId: TAB_ID
  };

  // 1. Post via BroadcastChannel
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage(event);
    } catch (err) {
      console.warn('[SystemSync] postMessage error:', err);
    }
  }

  // 2. Storage fallback for cross-tab notification
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem('tombfinder_sync_ping', JSON.stringify(event));
    } catch {}
  }

  // 3. Dispatch in current window as well
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('tombfinder:local-sync', { detail: event }));
    } catch {}
  }
}

/**
 * Subscribes to activity mutations across all open tabs, windows, and local actions.
 */
export function subscribeToActivitySync(
  callback: (event: ActivitySyncEvent) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  // BroadcastChannel listener (other tabs)
  const handleBcMessage = (e: MessageEvent) => {
    if (e.data && e.data.sourceTabId !== TAB_ID) {
      callback(e.data);
    }
  };

  if (broadcastChannel) {
    broadcastChannel.addEventListener('message', handleBcMessage);
  }

  // Storage listener fallback (other tabs)
  const handleStorage = (e: StorageEvent) => {
    if (e.key === 'tombfinder_sync_ping' && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        if (parsed.sourceTabId !== TAB_ID) {
          callback(parsed);
        }
      } catch {}
    }
  };
  window.addEventListener('storage', handleStorage);

  // Local CustomEvent listener (same tab)
  const handleLocalSync = (e: Event) => {
    const customEvent = e as CustomEvent<ActivitySyncEvent>;
    if (customEvent.detail) {
      callback(customEvent.detail);
    }
  };
  window.addEventListener('tombfinder:local-sync', handleLocalSync);

  return () => {
    if (broadcastChannel) {
      broadcastChannel.removeEventListener('message', handleBcMessage);
    }
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('tombfinder:local-sync', handleLocalSync);
  };
}

