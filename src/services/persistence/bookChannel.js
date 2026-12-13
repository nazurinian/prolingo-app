export const bookWindowId = globalThis.crypto?.randomUUID?.();
// A missing messaging API must never turn an already committed write into a failure.
export function openBookChannel(name) {
  try { return new BroadcastChannel(name); }
  catch {
    const key = 'prolingo:signal:' + name;
    const channel = {
      postMessage(data) {
        try { localStorage.setItem(key, JSON.stringify({ id: crypto.randomUUID(), data })); }
        catch { /* Durable route and snapshot checks remain authoritative. */ }
      },
      close() { window.removeEventListener('storage', receive); }
    };
    function receive(event) {
      if (event.key !== key || !event.newValue) return;
      try { channel.onmessage?.({ data: JSON.parse(event.newValue).data }); }
      catch { /* Ignore malformed advisory signals. */ }
    }
    window.addEventListener('storage', receive);
    return channel;
  }
}
