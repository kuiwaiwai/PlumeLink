import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { effectScope, type EffectScope } from "vue";
import { useConnectionRoutes } from "../apps/mobile/composables/useConnectionRoutes";
import type { AndroidBridge } from "../apps/mobile/native/bridge";

let scope: EffectScope, events: EventTarget;
const request = "11111111-2222-3333-4444-555555555555";
beforeEach(() => { vi.useFakeTimers(); scope = effectScope(); events = new EventTarget(); vi.stubGlobal("window", events); });
afterEach(() => { scope.stop(); vi.useRealTimers(); vi.unstubAllGlobals(); });
function setup(ready = true) {
  const native = { getConnectionRoutesState: vi.fn(() => JSON.stringify({ automatic: true, canWake: true, waking: false })),
    completeConnectionRoute: vi.fn(), wakeComputer: vi.fn(), setAutomaticConnection: vi.fn() };
  const options = { ready: vi.fn(() => ready), draft: () => "draft\n中文", release: vi.fn(), resume: vi.fn() };
  const model = scope.run(() => useConnectionRoutes(native as unknown as AndroidBridge, options))!;
  const propose = (value = request) => events.dispatchEvent(new CustomEvent("plumelink-route-proposal", { detail: { request: value } }));
  return { native, options, model, propose };
}
it("defers transport changes during input, file transfers or recording without suspending the connection", () => {
  const { native, options, propose } = setup(false); propose();
  expect(options.release).not.toHaveBeenCalled(); expect(native.completeConnectionRoute).not.toHaveBeenCalled();
});
it("releases old input once and preserves an unsent multiline draft", () => {
  const { native, options, propose } = setup(); propose(); propose();
  expect(options.release).toHaveBeenCalledOnce();
  expect(native.completeConnectionRoute).toHaveBeenCalledExactlyOnceWith(request, "draft\n中文");
});
it("resumes the original connection when native validation rejects the exact proposal", () => {
  const { options, propose } = setup(); propose();
  events.dispatchEvent(new CustomEvent("plumelink-route-rejected", { detail: { request: "other" } }));
  expect(options.resume).not.toHaveBeenCalled();
  events.dispatchEvent(new CustomEvent("plumelink-route-rejected", { detail: { request } }));
  expect(options.resume).toHaveBeenCalledOnce();
});
it("a lost handover response cannot leave the old connection suspended forever", async () => {
  const { options, propose } = setup(); propose(); await vi.advanceTimersByTimeAsync(2001);
  expect(options.resume).toHaveBeenCalledOnce();
  propose(); expect(options.release).toHaveBeenCalledTimes(2);
  scope.stop(); await vi.advanceTimersByTimeAsync(3000); expect(options.resume).toHaveBeenCalledOnce();
});
it("only permits wake actions for a saved available target and reads updated state", () => {
  const { native, model } = setup(); model.wake(); expect(native.wakeComputer).toHaveBeenCalledOnce();
  native.getConnectionRoutesState.mockReturnValue(JSON.stringify({ automatic: false, canWake: true, waking: true }));
  events.dispatchEvent(new Event("plumelink-routes-state")); model.wake();
  expect(native.wakeComputer).toHaveBeenCalledOnce(); expect(model.automatic.value).toBe(false);
});
