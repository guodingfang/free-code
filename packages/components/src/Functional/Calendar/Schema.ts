const DEFAULT_TYPES = [
  { value: 1, label: '年度', backgroundColor: 'rgba(36, 176, 232, 0.16)', color: 'rgba(36, 176, 232, 1)' },
  { value: 3, label: '多月', backgroundColor: 'rgba(175, 83, 200, 0.16)', color: 'rgba(175, 83, 200, 1)' },
  { value: 4, label: '月度', backgroundColor: 'rgba(47, 194, 91, 0.16)', color: 'rgba(47, 194, 91, 1)' },
  { value: 5, label: '上旬', backgroundColor: 'rgba(85, 88, 241, 0.16)', color: 'rgba(85, 88, 241, 1)' },
  { value: 6, label: '中旬', backgroundColor: 'rgba(85, 88, 241, 0.16)', color: 'rgba(85, 88, 241, 1)' },
  { value: 7, label: '下旬', backgroundColor: 'rgba(85, 88, 241, 0.16)', color: 'rgba(85, 88, 241, 1)' },
  { value: 8, label: '日滚动', backgroundColor: 'rgba(220, 183, 39, 0.16)', color: 'rgba(220, 183, 39, 1)' },
  { value: 9, label: '月内', backgroundColor: 'rgba(235, 122, 30, 0.16)', color: 'rgba(235, 122, 30, 1)' },
];

export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Switch', label: '显示类型标签', name: 'showTags' },
    {
      type: 'Input',
      label: '单元格高度',
      name: 'cellHeight',
      props: { placeholder: '如 122px；留空按月份自动' },
      help: '留空时按当月行数自动取 100 / 122 / 156px，保证整月高度稳定。',
    },
    { type: 'Title', label: '数据', key: 'data' },
    {
      type: 'function',
      key: 'staticDataEditor',
      label: '静态数据',
      rendererName: 'JsonCodeField',
      props: { field: 'staticData' },
      help: '未绑定接口时使用：日期 → 类型值数组，如 {"2026-12-01":[8,9]}。',
    },
    {
      type: 'function',
      key: 'dataField',
      rendererName: 'ResponseFieldSelect',
      props: { field: 'dataField', expect: 'object' },
      help: '接口返回中承载「日期 → 类型值数组」的对象字段；返回本身即该对象时留空。',
    },
    { type: 'Title', label: '类型配置', key: 'types' },
    {
      type: 'function',
      key: 'calendarTypes',
      label: '类型列表',
      name: 'types',
      rendererName: 'RowsEditor',
      props: {
        dndType: 'CALENDAR_TYPES',
        addLabel: '+ 添加类型',
        hint: '值对应接口返回数组里的类型码；颜色可用 rgba / hex / var(--token)。',
        newRow: { value: '', label: '', backgroundColor: '', color: '' },
        fields: [
          { key: 'value', label: '类型值', placeholder: '值，如 1', span: 1 },
          { key: 'label', label: '标签', placeholder: '如 年度', span: 1 },
          {
            key: 'backgroundColor',
            label: '背景色',
            type: 'color',
            placeholder: 'rgba(36, 176, 232, 0.16)',
            span: 2,
          },
          { key: 'color', label: '文字色', type: 'color', placeholder: 'rgba(36, 176, 232, 1)', span: 2 },
        ],
      },
    },
  ],
  config: {
    props: {
      data: '',
      staticData: '',
      dataField: '',
      showTags: true,
      cellHeight: '',
      types: DEFAULT_TYPES,
    },
    style: { width: '100%', boxSizing: 'border-box' },
    api: {},
  },
  events: [
    { value: 'onDateSelect', name: '日期选择事件' },
    { value: 'onMonthChange', name: '月份切换事件' },
  ],
};
