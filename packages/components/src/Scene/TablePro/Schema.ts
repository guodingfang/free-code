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
    // 字段名下拉 + 接口返回说明：候选来自绑定的接口，状态行说明为什么取不到数据
    {
      type: 'function',
      key: 'dataField',
      rendererName: 'ResponseFieldSelect',
      props: { field: 'dataField' },
      help: '接口返回中承载数据数组的字段名：表格的行、图表系列的数值与 X 轴都取自这个数组。示例：返回 { "list": [...] } 时选 list。',
    },
    // 字段名下拉 + 接口返回只读预览：生效条件、键的取值、当前显隐状态都在控件里说明
    {
      type: 'function',
      key: 'configField',
      rendererName: 'ConfigFieldEditor',
      props: { target: 'table' },
      help: '接口返回中承载「数据项显隐」的字段名。它的值是对象，键取列的「字段名」：{ "字段名": { "visible": false } } 表示隐藏，未出现的保持显示。留空不启用。',
    },
    {
      type: 'Title',
      label: '列配置',
      key: 'columnsConfig',
    },
    {
      type: 'InputNumber',
      label: '兜底最小列宽',
      name: 'fallbackMinWidth',
      props: {
        placeholder: '如 80',
        min: 0,
        step: 10,
      },
      help: '列里没填「最小列宽」时用这个值兜底；列自己填了则以列配置为准。留空则不加最小宽度限制。',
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
      // 兜底最小列宽：列里没配 minWidth 时套用，空值不生效
      fallbackMinWidth: undefined,
      columns: [{ field: 'id', title: 'ID', width: 80, align: 'center', visible: true, sortable: false }],
      columnsScript: '',
      columnsScriptEnabled: true,
      showSlotHeader: false,
      showSlotFooter: false,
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
