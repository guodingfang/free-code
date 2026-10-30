/**
 * 组合组件配置：子树由「存为组合组件」/拖入时从组件资产快照而来。
 */
export default {
  attrs: [],
  config: {
    props: {},
    style: {
      padding: '16px',
      border: '1px dashed var(--border-color)',
      borderRadius: '4px',
    },
    events: [],
    api: {},
    source: '',
  },
  events: [],
  // default 为子树落点（__dropZone__ virtual 占位），无需额外具名插槽
  slots: [{ name: '__dropZone__', virtual: true, props: { height: '56px' } }],
};
