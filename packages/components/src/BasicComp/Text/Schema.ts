export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'TextArea', label: '文本内容', name: 'text', props: { placeholder: '输入文本', rows: 4 } },
    {
      type: 'Select',
      label: '类型',
      name: 'type',
      props: {
        options: [
          { value: '', label: '默认' },
          { value: 'primary', label: '主要' },
          { value: 'success', label: '成功' },
          { value: 'warning', label: '警告' },
          { value: 'danger', label: '危险' },
          { value: 'info', label: '信息' },
        ],
      },
    },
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
    { type: 'Switch', label: '截断', name: 'truncated' },
    {
      type: 'Select',
      label: '标签',
      name: 'tag',
      props: {
        options: [
          { value: 'span', label: 'span' },
          { value: 'p', label: 'p' },
          { value: 'div', label: 'div' },
          { value: 'ins', label: 'ins' },
          { value: 'del', label: 'del' },
          { value: 'mark', label: 'mark' },
        ],
      },
    },
  ],
  config: {
    props: { text: '文本内容', type: '', size: '', truncated: false, tag: 'span' },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
