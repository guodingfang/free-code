import { computed, reactive, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { ElMessage } from 'element-plus';
import { usePageStore, useDictStore } from '@free-code/store';
import type { DictEntry, PageDictRef } from '@free-code/types';
import { confirmDelete } from '@/utils/confirm';
import type { ItemRow } from '../types';

export interface DictDraftOptions {
  visible: () => boolean;
  /** 正在编辑的字典；null 表示新增 */
  data: () => PageDictRef | null;
  /** AI 草稿：data 为 null（新增）时预填 */
  draft: () => PageDictRef | null;
  readonly: () => boolean;
  onClose: () => void;
  onSaved: () => void;
}

export interface DictDraftApi {
  form: { dictType: string; dictTypeName: string; description: string };
  itemRows: Ref<ItemRow[]>;
  editingType: Ref<string | null>;
  loadingItems: Ref<boolean>;
  title: ComputedRef<string>;
  addRow: () => void;
  removeRow: (rowIndex: number) => Promise<void>;
  moveUp: (index: number) => void;
  moveDown: (index: number) => void;
  close: () => void;
  save: () => void;
}

/** 页面字典弹窗的草稿：基础信息、条目行增删排序与保存校验 */
export function useDictDraft(options: DictDraftOptions): DictDraftApi {
  const pageStore = usePageStore();
  const dictStore = useDictStore();

  const form = reactive({ dictType: '', dictTypeName: '', description: '' });
  const itemRows = ref<ItemRow[]>([]);
  const editingType = ref<string | null>(null);
  const loadingItems = ref(false);

  const title = computed(() => {
    if (options.readonly()) return '查看字典';
    return editingType.value ? '编辑字典' : '新增字典';
  });

  let initToken = 0;
  const init = async () => {
    // 快速切换字典时丢弃上一轮异步加载的结果
    const token = ++initToken;
    loadingItems.value = false;
    const data = options.data();
    // 草稿只用于新增：editingType 留空，保存走新增而不是「改名编码」
    const draft = data ? null : options.draft();
    form.dictType = data?.dictType || draft?.dictType || '';
    form.dictTypeName = data?.dictTypeName || draft?.dictTypeName || '';
    form.description = data?.description || draft?.description || '';
    editingType.value = data?.dictType || null;
    if (!data) {
      itemRows.value = (draft?.items || []).map((item) => ({ code: item.code, label: item.label }));
      return;
    }
    if (data.items !== undefined) {
      // 本地 / 快照字典：条目就在页面 JSON 里
      itemRows.value = data.items.map((item) => ({ code: item.code, label: item.label }));
      return;
    }
    // 纯引用字典：条目不在页面 JSON，按来源模块现拉（查看模式用）。
    // 不能用 ensureLoaded：/dicts/list 没有 dictType 过滤，按 type 单查会拿回别的字典的条目。
    loadingItems.value = true;
    try {
      await dictStore.resolveReferences([data]);
      if (token !== initToken) return;
      itemRows.value = (dictStore.dicts[data.dictType]?.items || []).map((item) => ({
        code: item.code,
        label: item.label,
      }));
    } finally {
      if (token === initToken) loadingItems.value = false;
    }
  };

  watch(
    () => options.visible(),
    (visible) => {
      if (visible) init();
    },
  );

  const close = () => options.onClose();

  const addRow = () => itemRows.value.push({ code: '', label: '' });
  const removeRow = async (rowIndex: number) => {
    const targetRow = itemRows.value[rowIndex];
    if (!targetRow) return;
    const ok = await confirmDelete(
      `确定删除字典项「${targetRow.label || targetRow.code || `第 ${rowIndex + 1} 行`}」吗？`,
    );
    if (!ok) return;
    itemRows.value.splice(rowIndex, 1);
  };
  const moveUp = (index: number) => {
    if (index <= 0) return;
    const [row] = itemRows.value.splice(index, 1);
    itemRows.value.splice(index - 1, 0, row);
  };
  const moveDown = (index: number) => {
    if (index >= itemRows.value.length - 1) return;
    const [row] = itemRows.value.splice(index, 1);
    itemRows.value.splice(index + 1, 0, row);
  };

  const save = () => {
    const dictType = form.dictType.trim();
    const dictTypeName = form.dictTypeName.trim();
    if (!dictType || !dictTypeName) {
      ElMessage.warning('请填写字典编码和字典名称');
      return;
    }
    const duplicated = (pageStore.dicts || []).some(
      (dictItem) => dictItem.dictType === dictType && dictItem.dictType !== editingType.value,
    );
    if (duplicated) {
      ElMessage.warning(`字典编码 ${dictType} 已存在`);
      return;
    }
    const items: DictEntry[] = itemRows.value
      .filter((row) => row.code.trim() || row.label.trim())
      .map((row, index) => ({ code: row.code.trim(), label: row.label.trim(), sort: index + 1 }));
    const dict: PageDictRef = {
      // 保留导入来源等既有字段，避免编辑快照字典时把 source 弄丢
      ...(options.data() || {}),
      dictType,
      dictTypeName,
      description: form.description.trim() || undefined,
      items,
    };
    pageStore.upsertDict(dict);
    // saved 先于关闭：调用方据此推进队列里的下一条草稿（取消不会触发）
    options.onSaved();
    close();
  };

  return {
    form,
    itemRows,
    editingType,
    loadingItems,
    title,
    addRow,
    removeRow,
    moveUp,
    moveDown,
    close,
    save,
  };
}
