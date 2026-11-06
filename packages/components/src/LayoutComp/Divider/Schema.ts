export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    {
      type: 'Select',
      label: '方向',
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
      label: '边框样式',
      name: 'borderStyle',
      props: {
        options: [
          { value: 'solid', label: '实线' },
          { value: 'dashed', label: '虚线' },
          { value: 'dotted', label: '点线' },
        ],
      },
    },
    {
      type: 'Select',
      label: '内容位置',
      name: 'contentPosition',
      props: {
        options: [
          { value: 'left', label: '左' },
          { value: 'center', label: '中' },
          { value: 'right', label: '右' },
        ],
      },
    },
    { type: 'Input', label: '文本内容', name: 'content', props: { placeholder: '分割线文字（可空）' } },
  ],
  config: {
    props: { direction: 'horizontal', borderStyle: 'solid', contentPosition: 'center' },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
