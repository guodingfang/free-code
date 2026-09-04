import { defineComponent } from 'vue';
import { ElButton, ElButtonGroup, ElTooltip, ElDivider } from 'element-plus';
import { css } from '@emotion/css';

const bar = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px 16px',
  flex: '0 0 auto',
  borderBottom: '1px solid var(--el-border-color-lighter)',
  background: 'var(--el-bg-color)',
});
const spacer = css({ flex: '1' });
const info = css({ fontSize: '12px', color: 'var(--el-text-color-secondary)' });

export default defineComponent({
  name: 'FlowToolbar',
  props: {
    canUndo: { type: Boolean, default: false },
    canRedo: { type: Boolean, default: false },
    nodeCount: { type: Number, default: 0 },
    edgeCount: { type: Number, default: 0 },
    mode: { type: String, default: '' },
    readonly: { type: Boolean, default: false },
    regenerable: { type: Boolean, default: false },
  },
  emits: ['undo', 'redo', 'fitView', 'save', 'close', 'autoLayout', 'regenerate'],
  setup(props, { emit }) {
    return () => (
      <div class={bar}>
        <ElButtonGroup>
          <ElTooltip content="撤销 (Ctrl+Z)" placement="bottom">
            <ElButton size="small" disabled={!props.canUndo} onClick={() => emit('undo')}>
              ↩
            </ElButton>
          </ElTooltip>
          <ElTooltip content="重做 (Ctrl+Shift+Z)" placement="bottom">
            <ElButton size="small" disabled={!props.canRedo} onClick={() => emit('redo')}>
              ↪
            </ElButton>
          </ElTooltip>
        </ElButtonGroup>

        <ElDivider direction="vertical" />

        <ElTooltip content="适应画布" placement="bottom">
          <ElButton size="small" onClick={() => emit('fitView')}>
            ⊞ 适应
          </ElButton>
        </ElTooltip>

        <ElTooltip content="自动布局" placement="bottom">
          <ElButton size="small" onClick={() => emit('autoLayout')}>
            ⊟ 布局
          </ElButton>
        </ElTooltip>

        <div class={spacer} />

        <span class={info}>
          {props.nodeCount} 节点 · {props.edgeCount} 连线
        </span>

        <ElDivider direction="vertical" />

        {!props.readonly && (
          <ElButton size="small" type="primary" onClick={() => emit('save')}>
            💾 保存
          </ElButton>
        )}
        {props.regenerable && (
          <ElTooltip content="按当前页面数据重新生成" placement="bottom">
            <ElButton size="small" onClick={() => emit('regenerate')}>
              🔄 重新生成
            </ElButton>
          </ElTooltip>
        )}
        {/* <ElButton size="small" onClick={() => emit('close')}>
          关闭
        </ElButton> */}
      </div>
    );
  },
});
