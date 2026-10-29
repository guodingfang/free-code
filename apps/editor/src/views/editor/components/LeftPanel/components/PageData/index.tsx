import { computed, defineComponent, defineAsyncComponent, ref, toRaw, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { Button, PanelToolbar } from '@free-code/ui';
import { usePageStore, useDataStore, useEditorStore } from '@free-code/store';
import { hintTextClass, moduleHeaderClass } from '../../../../styles/editorUi';

const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

const dirtyChipClass =
  "inline-flex items-center gap-1 h-5 px-2 rounded-full bg-[color-mix(in_srgb,var(--warning-color)_14%,transparent)] text-[11px] leading-4 text-warning before:content-[''] before:w-[5px] before:h-[5px] before:rounded-full before:bg-current";

const conflictChipClass =
  'inline-flex items-center gap-1 h-5 px-2 rounded-full bg-[color-mix(in_srgb,var(--danger-color)_12%,transparent)] text-[11px] leading-4 text-danger';

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    // appliedValue 是「画布当前用的数据」基线，codeValue 是编辑器里的内容；
    // 两者不一致才允许「应用」或「还原」，避免无改动时误点。
    const appliedValue = ref(JSON.stringify(toRaw(pageStore.$state), null, 2));
    const codeValue = ref(appliedValue.value);
    const dirty = computed(() => codeValue.value !== appliedValue.value);
    /** 面板里还有未应用修改时画布被整体替换（AI 应用 / 撤销 / 重做） */
    const conflict = ref(false);

    const takeSnapshot = () => JSON.stringify(toRaw(pageStore.$state), null, 2);

    // AI 应用、撤销、重做会整体替换页面结构：基线跟着刷新。
    // 没有未应用修改就直接换掉编辑器内容；有的话保留用户输入并提示冲突，
    // 否则用户正在写的 JSON 会被静默冲掉。
    watch(
      () => editorStore.schemaRevision,
      () => {
        if (dirty.value) {
          conflict.value = true;
          return;
        }
        appliedValue.value = takeSnapshot();
        codeValue.value = appliedValue.value;
        conflict.value = false;
      },
    );

    const handleApply = () => {
      if (!dirty.value) return;
      try {
        // 把代码编辑器里当前编辑的 JSON 应用到页面 store → 画布（页面展示）随之更新。
        // JSON.parse 天然生成全新引用，setPageData 赋值必然触发响应式重渲染。
        const data = JSON.parse(codeValue.value);
        pageStore.setPageData(data);
        // setPageData 内的 syncApis 只排自动加载队列（data.ts 的 scheduleAutoLoad），且队列对
        // 已存在状态幂等跳过；应用 JSON 属于整页重新初始化，用 forceAutoLoad 让 autoLoad 数据源
        // 全部按最新定义 + 自动加载参数重放，仍走同一个 gate 与串行队列（不会双发）。
        useDataStore().forceAutoLoad();
        // 应用成功后以当前内容为新基线，「还原」回到这里
        appliedValue.value = codeValue.value;
        conflict.value = false;
        ElMessage.success('已应用页面数据');
      } catch {
        ElMessage.warning('JSON 格式错误，无法应用');
      }
    };

    /** 放弃尚未应用的修改，回到画布当前内容（画布被外部替换过时以新内容为准） */
    const handleReset = () => {
      if (!dirty.value && !conflict.value) return;
      appliedValue.value = takeSnapshot();
      codeValue.value = appliedValue.value;
      conflict.value = false;
    };

    return () => {
      return (
        <div class="h-full flex flex-col">
          <PanelToolbar class={moduleHeaderClass}>
            <Button type="primary" size="small" disabled={!dirty.value} onClick={handleApply}>
              应用
            </Button>
            <Button size="small" disabled={!dirty.value} onClick={handleReset}>
              还原
            </Button>
            {conflict.value ? (
              <span class={conflictChipClass}>画布已变更</span>
            ) : dirty.value ? (
              <span class={dirtyChipClass}>未应用</span>
            ) : (
              <span class={hintTextClass}>JSON 与画布一致</span>
            )}
          </PanelToolbar>
          {/* 必须双向绑定：CodeEditor 改内容只 emit update:modelValue，
              漏掉绑定的话「应用」解析到的仍是初始快照，页面看起来没生效 */}
          <div class="flex-1 min-h-0">
            <CodeEditor v-model={codeValue.value} />
          </div>
        </div>
      );
    };
  },
});
