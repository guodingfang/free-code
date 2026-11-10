export default {
  attrs: [
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'Input',
      label: '标题',
      name: 'title',
      props: { placeholder: '描述列表标题（可选）' },
    },
    {
      type: 'Input',
      label: '右侧文字',
      name: 'extra',
      props: { placeholder: '标题右侧的操作文字（可选）' },
    },
    {
      type: 'Switch',
      label: '带边框',
      name: 'border',
    },
    {
      type: 'InputNumber',
      label: '每行列数',
      name: 'column',
      props: { min: 1 },
    },
    {
      type: 'Select',
      label: '方向',
      name: 'direction',
      props: {
        options: [
          { label: '水平', value: 'horizontal' },
          { label: '垂直', value: 'vertical' },
        ],
      },
    },
    {
      type: 'Select',
      label: '尺寸',
      name: 'size',
      props: {
        options: [
          { label: '默认', value: '' },
          { label: '小', value: 'small' },
          { label: '大', value: 'large' },
        ],
      },
    },
    {
      type: 'Input',
      label: '标签宽度',
      name: 'labelWidth',
      props: { placeholder: '如 120px，留空自适应' },
    },
    {
      type: 'Title',
      label: '数据配置',
      key: 'data',
    },
    {
      type: 'function',
      key: 'dataField',
      label: '数据字段',
      name: 'dataField',
      rendererName: 'ResponseFieldSelect',
      props: { field: 'dataField' },
      help: '接口返回本身是数组时可留空；条目留空时用首行的标量字段自动成项。',
    },
    {
      type: 'function',
      key: 'descriptionsItems',
      label: '描述条目',
      name: 'items',
      rendererName: 'RowsEditor',
      props: {
        dndType: 'DESCRIPTIONS_ITEMS',
        addLabel: '+ 添加条目',
        newRow: { label: '标签', field: '', value: '', span: 1 },
        fields: [
          { key: 'label', placeholder: '标签' },
          { key: 'span', placeholder: '占列数', type: 'number' },
          { key: 'field', placeholder: '数据字段（从接口首行取值）', span: 2 },
          { key: 'value', placeholder: '静态值（未绑数据源时展示）', span: 2 },
        ],
      },
    },
  ],
  config: {
    props: {
      title: '',
      extra: '',
      border: false,
      column: 3,
      direction: 'horizontal',
      size: '',
      labelWidth: '',
      dataField: '',
      items: [
        { label: '订单号', value: 'SO-20240101-001', span: 1 },
        { label: '客户名称', value: '华东供应链有限公司', span: 1 },
        { label: '订单状态', value: '待发货', span: 1 },
        { label: '下单时间', value: '2024-01-01 10:20', span: 1 },
      ],
    },
    style: {
      boxSizing: 'border-box',
      padding: 'var(--spacing-lg)',
      backgroundColor: 'var(--background-color)',
    },
    events: [],
    api: {},
  },
};
