export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: 'Title',
      label: '基础配置',
      key: 'baseConfig',
    },
    {
      type: 'Switch',
      label: '是否显示边框',
      name: 'border',
    },
    {
      type: 'Switch',
      label: '是否斑马纹',
      name: 'stripe',
    },
    {
      type: 'Switch',
      label: '是否显示表头',
      name: 'showHeader',
    },
    {
      type: 'Select',
      label: '表格尺寸',
      name: 'size',
      props: {
        options: [
          { value: 'medium', label: '中等' },
          { value: 'small', label: '小型' },
          { value: 'mini', label: '迷你' },
        ],
      },
    },
    {
      type: 'InputNumber',
      label: '表格高度',
      name: 'height',
      props: {
        placeholder: '不填则自适应',
      },
    },
    {
      type: 'InputNumber',
      label: '最大高度',
      name: 'maxHeight',
      props: {
        placeholder: '不填则自适应',
      },
    },
    {
      type: 'Switch',
      label: '是否加载中',
      name: 'loading',
    },
    {
      type: 'Input',
      label: '空数据文案',
      name: 'emptyText',
      props: {
        placeholder: '暂无数据',
      },
    },
    {
      type: 'Input',
      label: '行键字段',
      name: 'rowKey',
      props: {
        placeholder: '默认使用 id',
      },
    },
    {
      type: 'Title',
      label: '字段映射',
      key: 'dataMap',
    },
    {
      type: 'Input',
      label: '数据字段',
      name: 'dataField',
      props: { placeholder: '如 list，API 返回中数据数组的字段名；留空表示返回本身即数组' },
    },
    {
      type: 'Input',
      label: '配置字段',
      name: 'configField',
      props: { placeholder: '如 config，API 返回中列配置/显隐控制的字段名（可选）' },
    },
    {
      type: 'Title',
      label: '列配置',
      key: 'columnsConfig',
    },
    {
      type: 'function',
      key: 'tableColumns',
      rendererName: 'TableColumns',
      label: '表格列',
      name: 'columns',
      props: {
        title: '列',
      },
      children: [
        {
          type: 'Input',
          label: '字段名',
          name: 'field',
          props: {
            placeholder: '请输入字段名',
          },
        },
        {
          type: 'Input',
          label: '列标题',
          name: 'title',
          props: {
            placeholder: '请输入列标题',
          },
        },
        {
          type: 'InputNumber',
          label: '列宽度',
          name: 'width',
          props: {
            placeholder: 'auto',
          },
        },
        {
          type: 'InputNumber',
          label: '最小列宽',
          name: 'minWidth',
          props: {
            placeholder: 'auto',
          },
        },
        {
          type: 'Select',
          label: '对齐方式',
          name: 'align',
          props: {
            options: [
              { value: 'left', label: '左对齐' },
              { value: 'center', label: '居中' },
              { value: 'right', label: '右对齐' },
            ],
          },
        },
        {
          type: 'Switch',
          label: '是否可排序',
          name: 'sortable',
        },
        {
          type: 'Switch',
          label: '是否可见',
          name: 'visible',
        },
        {
          type: 'Select',
          label: '固定列',
          name: 'fixed',
          props: {
            options: [
              { value: '', label: '不固定' },
              { value: 'left', label: '固定左侧' },
              { value: 'right', label: '固定右侧' },
            ],
          },
        },
        {
          type: 'Select',
          label: '列类型',
          name: 'type',
          props: {
            options: [
              { value: '', label: '默认' },
              { value: 'seq', label: '序号' },
              { value: 'html', label: 'HTML' },
            ],
          },
        },
      ],
    },
    {
      type: 'Title',
      label: '插槽配置',
      key: 'slotConfig',
    },
    {
      type: 'Switch',
      label: '显示头部插槽',
      name: 'showSlotHeader',
    },
    {
      type: 'Switch',
      label: '显示底部插槽',
      name: 'showSlotFooter',
    },
    {
      type: 'Title',
      label: '分页配置',
      key: 'pagerConfig',
    },
    {
      type: 'Switch',
      label: '显示分页',
      name: 'showPagination',
    },
    {
      type: 'InputNumber',
      label: '每页条数',
      name: 'pageSize',
      props: {
        min: 1,
        max: 1000,
      },
    },
    {
      type: 'Select',
      label: '分页对齐',
      name: 'pagerAlign',
      props: {
        options: [
          { value: 'left', label: '左对齐' },
          { value: 'center', label: '居中' },
          { value: 'right', label: '右对齐' },
        ],
      },
    },
  ],
  config: {
    props: {
      border: true,
      stripe: true,
      showHeader: true,
      size: 'medium',
      height: undefined,
      maxHeight: undefined,
      loading: false,
      emptyText: '暂无数据',
      rowKey: 'id',
      dataField: '',
      configField: '',
      columns: [{ field: 'id', title: 'ID', width: 80, align: 'center', visible: true, sortable: false }],
      showSlotHeader: false,
      showSlotFooter: false,
      showPagination: false,
      pageSize: 10,
      pagerAlign: 'right',
    },
  },
  slots: [
    {
      name: '__dropZone__',
      virtual: true,
      props: {
        height: '56px',
      },
    },
    {
      name: 'header',
      label: '头部',
      placeholder: '拖入组件到头部',
    },
    {
      name: 'footer',
      label: '底部',
      placeholder: '拖入组件到底部',
    },
  ],
};
