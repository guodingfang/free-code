export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Input', label: '标题', name: 'title', props: { placeholder: '图表标题' } },
    { type: 'Input', label: '高度', name: 'height', props: { placeholder: '300px' } },
  ],
  config: { props: { title: '条形图', height: '300px' }, style: {} },
};
