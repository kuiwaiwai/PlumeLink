import {hubDesign,type HubAppearance} from "./design";
import {baseStyle} from "./styles";
import type {WidgetOptions} from "./options-schema";
import {defaultActionKeys,defaultLaunchItems} from './actions';
export {hubTimeZones,widgetOptionsSchema,legacyWidgetOptionsSchema} from "./options-schema";
export type {WidgetOptions} from "./options-schema";

export type ResolvedWidgetOptions=Required<Omit<WidgetOptions,'imageAsset'|'showBorder'|'petAsset'|'petSheet'|'backgroundColor'|'accentColor'|'textColor'|'mutedColor'|'padding'|'valueFontSize'|'titleFontSize'|'actionIconSize'>> & Pick<WidgetOptions,'imageAsset'|'showBorder'|'petAsset'|'petSheet'|'backgroundColor'|'accentColor'|'textColor'|'mutedColor'|'padding'|'valueFontSize'|'titleFontSize'|'actionIconSize'>;
export const defaultWidgetOptions: ResolvedWidgetOptions = {
  calendarMonday:true,calendarAdjacent:true,calendarWeekends:true,countdownDate:"2030-01-01",countdownAnnual:false,countdownIncludeToday:false,
  imageFit:'cover',imageScale:100,imageX:0,imageY:0,
  petScale:75,petMotion:true,petWander:true,petFollow:true,petPixelated:false,petFps:8,petState:'auto',petInteraction:'waving',
  followBoardColors:false,variant:"",cornerRadius:20,fontFamily:"system",fontWeight:500,chartHeight:48,chartStroke:2,chartFill:9,controlLayout:"auto",buttonShape:"rounded",
  surface: "filled", showIcon: true, verticalAlign: "center", subtitle: "",
  unitSystem: "binary", networkUnit: "bytes", showUnit: true, warningEnabled: true,
  historySamples: 60, chartGrid: true, hourCycle: "system", timeZone: "local",
  showWeekday: false, dateStyle: "short", textStyle: "body", textOverflow: "fit",
  activation: "tap", mediaButtons: "full", showControlLabels: false, volumeSteps: 1,
  mediaArtwork:true,mediaArtist:true,mediaSource:true,mediaTimeline:true,volumeStyle:'buttons',
  mediaCoverShare:46,mediaPosition:'auto',mediaOrder:['title','artist','album'],mediaTitleLines:2,mediaAlbum:false,mediaTimeMode:'elapsed',mediaActivation:'tap',
  metricFields:['networkIn','disk'],actionKeys:defaultActionKeys(),launchItems:defaultLaunchItems(),showKeyLabels:true,showKeyShortcuts:false,
  volumeLimit:100,volumeShowValue:true,volumeShowMute:true,clockCaption:'',clockShowDate:true,secondTimeZone:'Asia/Tokyo',secondCity:'',checklist:[],
  connectionShowRoute:true,connectionShowLatency:true,connectionAction:'details',timerMinutes:25,timerBreakMinutes:5,timerAutoBreak:false,
};
export const widgetColorKeys=["backgroundColor","accentColor","textColor","mutedColor"] as const;
export function widgetOptions(widget: {kind?:string;options?: WidgetOptions},appearance?:HubAppearance): ResolvedWidgetOptions {
  const style=baseStyle(widget.kind||"",widget.options?.variant),preset=hubDesign.presets[appearance?.preset||"system"];
  const defaults={...style?.options};
  if(appearance?.surfaceColor)delete defaults.backgroundColor;
  if(widget.options?.followBoardColors){
    for(const key of widgetColorKeys)delete defaults[key];
  }
  return {...defaultWidgetOptions,cornerRadius:appearance?.cornerRadius??preset.radius,fontFamily:appearance?.fontFamily||preset.fontFamily,...defaults,variant:style?.id||"", ...widget.options};
}
