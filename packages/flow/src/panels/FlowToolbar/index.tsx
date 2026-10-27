import { defineComponent } from 'vue';
import { LayoutGrid, Lock, Maximize2, Redo2, Save, Undo2 } from '@free-code/icons';
import RegenerateButton from './components/RegenerateButton';
import ToolbarIconButton from './components/ToolbarIconButton';
import { bar, group, pill, readonlyPill, saveButton, spacer } from './styles';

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
        {!props.readonly ? (
          <div class={group}>
            <ToolbarIconButton
              icon={Undo2}
              label="撤销 (Ctrl+Z)"
              disabled={!props.canUndo}
              onClick={() => emit('undo')}
            />
            <ToolbarIconButton
              icon={Redo2}
              label="重做 (Ctrl+Shift+Z)"
              disabled={!props.canRedo}
              onClick={() => emit('redo')}
            />
          </div>
        ) : null}

        <div class={group}>
          <ToolbarIconButton icon={Maximize2} label="适应画布" onClick={() => emit('fitView')} />
          {!props.readonly ? (
            <ToolbarIconButton icon={LayoutGrid} label="自动布局" onClick={() => emit('autoLayout')} />
          ) : null}
        </div>

        {props.readonly ? (
          <span class={[pill, readonlyPill].join(' ')}>
            <Lock size={11} strokeWidth={2} />
            只读预览
          </span>
        ) : null}

        <div class={spacer} />

        <span class={pill}>
          {props.nodeCount} 节点 · {props.edgeCount} 连线
        </span>

        {props.regenerable ? (
          <RegenerateButton readonly={props.readonly} onRegenerate={() => emit('regenerate')} />
        ) : null}

        {!props.readonly ? (
          <button type="button" class={saveButton} onClick={() => emit('save')}>
            <Save size={13} strokeWidth={2} />
            保存
          </button>
        ) : null}
        {/* <ElButton size="small" onClick={() => emit('close')}>
          关闭
        </ElButton> */}
      </div>
    );
  },
});
