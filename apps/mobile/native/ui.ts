import type { TouchContact } from "../gestures";

export type NativeControl = {
  kind: "hub-grid" | "hub-tile" | "button" | "action-row" | "text" | "notice" | "heading" | "row" | "column" | "strip" | "switch" | "slider" | "pad" | "dpad" | "mic" | "edit" | "progress" | "window";
  calendar?:import("../../../shared/hub/calendar").CalendarReading;
  clockHour?:number;
  clockMinute?:number;
  clockSecond?:number;
  appearance?:import("../../../shared/hub/design").HubAppearance;
  items?: NativeControl[];
  fields?: {label:string;value:string;unit:string;secondary?:string;unitBefore?:boolean;percent?:number}[];
  connected?: boolean;
  link?: {status:string;route:string;delay:string;icon:string};
  sampledAt?: number;
  avSampledAt?: number;
  timer?: {remaining:number;total:number;running:boolean;rest:boolean};
  media?:import("../../../shared/hub/av-state").HubMediaState;
  volume?:import("../../../shared/hub/av-state").HubVolumeState;
  slider?:NativeControl;
  columns?: number;
  rows?: number;
  fill?: boolean;
  frame?:import("../../../shared/hub/flow-layout").FlowFrame;
  flowWidth?:number;
  flowHeight?:number;
  flowFitHeight?:number;
  pageCount?: number;
  pageIndex?: number;
  clockFormat?:string;
  column?: number;
  row?: number;
  columnSpan?: number;
  rowSpan?: number;
  preview?: boolean;
  span?: number;
  height?: string;
  color?: string;
  presentation?: string;
  history?: number[];
  warning?: boolean;
  percent?: boolean;
  align?: string;
  fontSize?: string;
  showLabel?: boolean;
  options?: import("../../../shared/hub/options").WidgetOptions & {petRuntime?:import("../../../shared/hub/pet").PetState};
  unit?: string;
  unitBefore?: boolean;
  secondary?: string;
  guarded?: boolean;
  accessibilityLabel?: string;
  editable?: boolean;
  disclosure?: boolean;
  groupStart?: boolean;
  tone?: "error" | "success" | "neutral";
  id: string;
  actionId?: string;
  submitAction?: string;
  label?: string;
  detail?: string;
  icon?: string;
  iconOnly?: boolean;
  hint?: string;
  activateLabel?: string;
  status?: string;
  selected?: boolean;
  value?: string | number | boolean;
  max?:number;
  reportedValue?:number;
  revision?: number;
  enabled?: boolean;
  maxLines?: number;
  children?: NativeControl[];
};

export function recoveryActionId(action: "keep" | "delete" | "confirm-delete" | "cancel-delete" | "expand" | "collapse", file: { id: string; version: string }) {
  return "unfinished-" + action + "-" + file.id + "-" + file.version;
}

export const text = (id: string, label: string): NativeControl => ({ kind: "text", id, label });
export const heading = (id: string, label: string): NativeControl => ({ kind: "heading", id, label });
export const row = (id: string, ...children: NativeControl[]): NativeControl => ({ kind: "row", id, children });

export type NativePointer = {
  phase: "down" | "move" | "up" | "cancel" | "lost";
  target: "pad" | "mic";
  pointerId: number;
  x: number;
  y: number;
  width: number;
  primary: boolean;
};

export type NativePointerMoveBatch = { target: "pad"; phase: "move-batch"; contacts: TouchContact[] };

export function asPointerEvent(point: NativePointer): PointerEvent {
  return {
    pointerType: "touch",
    pointerId: point.pointerId,
    button: 0,
    isPrimary: point.primary,
    clientX: point.x,
    clientY: point.y,
    currentTarget: {
      setPointerCapture() {},
      getBoundingClientRect: () => ({ left: 0, right: point.width, width: point.width }),
    },
  } as unknown as PointerEvent;
}
