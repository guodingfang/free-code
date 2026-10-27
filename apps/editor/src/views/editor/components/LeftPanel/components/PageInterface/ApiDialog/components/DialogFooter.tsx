import { defineComponent, type PropType } from 'vue';
import { Button } from '@free-code/ui';
import { footerActionsClass, footerClass, footerMetaClass, idChipClass } from '../styles';

/** 弹框页脚：左侧 id + 状态说明，右侧关闭 / 取消 / 保存 */
export default defineComponent({
  name: 'ApiDialogFooter',
  props: {
    id: { type: String, required: true },
    hint: { type: String, required: true },
    viewOnly: { type: Boolean, default: false },
    onClose: { type: Function as PropType<() => void>, required: true },
    onSave: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    return () => (
      <div class={footerClass}>
        <div class={footerMetaClass}>
          <span class={idChipClass}>{props.id}</span>
          <span>{props.hint}</span>
        </div>
        <div class={footerActionsClass}>
          {props.viewOnly ? (
            <Button type="primary" onClick={() => props.onClose()}>
              关闭
            </Button>
          ) : (
            <>
              <Button onClick={() => props.onClose()}>取消</Button>
              <Button type="primary" onClick={() => props.onSave()}>
                保存
              </Button>
            </>
          )}
        </div>
      </div>
    );
  },
});
