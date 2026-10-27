import { ref } from 'vue';

/** 操作历史下拉的显隐与跳转（跳转后自动收起） */
export function useHistoryMenu(onJump: (index: number) => void) {
  const historyVisible = ref(false);

  const handleJump = (index: number) => {
    onJump(index);
    historyVisible.value = false;
  };

  return { historyVisible, handleJump };
}
