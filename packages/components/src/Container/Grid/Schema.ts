/**
 * 组件配置和属性值
 */

export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: 'Title',
      label: '网格定义',
      key: 'gridTemplate',
    },
    {
      type: 'Input',
      label: '列模板',
      name: 'columns',
      props: {
        placeholder: '如 repeat(3, 1fr) 或 1fr 2fr 200px',
      },
    },
    {
      type: 'Input',
      label: '行模板',
      name: 'rows',
      props: {
        placeholder: '如 auto 或 200px',
      },
    },
    {
      type: 'Title',
      label: '间距',
      key: 'gap',
    },
    {
      type: 'InputNumber',
      label: '统一间距',
      name: 'gap',
      props: {
        placeholder: 'px',
        min: 0,
      },
    },
    {
      type: 'InputNumber',
      label: '行间距',
      name: 'rowGap',
      props: {
        placeholder: 'px',
        min: 0,
      },
    },
    {
      type: 'InputNumber',
      label: '列间距',
      name: 'columnGap',
      props: {
        placeholder: 'px',
        min: 0,
      },
    },
    {
      type: 'Title',
      label: '项目对齐',
      key: 'itemsAlign',
    },
    {
      type: 'Select',
      label: '水平对齐',
      name: 'justifyItems',
      props: {
        options: [
          { value: 'stretch', label: '拉伸' },
          { value: 'start', label: '左对齐' },
          { value: 'end', label: '右对齐' },
          { value: 'center', label: '居中' },
        ],
      },
    },
    {
      type: 'Select',
      label: '垂直对齐',
      name: 'alignItems',
      props: {
        options: [
          { value: 'stretch', label: '拉伸' },
          { value: 'start', label: '顶部对齐' },
          { value: 'end', label: '底部对齐' },
          { value: 'center', label: '居中' },
        ],
      },
    },
    {
      type: 'Title',
      label: '容器对齐',
      key: 'contentAlign',
    },
    {
      type: 'Select',
      label: '水平分布',
      name: 'justifyContent',
      props: {
        options: [
          { value: 'start', label: '左对齐' },
          { value: 'end', label: '右对齐' },
          { value: 'center', label: '居中' },
          { value: 'stretch', label: '拉伸' },
          { value: 'space-between', label: '两端对齐' },
          { value: 'space-around', label: '环绕对齐' },
          { value: 'space-evenly', label: '均匀对齐' },
        ],
      },
    },
    {
      type: 'Select',
      label: '垂直分布',
      name: 'alignContent',
      props: {
        options: [
          { value: 'start', label: '顶部对齐' },
          { value: 'end', label: '底部对齐' },
          { value: 'center', label: '居中' },
          { value: 'stretch', label: '拉伸' },
          { value: 'space-between', label: '两端对齐' },
          { value: 'space-around', label: '环绕对齐' },
          { value: 'space-evenly', label: '均匀对齐' },
        ],
      },
    },
  ],
  config: {
    props: {
      columns: 'repeat(3, 1fr)',
      rows: 'auto',
      gap: 10,
      justifyItems: 'stretch',
      alignItems: 'stretch',
      justifyContent: 'start',
      alignContent: 'start',
    },
    style: {
      padding: '20px',
      backgroundColor: 'var(--background-color)',
    },
    events: [],
    api: {},
    source: '',
  },
  events: [],
  slots: [
    {
      name: '__dropZone__',
      virtual: true,
      props: {
        display: 'inline',
        height: '100%',
      },
    },
  ],
};
