export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Input', label: '链接文本', name: 'text', props: { placeholder: '链接文字' } },
    { type: 'Input', label: '链接地址', name: 'href', props: { placeholder: 'https://...' } },
    {
      type: 'Select',
      label: '打开方式',
      name: 'target',
      props: {
        options: [
          { value: '_self', label: '当前页' },
          { value: '_blank', label: '新标签页' },
        ],
      },
    },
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
    { type: 'Switch', label: '下划线', name: 'underline' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
  ],
  config: {
    props: { text: '超链接', href: '', target: '_self', type: '', underline: true, disabled: false },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
