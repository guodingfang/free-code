// 组件
export { RenderIcon } from './RenderIcon';

// 工具函数
export { isIconifyName } from './utils';

// 组件类型 → Lucide 图标名（编辑器组件库与 flow 数据流总览共用）
export { componentIconMap } from './componentIconMap';

// 重导出 lucide 图标，外部可直接 `import { Home, Settings } from '@free-code/icons'`
export * from 'lucide-vue-next';
