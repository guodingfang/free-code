import { computed, defineComponent } from 'vue';
import { ElInput, ElOption, ElSelect } from 'element-plus';
import { css } from '@emotion/css';
import { useDataStore, useEditorStore, usePageStore } from '@free-code/store';

const box = css({ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' });
const label = css({ fontSize: '12px', color: '#909399' });
const preview = css({
  maxHeight: '200px',
  overflow: 'auto',
  background: '#f5f7fa',
  padding: '8px',
  borderRadius: '4px',
  fontSize: '12px',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
});

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const dataStore = useDataStore();

    const selected = computed(() => editorStore.selectElementMap);
    const apiRef = computed(() => (selected.value?.config?.api as { apiId?: string | null; sourceField?: string }) || {});
    const apis = computed(() => pageStore.apis || {});

    const onSelectApi = (val: string) => {
      editorStore.editElementApi({ apiId: val || null, sourceField: apiRef.value.sourceField || '' });
    };

    const onSourceField = (val: string) => {
      const item = selected.value;
      if (!item?.config) return;
      if (!item.config.api || typeof item.config.api !== 'object') {
        item.config.api = { apiId: null, sourceField: '' };
      }
      item.config.api.sourceField = val;
      editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
    };

    const state = computed(() => {
      const id = apiRef.value.apiId;
      return id ? dataStore.states[id] : null;
    });

    return () => {
      if (!selected.value) {
        return <div class={box}>
          <div class={label}>请先选中一个组件</div>
        </div>;
      }
      return (
        <div class={box}>
          <div class={label}>数据源</div>
          <ElSelect
            modelValue={apiRef.value.apiId ?? ''}
            onUpdate:modelValue={onSelectApi}
            placeholder="选择数据源"
            clearable
          >
            {Object.entries(apis.value).map(([id, api]) => (
              <ElOption key={id} label={api.name || id} value={id} />
            ))}
          </ElSelect>

          <div class={label}>字段路径 sourceField（留空取整个数据）</div>
          <ElInput modelValue={apiRef.value.sourceField || ''} onUpdate:modelValue={onSourceField} placeholder="如 list、a.b" />

          {state.value ? (
            <div class={box}>
              <div class={label}>
                {state.value.loading ? '加载中…' : state.value.error ? `加载失败：${String(state.value.error)}` : '数据预览'}
              </div>
              <pre class={preview}>{JSON.stringify(state.value.data, null, 2)}</pre>
            </div>
          ) : null}
        </div>
      );
    };
  },
});
