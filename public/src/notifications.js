const KEY = 'sugar:server-notifications:v1';
export function countUnread(previous, messages, status) {
  const unread = { ...previous };
  for (const message of messages) {
    const id = String(message.channel_id);
    if (message.user_id === status.userId) continue;
    if (status.viewing && String(status.channel) === id) unread[id] = 0;
    else unread[id] = (unread[id] || 0) + 1;
  }
  if (status.viewing && status.channel !== null) unread[String(status.channel)] = 0;
  return unread;
}
export function createNotifications() {
  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)); } catch {}
  state ||= { prefs: {}, unread: {}, cursor: null, userId: null };
  let busy = false;
  let listeners = new Set();
  const publish = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    listeners.forEach(fn => fn());
  };
  return {
    snapshot() {
      const adapter = window.sugarChatBridge;
      const servers = adapter?.servers() || [];
      return servers.map(server => ({ ...server, enabled: !!state.prefs[server.id],
        unread: server.id === 'sugar-hq' ? Object.values(state.unread).reduce((a, b) => a + b, 0) : 0 }));
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async toggle(id, enabled) {
      state.prefs[id] = enabled; publish();
      if (enabled && 'Notification' in window && Notification.permission === 'default') {
        await Notification.requestPermission();
      }
    },
    async poll() {
      const adapter = window.sugarChatBridge;
      if (!adapter || busy) return;
      const status = adapter.status();
      if (!status.live || !status.signedIn) { publish(); return; }
      if (state.userId !== status.userId) {
        state.userId = status.userId; state.cursor = null; state.unread = {};
      }
      busy = true;
      try {
        const messages = await adapter.messages(state.cursor);
        if (state.cursor === null) {
          state.cursor = messages.length ? Math.max(...messages.map(m => Number(m.id))) : 0;
        } else {
          state.unread = countUnread(state.unread, messages, status);
          for (const message of messages) {
            state.cursor = Math.max(state.cursor, Number(message.id));
            const seen = status.viewing && String(status.channel) === String(message.channel_id);
            if (!seen && message.user_id !== status.userId && state.prefs['sugar-hq'] &&
                'Notification' in window && Notification.permission === 'granted') {
              const notification = new Notification('Sugar HQ', {
                body: message.content || 'New message', tag: `sugar-message-${message.id}`,
              });
              notification.onclick = () => { window.focus(); window.sugarGo('chat'); notification.close(); };
            }
          }
        }
        state.unread = countUnread(state.unread, [], status);
        publish();
      } catch { /* Existing account UI owns authentication/network errors. */ }
      finally { busy = false; }
    },
    refresh() { publish(); },
  };
}
