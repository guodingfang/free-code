export default {
  attrs: [
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'Switch',
      label: '显示图标',
      name: 'showIcon',
    },
    {
      type: 'Input',
      label: '图标地址',
      name: 'icon',
      props: { placeholder: '图片 URL，留空则不显示图标' },
    },
    {
      type: 'Input',
      label: '图标尺寸',
      name: 'iconSize',
      props: { placeholder: '如 98px' },
    },
    {
      type: 'Title',
      label: '数据配置',
      key: 'dataConfig',
    },
    {
      type: 'function',
      key: 'dataCardItems',
      label: '数据项',
      rendererName: 'DataCardItems',
    },
    {
      type: 'Input',
      label: '数据字段',
      name: 'dataField',
      props: { placeholder: '如 list，API 返回中数据数组的字段名；留空表示返回本身即数组' },
    },
    {
      type: 'Input',
      label: '标签字段',
      name: 'labelField',
      props: { placeholder: '如 name，API 记录中作为标签的字段名' },
    },
    {
      type: 'Input',
      label: '数值字段',
      name: 'valueField',
      props: { placeholder: '如 value，API 记录中作为数值的字段名' },
    },
    {
      type: 'Input',
      label: '空数据文案',
      name: 'emptyText',
      props: { placeholder: '暂无数据' },
    },
  ],
  config: {
    props: {
      showIcon: true,
      icon: '',
      iconSize: '98px',
      dataList: [
        { label: '访问量', value: '--' },
        { label: '转化率', value: '--' },
      ],
      dataField: '',
      labelField: 'label',
      valueField: 'value',
      emptyText: '暂无数据',
    },
    style: {
      boxSizing: 'border-box',
      padding: 'var(--spacing-xl)',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'var(--border-color)',
      backgroundColor: 'var(--background-color)',
    },
    events: [],
    api: {},
  },
};
