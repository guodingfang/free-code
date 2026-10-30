export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'Select',
      label: '尺寸',
      name: 'size',
      props: {
        // 传空串即默认尺寸；EP 的 small 开关已废弃，小型分页统一走这里
        options: [
          { label: '默认', value: '' },
          { label: '大', value: 'large' },
          { label: '小', value: 'small' },
        ],
      },
    },
    {
      type: 'Switch',
      label: '显示背景色',
      name: 'background',
    },
    {
      type: 'function',
      key: 'pageSize',
      label: '每页条数',
      name: 'pageSize',
      rendererName: 'FieldNameSelect',
      props: {
        valueMode: 'expression',
        allowCreate: false,
        allowLiteral: true,
        placeholder: '选择变量',
        literalPlaceholder: '数字',
      },
    },
    {
      type: 'function',
      key: 'total',
      label: '总条数',
      name: 'total',
      rendererName: 'FieldNameSelect',
      props: {
        valueMode: 'expression',
        allowCreate: false,
        allowLiteral: true,
        placeholder: '选择变量',
        literalPlaceholder: '数字',
      },
    },
    {
      type: 'InputNumber',
      label: '总页数',
      name: 'pageCount',
    },
    {
      type: 'function',
      key: 'currentPage',
      label: '当前页',
      name: 'currentPage',
      rendererName: 'FieldNameSelect',
      props: {
        valueMode: 'expression',
        allowCreate: false,
        allowLiteral: true,
        placeholder: '选择变量',
        literalPlaceholder: '数字',
      },
    },
    {
      type: 'Input',
      label: '分页布局',
      name: 'layout',
      props: { placeholder: '如 prev, pager, next, jumper, ->, total' },
    },
    {
      type: 'Switch',
      label: '禁用',
      name: 'disabled',
    },
    {
      type: 'Switch',
      label: '单页时隐藏',
      name: 'hideOnSinglePage',
    },
  ],
  config: {
    props: {
      size: '',
      background: false,
      pageSize: 10,
      total: 100,
      pageCount: undefined,
      currentPage: 1,
      layout: 'prev, pager, next, jumper, ->, total',
      disabled: false,
      hideOnSinglePage: false,
    },
    style: {
      backgroundColor: 'var(--background-color)',
    },
  },
  // 组件事件：页码或每页条数变化后触发，$event = { currentPage, pageSize }
  events: [{ value: 'onChange', name: '分页变化事件' }],
};
