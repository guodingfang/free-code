export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'InputNumber', label: '栅格占位', name: 'span', props: { placeholder: '0-24', min: 0, max: 24 } },
    { type: 'InputNumber', label: '左偏移', name: 'offset', props: { placeholder: '0-24', min: 0, max: 24 } },
    { type: 'InputNumber', label: '右位移', name: 'push', props: { placeholder: '0-24', min: 0, max: 24 } },
    { type: 'InputNumber', label: '左位移', name: 'pull', props: { placeholder: '0-24', min: 0, max: 24 } },
    { type: 'InputNumber', label: '响应式 xs', name: ['xs', 'span'], props: { placeholder: '<768px' } },
    { type: 'InputNumber', label: '响应式 sm', name: ['sm', 'span'], props: { placeholder: '≥768px' } },
    { type: 'InputNumber', label: '响应式 md', name: ['md', 'span'], props: { placeholder: '≥992px' } },
    { type: 'InputNumber', label: '响应式 lg', name: ['lg', 'span'], props: { placeholder: '≥1200px' } },
    { type: 'InputNumber', label: '响应式 xl', name: ['xl', 'span'], props: { placeholder: '≥1920px' } },
  ],
  config: {
    props: { span: 12 },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
