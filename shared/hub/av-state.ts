import {z} from 'zod';
const text=(maximum:number)=>z.string().max(maximum).refine(value=>!/[\x00-\x1f\x7f]/.test(value));
const identifier=z.string().regex(/^[a-f0-9]{32}$/);
const milliseconds=z.number().int().min(0).max(604800000).nullable();
const media=z.discriminatedUnion('state',[
 z.object({state:z.enum(['loading','empty','unavailable','unsupported'])}).strict(),
 z.object({state:z.literal('ready'),session:identifier,item:identifier.optional(),app:text(160),title:text(320),artist:text(192),album:text(192),playing:z.boolean(),positionMs:milliseconds,durationMs:milliseconds,artwork:identifier.nullable(),controls:z.object({playpause:z.boolean(),previous:z.boolean(),next:z.boolean()}).strict()}).strict(),
]);
const volume=z.discriminatedUnion('state',[
 z.object({state:z.enum(['loading','unavailable'])}).strict(),
 z.object({state:z.literal('ready'),level:z.number().int().min(0).max(100),muted:z.boolean(),endpoint:identifier}).strict(),
]);
export const avStateSchema=z.object({version:z.literal(1),timestamp:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),media,volume}).strict().refine(value=>value.media.state!=='ready'||value.media.positionMs===null||value.media.durationMs!==null&&value.media.positionMs<=value.media.durationMs);
export type HubAvState=z.infer<typeof avStateSchema>;
export type HubMediaState=HubAvState['media'];
export type HubVolumeState=HubAvState['volume'];
