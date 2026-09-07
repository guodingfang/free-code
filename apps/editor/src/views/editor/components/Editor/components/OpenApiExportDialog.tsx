import { computed, defineComponent, ref, watch } from 'vue';
import { ElButton, ElMessage } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Dialog } from '@free-code/ui';
import { CodeEditor } from '@free-code/ui/src/CodeEditor';
import { usePageStore } from '@free-code/store';
import { buildOpenApi3 } from '@free-code/contract';
import type { ApiDefinition } from '@free-code/types';

/**
 * 导出 OpenAPI：读取 pageStore 的 apis + config（apiPrefix/env），调 buildOpenApi3 纯函数生成
 * OpenAPI 3.0 JSON，只读预览 → 复制 / 下载 .json。GET 源含 parameters + envelope+分页 VO schema，
 * POST/PUT 源含 requestBody；static/expression/database 不进 paths（design §7）。
 */
export default defineComponent({
  name: 'OpenApiExportDialog',
  props: {
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    /** 打开瞬间生成一次快照，避免预览随 store 实时抖动（与「数据流」快照口径一致） */
    const docSource = ref<{
      apis?: Record<string, ApiDefinition>;
      title: string;
      apiPrefix?: string;
      env?: string;
    } | null>(null);

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        docSource.value = {
          apis: pageStore.apis ? JSON.parse(JSON.stringify(pageStore.apis)) : undefined,
          title: pageStore.pageName || '页面接口契约',
          apiPrefix: pageStore.config?.props?.apiPrefix,
          env: pageStore.config?.props?.env,
        };
      },
    );

    const doc = computed(() => {
      const s = docSource.value;
      if (!s) return null;
      return buildOpenApi3(s.apis, { title: s.title, apiPrefix: s.apiPrefix, env: s.env as any });
    });

    const jsonText = computed(() => (doc.value ? JSON.stringify(doc.value, null, 2) : '[]'));

    const summary = computed(() => {
      const apis = docSource.value?.apis ?? {};
      const apiEntries = Object.values(apis).filter((a) => a.sourceType === 'api' && a.url);
      let ops = 0;
      Object.values(doc.value?.paths ?? {}).forEach((methods: any) => (ops += Object.keys(methods).length));
      const contracted = apiEntries.filter((a) => a.contract);
      return `接口 ${apiEntries.length} 个 · operation ${ops} · 其中标注契约 ${contracted.length} 个`;
    });

    const handleClose = () => emit('update:modelValue', false);

    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(jsonText.value);
        ElMessage.success('已复制 OpenAPI JSON');
      } catch {
        ElMessage.error('复制失败，请手动选择复制');
      }
    };

    const handleDownload = () => {
      const blob = new Blob([jsonText.value], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `openapi_${pageStore.pageName || 'page'}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      ElMessage.success('已下载 OpenAPI JSON');
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
        title="导出 OpenAPI 契约"
        width="760px"
        align-center
        v-slots={{
          footer: () => (
            <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
              <ElButton onClick={handleClose}>关闭</ElButton>
              <ElButton onClick={handleCopy} disabled={!doc.value}>
                复制 JSON
              </ElButton>
              <ElButton type="primary" onClick={handleDownload} disabled={!doc.value}>
                下载 .json
              </ElButton>
            </div>
          ),
        }}
      >
        <div class={css({ fontSize: '13px', color: 'var(--el-text-color-secondary)', marginBottom: '6px' })}>
          {summary.value} · sourceType 非 api（static/expression/database）自动跳过
          {docSource.value?.apiPrefix ? ` · server 前缀 ${docSource.value.apiPrefix}` : ''}
        </div>
        <CodeEditor
          class={css(cs.wid_100, { height: '520px' })}
          language="json"
          expandable={false}
          modelValue={jsonText.value}
          onUpdate:modelValue={() => undefined}
        />
      </Dialog>
    );
  },
});
