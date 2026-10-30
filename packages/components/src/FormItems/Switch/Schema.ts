import { formItemNameAttr } from '../formItemName';

export default {
  attrs: [
    { type: 'Title', label: '标签配置', key: 'formItem' },
    { type: 'Input', label: '标题', name: ['formItem', 'label'], props: { placeholder: '请输入文本标题' } },
    formItemNameAttr(),
    { type: 'Title', label: '基础配置', key: 'basic' },
    {
      type: 'Select',
      label: '尺寸',
      name: 'size',
      props: {
        options: [
          { label: '默认', value: '' },
          { label: '小', value: 'small' },
          { label: '大', value: 'large' },
        ],
      },
    },
    { type: 'Input', label: '激活文本', name: 'activeText', props: { placeholder: '开' } },
    { type: 'Input', label: '未激活文本', name: 'inactiveText', props: { placeholder: '关' } },
    {
      type: 'Input',
      label: '激活值',
      name: 'activeValue',
      help: '留空表示用布尔值 true。填成非布尔值后，组件挂载时也会触发一次「值变更事件」，绑定了写接口的动作会在打开页面时执行。',
    },
    {
      type: 'Input',
      label: '未激活值',
      name: 'inactiveValue',
      help: '留空表示用布尔值 false。与「激活值」保持同一类型，否则打开页面时可能触发一次「值变更事件」。',
    },
    { type: 'Switch', label: '行内提示', name: 'inlinePrompt' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
  ],
  config: {
    props: {
      formItem: { label: '开关' },
      size: '',
      inlinePrompt: false,
      disabled: false,
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
