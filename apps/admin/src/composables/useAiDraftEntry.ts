import { ref } from 'vue';

/**
 * 列表页 AI 生成入口：浮层开关、触发按钮锚点与待应用的草稿。
 * 草稿与表单编辑态分开维护：`apply` 只负责落草稿并打开表单，
 * 清掉「正在编辑的行」由调用方的 openForm 回调处理，各页语义不同。
 */
export const useAiDraftEntry = <Draft>() => {
  const visible = ref(false);
  const anchor = ref<HTMLElement | null>(null);
  const draft = ref<Draft | null>(null);

  const open = (element: HTMLElement) => {
    anchor.value = element;
    visible.value = true;
  };

  const setVisible = (value: boolean) => {
    visible.value = value;
  };

  /** 手动新建 / 编辑前调用，避免上一版草稿再次预填表单 */
  const clearDraft = () => {
    draft.value = null;
  };

  const apply = (value: Draft, openForm: () => void) => {
    draft.value = value;
    visible.value = false;
    openForm();
  };

  return { visible, anchor, draft, open, setVisible, clearDraft, apply };
};
