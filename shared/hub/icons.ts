import type { t } from "../i18n";
import labels from "./icon-catalog.json";
export const shortcutIconLabels=labels as Record<string,Parameters<typeof t>[0]>;
export const shortcutIconNames=Object.keys(shortcutIconLabels);
