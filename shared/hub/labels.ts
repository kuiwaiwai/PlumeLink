import {t} from '../i18n';
import {metricNames} from './model';
import catalog from './catalog.json';
const titles=new Set<string>([...metricNames,...Object.values(catalog.kinds).map(kind=>kind.label),'向上','向下','向左','向右','确认','CPU','内存','接收','磁盘','系统概览','快捷操作','快捷启动','连接状态','截图','桌面','切换','锁屏','浏览器','终端','文件','音乐']);
export function displayHubTitle(value:string){return titles.has(value)?t(value as Parameters<typeof t>[0]):value;}
