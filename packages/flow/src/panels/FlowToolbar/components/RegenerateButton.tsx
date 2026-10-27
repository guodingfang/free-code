import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElPopconfirm } from 'element-plus';
import { RefreshCw } from '@free-code/icons';
import { textButton } from '../styles';

/** 重新生成按钮：可编辑模式下先确认（会丢弃未保存改动），只读模式直接执行 */
export default defineComponent({
  name: 'RegenerateButton',
  props: {
    readonly: { type: Boolean, default: false },
    onRegenerate: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    const renderButton = (onClick: () => void) => (
      <button type="button" class={textButton} onClick={onClick}>
        <RefreshCw size={13} strokeWidth={1.9} />
        重新生成
      </button>
    );

    return () => {
      if (props.readonly) return renderButton(() => props.onRegenerate());
      return (
        <ElPopconfirm
          title="按当前页面数据重新生成会丢弃未保存的修改，确定继续？"
          confirmButtonText="重新生成"
          cancelButtonText="取消"
          width={240}
          onConfirm={() => props.onRegenerate()}
        >
          {{
            reference: () => renderButton(() => undefined),
          }}
        </ElPopconfirm>
      );
    };
  },
});
