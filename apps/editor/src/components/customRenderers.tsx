import type { VNode } from 'vue';
import TabSetting from './TabSetting';
import TableColumns from './TableColumns';

/**
 * Schema 自定义渲染器注册表
 * 将 rendererName 映射到实际的 Vue 组件
 * 当 PropsConfig 遇到 type: 'function' + rendererName 时，从这里查找并渲染
 */
export const customRenderers: Record<string, (formData: any) => VNode> = {
  TabSetting: (formData: any) => <TabSetting formData={formData} />,
  TableColumns: (formData: any) => <TableColumns v-model={formData.columns} {...formData.props} />,
};
