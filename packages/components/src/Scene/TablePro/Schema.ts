import { surfaceStyle } from '../../defaults/style';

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
      label: '空单元格占位',
      name: 'emptyCellText',
      help: '接口返回的行里，某列取值为空（null / 空串）时显示什么；留空表示什么都不显示。只影响显示，排序仍按原始值。',
      props: {
        placeholder: '如 --，留空则不显示',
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
      type: 'Input',
      label: '多选结果变量',
      name: 'selectionVar',
      props: { placeholder: '如 selectedIds，留空则不往外传' },
      help: '勾选列（列类型选「多选列」）的结果写到这里，存行 id 数组；动作里用 {{ vars.selectedIds }} 引用。需先在页面变量里建同名变量。',
    },
    {
      type: 'Title',
      label: '行数据脚本',
      key: 'rowsScriptConfig',
    },
    {
      type: 'Switch',
      label: '启用行脚本',
      name: 'rowsScriptEnabled',
      help: '关闭时脚本源码保留、不执行。',
    },
    {
      type: 'CodeEditor',
      label: '脚本',
      name: 'rowsScript',
      props: { language: 'javascript', height: 180 },
      help: '入参 rows（当前行数组）/ apis / vars；返回新数组。用于把接口的嵌套结构拍平成普通字段，列就能用普通 field 取值。',
    },
    {
      type: 'Title',
      label: '前端分页',
      key: 'pagingConfig',
    },
    {
      type: 'InputNumber',
      label: '每页条数',
      name: 'pageSize',
      props: { min: 0, step: 5, placeholder: '0 = 不分页' },
      help: '接口一次返回全量、由「分页」组件切页时填这个。留 0 表示表格展示全部数据。',
    },
    {
      type: 'Input',
      label: '当前页变量',
      name: 'pagingVar',
      props: { placeholder: '如 searchParams.pageNum' },
      help: '分页组件的「当前页」绑定到同一个变量；配了每页条数后表格按它切片。',
    },
    {
      type: 'Title',
      label: '性能',
      key: 'perfConfig',
    },
    {
      type: 'Switch',
      label: '虚拟滚动',
      name: 'virtualScroll',
      help: '数据量大时只渲染可见行。需要给表格设置高度或最大高度才生效（否则没有可视窗口可算）；含「展开」类型列时不启用（vxe 的展开与虚拟滚动冲突）。',
    },
    {
      type: 'InputNumber',
      label: '启用阈值',
      name: 'virtualScrollThreshold',
      help: '行数超过该值才启用虚拟滚动，避免小表格也走虚拟列表（反而更慢）。0 表示始终启用。',
      props: {
        min: 0,
        step: 50,
        controlsPosition: 'right',
      },
    },
    {
      type: 'Title',
      label: '视觉增强',
      key: 'visualEnhance',
    },
    {
      type: 'Switch',
      label: '悬浮高亮',
      name: 'rowHover',
      help: '开启后鼠标悬停行时高亮整行，并在首列显示主题色光带。默认关闭。',
    },
    {
      type: 'Switch',
      label: '行入场动画',
      name: 'rowAnimation',
      help: '开启后首次拿到数据时错峰淡入；之后改配置或刷新不会再重播。默认关闭。',
    },
    {
      type: 'Switch',
      label: '加载骨架屏',
      name: 'loadingSkeleton',
      help: '开启后首次加载用骨架行替代加载环。默认关闭。',
    },
    {
      type: 'Switch',
      label: '列宽可拖拽',
      name: 'columnResizable',
      help: '开启后可在表头拖动调整列宽；编辑器画布内可能与选中/拖拽操作抢事件。',
    },
    {
      type: 'Switch',
      label: '自适应高度',
      name: 'autoHeight',
      help: '让表格填满外层容器的可用高度，内容超出时在表体内部滚动。',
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
      label: '编辑与交互',
      key: 'editConfig',
    },
    {
      type: 'Input',
      label: '可编辑',
      name: 'editable',
      help: '填 true 或表达式（如 {{ vars.isEdit }}）；为真时「输入框列 / 数字框列 / 下拉编辑列」显示编辑控件，否则显示文本。',
      props: {
        placeholder: '如 {{ vars.isEdit }}',
      },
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
      loading: false,
      emptyText: '暂无数据',
      // 空单元格占位：留空 = 不显示（与历史行为一致）
      emptyCellText: '',
      rowKey: 'id',
      selectionVar: '',
      editable: false,
      rowHover: false,
      rowAnimation: false,
      loadingSkeleton: false,
      columnResizable: false,
      autoHeight: false,
      dataField: '',
      configField: '',
      // 兜底最小列宽：列里没配 minWidth 时套用，空值不生效
      fallbackMinWidth: undefined,
      columns: [{ field: 'id', title: 'ID', width: 80, align: 'center', visible: true, sortable: false }],
      columnsScript: '',
      columnsScriptEnabled: true,
      rowsScript: '',
      rowsScriptEnabled: true,
      virtualScroll: false,
      virtualScrollThreshold: 100,
      showSlotHeader: false,
      showSlotFooter: false,
    },
    style: surfaceStyle(),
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
  events: [
    { value: 'onRowClick', name: '行点击事件' },
    { value: 'onCellClick', name: '单元格点击事件' },
  ],
};
