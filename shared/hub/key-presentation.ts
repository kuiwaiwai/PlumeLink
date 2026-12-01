import type {HubActionKey,HubLaunchItem} from './actions';
export function hubKeyHint(item:HubActionKey|HubLaunchItem):string {
 if(!('steps' in item))return '';
 return item.steps.map(({command})=>command.type==='combo'?[...command.modifiers,command.key].join('+').toUpperCase():command.type==='key'?command.key.toUpperCase():'').filter(Boolean).join(' → ');
}
