import { ref } from 'vue';

/**
 * 列表页 AI 入口：浮层开关、锚点与待应用草稿；清编辑态由调用方 openForm 处理。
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
