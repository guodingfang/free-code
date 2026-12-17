import type { VNode } from 'vue';
import type { SchemaType } from '@free-code/types';
import TabSetting from './TabSetting';
import TableColumns from './TableColumns';
import SeriesEditor from './SeriesEditor';
import DataArrayEditor from './DataArrayEditor';
import PieDataEditor from './PieDataEditor';
import ChartGridEditor from './ChartGridEditor';
import ConfigFieldEditor from './ConfigFieldEditor';
import ResponseFieldSelect from './ResponseFieldSelect';
import PageElementSelect from './PageElementSelect';
import FieldNameSelect from './FieldNameSelect';
import DataCardItems from './DataCardItems';
import OptionsEditor from './OptionsEditor';
import RowsEditor from './RowsEditor';
import TableActionButtons from './TableActionButtons';
import JsonCodeField from './JsonCodeField';

/** 自定义渲染器：第二个参数是当前 schema item，需要按属性名读写的控件（如 FieldNameSelect）会用到 */
export const customRenderers: Record<string, (formData: any, item: SchemaType) => VNode> = {
  TabSetting: (formData: any) => <TabSetting formData={formData} />,
  TableColumns: (formData: any) => <TableColumns v-model={formData.columns} formData={formData} />,
  SeriesEditor: (formData: any) => <SeriesEditor formData={formData} />,
  DataArrayEditor: (formData: any) => <DataArrayEditor formData={formData} />,
  PieDataEditor: (formData: any) => <PieDataEditor formData={formData} />,
  ChartGridEditor: (formData: any) => <ChartGridEditor formData={formData} />,
  ConfigFieldEditor: (formData: any, item: SchemaType) => (
    <ConfigFieldEditor
      formData={formData}
      target={item.props?.target === 'chart' ? 'chart' : 'table'}
      help={item.help}
    />
  ),
  ResponseFieldSelect: (formData: any, item: SchemaType) => (
    <ResponseFieldSelect
      formData={formData}
      field={String(item.props?.field || 'dataField')}
      expect={item.props?.expect === 'object' ? 'object' : 'array'}
      help={item.help}
    />
  ),
  PageElementSelect: (formData: any, item: SchemaType) => <PageElementSelect formData={formData} item={item} />,
  FieldNameSelect: (formData: any, item: SchemaType) => <FieldNameSelect formData={formData} item={item} />,
  DataCardItems: (formData: any) => <DataCardItems formData={formData} />,
  OptionsEditor: (formData: any, item: SchemaType) => <OptionsEditor formData={formData} item={item} />,
  RowsEditor: (formData: any, item: SchemaType) => <RowsEditor formData={formData} item={item} />,
  JsonCodeField: (formData: any, item: SchemaType) => (
    <JsonCodeField
      formData={formData}
      field={String(item.props?.field || item.name || '')}
      label={String(item.label || item.props?.label || '')}
      help={item.help}
      height={String(item.props?.height || '180px')}
    />
  ),
  TableActionButtons: (formData: any) => (
    <TableActionButtons
      modelValue={formData.actionButtons}
      onUpdate:modelValue={(value: any) => (formData.actionButtons = value)}
    />
  ),
};
