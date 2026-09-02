/**
 * 组合组件配置：一个容器型组件，其子树由「存为组合组件」/拖入时从组件资产快照而来。
 */
export default {
  // 组件属性配置JSON
  attrs: [
    { type: 'Title', label: '组合组件' },
    { type: 'Input', label: '显示名称', name: 'title', props: { placeholder: '组合组件显示名' } },
  ],
  config: {
    // 组件默认属性值
    props: { title: '组合组件' },
    style: {
      padding: '16px',
      border: '1px dashed var(--border-color)',
      borderRadius: '4px',
    },
    events: [],
    api: {},
    source: '',
  },
  // 组件事件
  events: [],
  // 插槽声明：default 为子树落点（__dropZone__ virtual 占位），无需额外具名插槽
  slots: [{ name: '__dropZone__', virtual: true, props: { height: '56px' } }],
};
