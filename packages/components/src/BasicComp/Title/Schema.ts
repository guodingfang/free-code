export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Input', label: '文本内容', name: 'text', props: { placeholder: '标题文本' } },
    {
      type: 'Select',
      label: '级别',
      name: 'level',
      props: {
        options: [
          { value: 1, label: 'H1' },
          { value: 2, label: 'H2' },
          { value: 3, label: 'H3' },
          { value: 4, label: 'H4' },
          { value: 5, label: 'H5' },
          { value: 6, label: 'H6' },
        ],
      },
    },
  ],
  config: {
    props: { text: '标题', level: 2 },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
