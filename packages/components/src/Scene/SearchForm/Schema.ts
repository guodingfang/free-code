export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Input', label: '查询按钮文字', name: 'searchText', props: { placeholder: '查询' } },
    { type: 'Input', label: '重置按钮文字', name: 'resetText', props: { placeholder: '重置（空为隐藏）' } },
    {
      type: 'Select',
      label: '尺寸',
      name: 'size',
      props: {
        options: [
          { value: '', label: '默认' },
          { value: 'small', label: '小' },
          { value: 'large', label: '大' },
        ],
      },
    },
    {
      type: 'Select',
      label: '标签位置',
      name: 'labelPosition',
      props: {
        options: [
          { value: 'right', label: '右对齐' },
          { value: 'left', label: '左对齐' },
          { value: 'top', label: '顶部' },
        ],
      },
    },
    { type: 'Input', label: '标签宽度', name: 'labelWidth', props: { placeholder: '如 80px' } },
    { type: 'Title', label: '折叠', key: 'fold' },
    {
      type: 'Switch',
      label: '可折叠',
      name: 'foldable',
      help: '查询条件超出一行时，自动出现「展开 / 收起」；查询按钮始终可见。',
    },
    {
      type: 'Switch',
      label: '默认收起',
      name: 'defaultFolded',
      help: '关闭时默认展开，用户仍可手动收起。',
    },
  ],
  config: {
    props: {
      searchText: '查询',
      resetText: '重置',
      size: '',
      labelPosition: 'right',
      labelWidth: '',
      inline: true,
      foldable: false,
      defaultFolded: false,
    },
    style: {
      boxSizing: 'border-box',
      padding: 'var(--spacing-lg)',
      borderRadius: 'var(--border-radius)',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'var(--border-color-light)',
      backgroundColor: 'var(--background-color)',
    },
  },
  events: [
    { value: 'onSearch', name: '查询事件' },
    { value: 'onReset', name: '重置事件' },
  ],
  slots: [
    {
      name: '__dropZone__',
      virtual: true,
      props: {
        display: 'inline',
        minHeight: '56px',
        maxHeight: '200px',
      },
    },
  ],
};
