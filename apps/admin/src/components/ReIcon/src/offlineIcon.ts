// 这里存放本地图标，在 src/layout/index.vue 文件中加载，避免在首启动加载
import { getSvgInfo } from "@pureadmin/utils";
import { addIcon } from "@iconify/vue/dist/offline";

// https://icon-sets.iconify.design/ep/?keyword=ep
import EpHomeFilled from "~icons/ep/home-filled?raw";
import EpDataBoard from "~icons/ep/data-board?raw";
import EpDocument from "~icons/ep/document?raw";
import EpFiles from "~icons/ep/files?raw";
import EpMemo from "~icons/ep/memo?raw";
import EpUser from "~icons/ep/user?raw";
import EpUserFilled from "~icons/ep/user-filled?raw";
import EpSetting from "~icons/ep/setting?raw";
import EpTools from "~icons/ep/tools?raw";
import EpDelete from "~icons/ep/delete?raw";
import EpMonitor from "~icons/ep/monitor?raw";
import EpBriefcase from "~icons/ep/briefcase?raw";
import EpDocumentCopy from "~icons/ep/document-copy?raw";
import EpNotebook from "~icons/ep/notebook?raw";
import EpPicture from "~icons/ep/picture?raw";
import EpBrush from "~icons/ep/brush?raw";
import EpConnection from "~icons/ep/connection?raw";
import EpCoin from "~icons/ep/coin?raw";
import EpKey from "~icons/ep/key?raw";
import EpMenu from "~icons/ep/menu?raw";
import EpCalendar from "~icons/ep/calendar?raw";
import EpBox from "~icons/ep/box?raw";
import EpCollection from "~icons/ep/collection?raw";
import EpOperation from "~icons/ep/operation?raw";
import EpCpu from "~icons/ep/cpu?raw";

// https://icon-sets.iconify.design/ri/?keyword=ri
import RiSearchLine from "~icons/ri/search-line?raw";
import RiInformationLine from "~icons/ri/information-line?raw";

const icons = [
  // Element Plus Icon: https://github.com/element-plus/element-plus-icons
  ["ep/home-filled", EpHomeFilled],
  ["ep/data-board", EpDataBoard],
  ["ep/document", EpDocument],
  ["ep/files", EpFiles],
  ["ep/memo", EpMemo],
  ["ep/user", EpUser],
  ["ep/user-filled", EpUserFilled],
  ["ep/setting", EpSetting],
  ["ep/tools", EpTools],
  ["ep/delete", EpDelete],
  ["ep/monitor", EpMonitor],
  ["ep/briefcase", EpBriefcase],
  ["ep/document-copy", EpDocumentCopy],
  ["ep/notebook", EpNotebook],
  ["ep/picture", EpPicture],
  ["ep/brush", EpBrush],
  ["ep/connection", EpConnection],
  ["ep/coin", EpCoin],
  ["ep/key", EpKey],
  ["ep/menu", EpMenu],
  ["ep/calendar", EpCalendar],
  ["ep/box", EpBox],
  ["ep/collection", EpCollection],
  ["ep/operation", EpOperation],
  ["ep/cpu", EpCpu],
  // Remix Icon: https://github.com/Remix-Design/RemixIcon
  ["ri/search-line", RiSearchLine],
  ["ri/information-line", RiInformationLine]
];

// 本地菜单图标，后端在路由的 icon 中返回对应的图标字符串并且前端在此处使用 addIcon 添加即可渲染菜单图标
icons.forEach(([name, icon]) => {
  addIcon(name as string, getSvgInfo(icon as string));
});

/**
 * 已注册的本地图标名（iconify 写法 `ep:document`）。
 *
 * 给 IconPicker 当本地兜底候选：这里列出的图标离线也能渲染（`useRenderIcon` 对斜杠名走
 * IconifyIconOffline），排在在线结果之前，避免用户先选到只有联网才显示得出来的图标。
 * 单一真值仍是上面的 `icons` 数组 —— 加图标只改那一处。
 */
export const OFFLINE_ICON_NAMES: string[] = icons.map(([name]) => String(name).replace('/', ':'));

