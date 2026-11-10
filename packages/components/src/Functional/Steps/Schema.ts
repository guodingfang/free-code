const statusOptions = [
  { label: '等待', value: 'wait' },
  { label: '进行中', value: 'process' },
  { label: '已完成', value: 'finish' },
  { label: '错误', value: 'error' },
  { label: '成功', value: 'success' },
];

export default {
  attrs: [
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'function',
      key: 'active',
      label: '当前步骤',
      name: 'active',
      rendererName: 'FieldNameSelect',
      props: {
        valueMode: 'expression',
        allowCreate: false,
        allowLiteral: true,
        placeholder: '选择变量',
        literalPlaceholder: '序号（从 0 开始）',
      },
      help: '表达式取不到数字时按第 1 步展示。',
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
      type: 'Switch',
      label: '简洁模式',
      name: 'simple',
      help: '只显示图标与标题，不显示步骤间的连线。',
    },
    {
      type: 'Switch',
      label: '居中对齐',
      name: 'alignCenter',
      help: '仅水平步骤条生效，描述文字与标题居中对齐。',
    },
    {
      type: 'InputNumber',
      label: '步骤间距',
      name: 'space',
      props: { min: 0, placeholder: '默认' },
      help: '单位 px，留空按容器宽度均分。',
    },
    {
      type: 'Select',
      label: '当前步骤状态',
      name: 'processStatus',
      props: { options: statusOptions },
    },
    {
      type: 'Select',
      label: '已完成状态',
      name: 'finishStatus',
      props: { options: statusOptions },
    },
    {
      type: 'Title',
      label: '步骤项',
      key: 'items',
    },
    {
      type: 'function',
      key: 'stepsItems',
      label: '步骤项',
      name: 'items',
      rendererName: 'RowsEditor',
      props: {
        dndType: 'STEPS_ITEMS',
        addLabel: '+ 添加步骤',
        newRow: { title: '新步骤', description: '' },
        fields: [
          { key: 'title', placeholder: '标题' },
          { key: 'description', placeholder: '描述（可选）' },
        ],
      },
    },
  ],
  config: {
    props: {
      active: 0,
      direction: 'horizontal',
      simple: false,
      alignCenter: false,
      space: undefined,
      processStatus: 'process',
      finishStatus: 'finish',
      items: [
        { title: '填写信息', description: '完善基础资料' },
        { title: '提交审核', description: '等待平台审核' },
        { title: '完成', description: '开通成功' },
      ],
    },
    style: {
      boxSizing: 'border-box',
      padding: 'var(--spacing-lg) 0',
      backgroundColor: 'var(--background-color)',
    },
    events: [],
  },
};
