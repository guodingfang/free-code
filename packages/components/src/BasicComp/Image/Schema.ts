export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    {
      type: 'Input',
      label: '图片地址',
      name: 'src',
      material: 'image',
      props: { placeholder: 'https://...' },
    },
    {
      type: 'Input',
      label: '暗色图片',
      name: 'darkSrc',
      material: 'image',
      props: { placeholder: '可选，切到暗色主题时使用' },
      help: '留空沿用「图片地址」；在暗色主题下自动切换为这张图。',
    },
    { type: 'Input', label: '替代文本', name: 'alt', props: { placeholder: '图片描述' } },
    {
      type: 'Select',
      label: '填充方式',
      name: 'fit',
      props: {
        options: [
          { value: 'cover', label: '覆盖' },
          { value: 'contain', label: '包含' },
          { value: 'fill', label: '拉伸' },
          { value: 'none', label: '原始' },
          { value: 'scale-down', label: '缩小' },
        ],
      },
    },
    { type: 'Switch', label: '懒加载', name: 'lazy' },
  ],
  config: {
    props: { src: '', darkSrc: '', alt: '', fit: 'cover', lazy: false },
    style: {
      boxSizing: 'border-box',
      width: '240px',
      height: '160px',
      borderRadius: 'var(--border-radius)',
      overflow: 'hidden',
    },
  },
};
