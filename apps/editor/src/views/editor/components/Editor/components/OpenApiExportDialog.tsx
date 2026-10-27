import { computed, defineAsyncComponent, defineComponent, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import { usePageStore } from '@free-code/store';
import { buildOpenApi3 } from '@free-code/contract';
import type { ApiDefinition } from '@free-code/types';

/** monaco 静态依赖（dev 下单文件 17MB+）首屏用不到，弹窗真正渲染编辑器时才下载 */
const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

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

    const openApiDocument = computed(() => {
      const source = docSource.value;
      if (!source) return null;
      return buildOpenApi3(source.apis, { title: source.title, apiPrefix: source.apiPrefix, env: source.env as any });
    });

    const jsonText = computed(() => (openApiDocument.value ? JSON.stringify(openApiDocument.value, null, 2) : '[]'));

    const summary = computed(() => {
      const apis = docSource.value?.apis ?? {};
      const apiEntries = Object.values(apis).filter((api) => api.sourceType === 'api' && api.url);
      let operationCount = 0;
      Object.values(openApiDocument.value?.paths ?? {}).forEach(
        (methods: any) => (operationCount += Object.keys(methods).length),
      );
      const contracted = apiEntries.filter((api) => api.contract);
      return `接口 ${apiEntries.length} 个 · operation ${operationCount} · 其中标注契约 ${contracted.length} 个`;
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
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `openapi_${pageStore.pageName || 'page'}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      ElMessage.success('已下载 OpenAPI JSON');
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title="导出 OpenAPI 契约"
        width="760px"
        align-center
        v-slots={{
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={handleClose}>关闭</Button>
              <Button onClick={handleCopy} disabled={!openApiDocument.value}>
                复制 JSON
              </Button>
              <Button type="primary" onClick={handleDownload} disabled={!openApiDocument.value}>
                下载 .json
              </Button>
            </div>
          ),
        }}
      >
        <div class="text-[13px] text-[var(--el-text-color-secondary)] mb-1.5">
          {summary.value} · sourceType 非 api（static/expression/database）自动跳过
          {docSource.value?.apiPrefix ? ` · server 前缀 ${docSource.value.apiPrefix}` : ''}
        </div>
        <CodeEditor
          class="w-full"
          height="520px"
          language="json"
          expandable={false}
          modelValue={jsonText.value}
          onUpdate:modelValue={() => undefined}
        />
      </Dialog>
    );
  },
});
