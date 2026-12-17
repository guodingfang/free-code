export default {
  attrs: [
    { type: 'Title', label: '显示条件', key: 'basic' },
    {
      type: 'Input',
      label: '条件',
      name: 'when',
      props: { placeholder: "如 {{ vars.view === 'detail' }}" },
      help: '写 {{ }} 表达式；结果为 false / 0 / 空时不渲染内容。留空始终显示。',
    },
  ],
  config: {
    props: { when: '' },
    style: { boxSizing: 'border-box', width: '100%' },
    events: [],
    api: {},
    source: '',
  },
  events: [],
};
