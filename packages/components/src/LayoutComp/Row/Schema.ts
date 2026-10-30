export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'InputNumber', label: '栅格间距', name: 'gutter', props: { placeholder: 'px', min: 0 } },
    {
      type: 'Select',
      label: '水平对齐',
      name: 'justify',
      props: {
        options: [
          { value: 'start', label: '左对齐' },
          { value: 'end', label: '右对齐' },
          { value: 'center', label: '居中' },
          { value: 'space-between', label: '两端对齐' },
          { value: 'space-around', label: '环绕对齐' },
          { value: 'space-evenly', label: '均匀对齐' },
        ],
      },
    },
    {
      type: 'Select',
      label: '垂直对齐',
      name: 'align',
      props: {
        options: [
          { value: 'top', label: '顶部' },
          { value: 'middle', label: '中部' },
          { value: 'bottom', label: '底部' },
        ],
      },
    },
  ],
  config: {
    props: { gutter: 0, justify: 'start', align: 'top' },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
