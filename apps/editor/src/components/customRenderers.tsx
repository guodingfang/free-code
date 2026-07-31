import type { VNode } from 'vue';
import TabSetting from './TabSetting';
import TableColumns from './TableColumns';
import SeriesEditor from './SeriesEditor';
import DataArrayEditor from './DataArrayEditor';
import PieDataEditor from './PieDataEditor';

export const customRenderers: Record<string, (formData: any) => VNode> = {
  TabSetting: (formData: any) => <TabSetting formData={formData} />,
  TableColumns: (formData: any) => <TableColumns v-model={formData.columns} {...formData.props} />,
  SeriesEditor: (formData: any) => <SeriesEditor formData={formData} />,
  DataArrayEditor: (formData: any) => <DataArrayEditor formData={formData} />,
  PieDataEditor: (formData: any) => <PieDataEditor formData={formData} />,
};
