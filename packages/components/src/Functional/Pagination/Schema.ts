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
        options: [
          { label: '默认', value: '' },
          { label: 'large', value: 'large' },
          { label: 'default', value: 'default' },
          { label: 'small', value: 'small' },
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
      props: { placeholder: 'layout of Pagination, elements separated' },
    },
    {
      type: 'Input',
      label: '附加尺寸挂载目标',
      name: 'appendSizeTo',
      props: { placeholder: 'which element the size dropdown appends ' },
    },
    {
      type: 'Input',
      label: '上一页文字',
      name: 'prevText',
      props: { placeholder: 'text for the prev button' },
    },
    {
      type: 'Input',
      label: '下一页文字',
      name: 'nextText',
      props: { placeholder: 'text for the next button' },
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
    {
      type: 'Switch',
      label: '小型分页',
      name: 'small',
    },
    {
      type: 'TextArea',
      label: '内容',
      name: 'content',
      props: { placeholder: '组件默认插槽里的文本内容' },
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
      appendSizeTo: '',
      prevText: '',
      nextText: '',
      disabled: false,
      hideOnSinglePage: false,
      small: false,
      content: '',
    },
    style: {
      backgroundColor: 'var(--background-color)',
    },
  },
  // 组件事件：页码或每页条数变化后触发，$event = { currentPage, pageSize }
  events: [{ value: 'onChange', name: '分页变化事件' }],
};
