import type { VNode } from 'vue';
import TabSetting from './TabSetting';
import TableColumns from './TableColumns';
import SeriesEditor from './SeriesEditor';
import DataArrayEditor from './DataArrayEditor';
import PieDataEditor from './PieDataEditor';
import ChartGridEditor from './ChartGridEditor';
import FieldNameSelect from './FieldNameSelect';
import SelectOptionsEditor from './SelectOptionsEditor';

export const customRenderers: Record<string, (formData: any) => VNode> = {
  TabSetting: (formData: any) => <TabSetting formData={formData} />,
  TableColumns: (formData: any) => <TableColumns v-model={formData.columns} {...formData.props} />,
  SeriesEditor: (formData: any) => <SeriesEditor formData={formData} />,
  DataArrayEditor: (formData: any) => <DataArrayEditor formData={formData} />,
  PieDataEditor: (formData: any) => <PieDataEditor formData={formData} />,
  ChartGridEditor: (formData: any) => <ChartGridEditor formData={formData} />,
  FieldNameSelect: (formData: any) => <FieldNameSelect formData={formData} />,
  SelectOptionsEditor: (formData: any) => <SelectOptionsEditor formData={formData} />,
};
