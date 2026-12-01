import { onScopeDispose, ref } from "vue";
import type { AndroidBridge } from "../native/bridge";

export function useConnectionRoutes(native: AndroidBridge | undefined, options: {
  ready(): boolean; draft(): string; release(): void; resume(): void;
}) {
  const automatic = ref(true), canWake = ref(false), waking = ref(false), message = ref("");
  let pending = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  function rejected(event?: Event) {
    if (event && (event as CustomEvent<{ request?: string }>).detail?.request !== pending) return;
    clearTimeout(timer); timer = undefined;
    if (pending) { pending = ""; options.resume(); }
  }
  function refresh() {
    try {
      const state = JSON.parse(native?.getConnectionRoutesState?.() || "{}");
      automatic.value = state.automatic !== false;
      canWake.value = state.canWake === true;
      waking.value = state.waking === true;
      message.value = typeof state.message === "string" ? state.message.slice(0, 512) : "";
    } catch { /* Keep the last valid snapshot. */ }
  }
  function proposal(event: Event) {
    const request = (event as CustomEvent<unknown>).detail;
    if (pending || !request || typeof request !== "object" || !("request" in request)
        || typeof request.request !== "string" || !/^[a-f0-9-]{36}$/.test(request.request)
        || !options.ready() || !native?.completeConnectionRoute) return;
    options.release();
    pending = request.request;
    timer = setTimeout(() => rejected(), 2000);
    native.completeConnectionRoute(request.request, options.draft());
  }
  function toggle(enabled: boolean) { native?.setAutomaticConnection?.(enabled); refresh(); }
  function wake() { if (canWake.value && !waking.value) native?.wakeComputer?.(); refresh(); }
  refresh();
  window.addEventListener("plumelink-routes-state", refresh);
  window.addEventListener("plumelink-route-proposal", proposal);
  window.addEventListener("plumelink-route-rejected", rejected);
  onScopeDispose(() => {
    window.removeEventListener("plumelink-routes-state", refresh);
    window.removeEventListener("plumelink-route-proposal", proposal);
    window.removeEventListener("plumelink-route-rejected", rejected);
    clearTimeout(timer);
  });
  return { automatic, canWake, waking, message, toggle, wake, refresh };
}
