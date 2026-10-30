export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    {
      type: 'Select',
      label: '排列方向',
      name: 'direction',
      props: {
        options: [
          { value: 'horizontal', label: '水平' },
          { value: 'vertical', label: '垂直' },
        ],
      },
    },
    {
      type: 'Select',
      label: '对齐方式',
      name: 'alignment',
      props: {
        options: [
          { value: 'start', label: '顶部' },
          { value: 'end', label: '底部' },
          { value: 'center', label: '居中' },
          { value: 'baseline', label: '基线' },
        ],
      },
    },
    { type: 'Input', label: '间距大小', name: 'size', props: { placeholder: '如 small / 20' } },
    { type: 'Switch', label: '自动换行', name: 'wrap' },
    { type: 'Input', label: '分隔符', name: 'spacer', props: { placeholder: '分隔字符' } },
  ],
  config: {
    props: { direction: 'horizontal', wrap: false },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
