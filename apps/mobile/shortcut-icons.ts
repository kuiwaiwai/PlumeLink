import { shortcuts } from "./shortcuts";
export { shortcutIconLabels, shortcutIconNames } from "../../shared/hub/icons";
export function defaultShortcutIcon(action: string) {
  if (action.startsWith("key:")) return "keyboard";
  return shortcuts.find(item => item.value === action)?.icon || "star";
}
