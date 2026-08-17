import { computed, defineComponent, reactive, ref } from 'vue';
import { ElButton, ElDialog, ElInput, ElOption, ElSelect, ElTag } from 'element-plus';
import { css } from '@emotion/css';
import { usePageStore } from '@free-code/store';
import type { PageVariable } from '@free-code/types';

const VAR_TYPES = [
  { value: 'string', label: '字符串 string' },
  { value: 'number', label: '数字 number' },
  { value: 'boolean', label: '布尔 boolean' },
  { value: 'object', label: '对象 object' },
];

const box = css({ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' });
const row = css({ display: 'flex', alignItems: 'center', gap: '8px' });
const between = css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' });
const hint = css({ fontSize: '12px', color: '#909399' });
const footer = css({ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' });

const createEmpty = (): PageVariable => ({ name: '', defaultValue: '', type: 'string', remark: '' });

/** 按类型把 defaultValue 文本转换为对应 JS 值 */
const coerceDefault = (raw: string, type: string): any => {
  if (raw.trim() === '') return type === 'string' ? '' : undefined;
  switch (type) {
    case 'number':
      return Number(raw);
    case 'boolean':
      return raw === 'true' || raw === '1';
    case 'object':
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    default:
      return raw;
  }
};

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dialogVisible = ref(false);
    const isEdit = ref(false);
    const editingName = ref<string | null>(null); // 正在编辑的原变量名（新建为 null）
    const draft = reactive<PageVariable>(createEmpty());

    const variables = computed(() => pageStore.variables || []);
    const dialogTitle = computed(() => (isEdit.value ? '编辑变量' : '新增变量'));

    const startCreate = () => {
      Object.assign(draft, createEmpty());
      editingName.value = null;
      isEdit.value = false;
      dialogVisible.value = true;
    };

    const startEdit = (v: PageVariable) => {
      Object.assign(draft, {
        name: v.name,
        defaultValue: typeof v.defaultValue === 'object' ? JSON.stringify(v.defaultValue) : String(v.defaultValue ?? ''),
        type: v.type || 'string',
        remark: v.remark || '',
      });
      editingName.value = v.name;
      isEdit.value = true;
      dialogVisible.value = true;
    };

    const close = () => {
      dialogVisible.value = false;
      editingName.value = null;
    };

    const save = () => {
      if (!draft.name.trim()) return;
      const variable: PageVariable = {
        name: draft.name.trim(),
        defaultValue: coerceDefault(String(draft.defaultValue ?? ''), draft.type),
        type: draft.type,
        remark: draft.remark || '',
      };
      // 重命名：先移除旧名，再写入新名
      if (editingName.value && editingName.value !== variable.name) pageStore.removeVariable(editingName.value);
      pageStore.upsertVariable(variable);
      close();
    };

    const remove = (name: string) => {
      pageStore.removeVariable(name);
    };

    return () => (
      <div class={box}>
        {variables.value.length === 0 ? (
          <div class={hint}>暂无页面变量，点击下方按钮新增。变量可在事件参数中用 {'{{ vars.xxx }}'} 引用。</div>
        ) : (
          variables.value.map((v) => (
            <div key={v.name} class={between}>
              <div class={row}>
                <span>{v.name}</span>
                <ElTag size="small" type="info">
                  {v.type}
                </ElTag>
                {v.remark ? <span class={hint}>{v.remark}</span> : null}
              </div>
              <div class={row}>
                <ElButton size="small" onClick={() => startEdit(v)}>
                  编辑
                </ElButton>
                <ElButton size="small" type="danger" onClick={() => remove(v.name)}>
                  删除
                </ElButton>
              </div>
            </div>
          ))
        )}

        <ElButton size="small" type="primary" onClick={startCreate}>
          新增变量
        </ElButton>

        <ElDialog v-model={dialogVisible.value} title={dialogTitle.value} width="460px" align-center>
          <div class={box}>
            <ElInput v-model={draft.name} placeholder="变量名（如 keyword）" />
            <ElSelect v-model={draft.type} style={{ width: '100%' }}>
              {VAR_TYPES.map((t) => (
                <ElOption key={t.value} label={t.label} value={t.value} />
              ))}
            </ElSelect>
            <ElInput v-model={draft.defaultValue} placeholder="默认值（number/boolean/object 会自动转换）" />
            <ElInput v-model={draft.remark} placeholder="备注（可选）" />
            <div class={footer}>
              <ElButton size="small" onClick={close}>
                取消
              </ElButton>
              <ElButton size="small" type="primary" onClick={save}>
                保存
              </ElButton>
            </div>
          </div>
        </ElDialog>
      </div>
    );
  },
});
