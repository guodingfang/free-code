import { computed, defineComponent, ref, watch } from 'vue';
import { ElButton, ElMessage, ElOption, ElSelect, ElTag } from 'element-plus';
import { cn } from '@/utils/cn';
import type { ModuleItem, PageMeta } from '@free-code/types';
import { openPreview, getPreviewUrl } from '@/utils/open';
import { setPageModuleApi } from '@/api';
import { Dialog } from '@free-code/ui';

const STATUS_LABEL: Record<string, string> = { draft: '草稿', published: '已发布', offline: '已下线' };
const STATUS_TAG: Record<string, string> = { draft: 'info', published: 'success', offline: 'warning' };

const bodyClass = 'flex flex-col gap-3.5';

const heroClass = 'flex items-start justify-between gap-4 rounded-lg bg-background-subtle px-4 py-3.5';

const heroMainClass = 'flex min-w-0 flex-col gap-1';

const heroTitleClass = 'break-all text-[16px] font-semibold leading-6 text-foreground-emphasis';

const heroDescClass = 'break-words text-[12px] leading-[18px] text-foreground-secondary';

const heroTagClass = 'shrink-0';

const metaGridClass = 'grid grid-cols-2 gap-x-3 gap-y-2.5';

const metaItemClass = 'flex min-w-0 flex-col gap-0.5 rounded-lg border border-border-light px-3 py-2';

const metaLabelClass = 'text-[12px] leading-4 text-foreground-secondary';

const metaValueClass = 'break-all text-[13px] leading-5 text-foreground-emphasis';

const monoClass = 'font-mono text-[12px]';

const moduleCardClass = 'flex flex-col gap-3 rounded-lg border border-border-light p-5';

const moduleHeaderClass = 'flex flex-wrap items-baseline gap-2';

const moduleTitleClass = 'text-[15px] font-semibold text-foreground-emphasis';

const moduleHintClass = 'text-[12px] leading-4 text-foreground-secondary';

const moduleRowClass = 'flex items-center gap-2';

const footerClass = 'flex items-center justify-between gap-3';

const footerActionsClass = 'flex items-center gap-2';

/** 页面详情弹窗：展示信息 + 设置归属模块（关联后渲染时应用该模块勾选的样式集主题），支持复制预览链接与预览 */
export default defineComponent({
  name: 'PageDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    page: { type: Object as () => PageMeta | null, default: null },
    modules: { type: Array as () => ModuleItem[], default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const moduleId = ref<string>('');
    /** 打开弹窗时的归属模块快照：没有变化就不让点保存，避免无意义的写请求 */
    const baselineModuleId = ref<string>('');
    const saving = ref(false);

    /**
     * 下拉选项：模块列表 + 「当前页归属模块」兜底。
     * 模块列表只取了前 100 条，页面归属的模块可能不在其中；此时后端随页面返回的
     * `moduleName` 就是唯一能显示中文名的来源，否则下拉里会露出一串雪花 ID。
     */
    const moduleOptions = computed(() => {
      const page = props.page;
      const options = props.modules.map((module) => ({ id: module.id, name: module.name }));
      if (page?.moduleId && page.moduleName && !options.some((option) => option.id === page.moduleId)) {
        options.unshift({ id: page.moduleId, name: page.moduleName });
      }
      return options;
    });

    const moduleDirty = computed(() => moduleId.value !== baselineModuleId.value);

    // 每次打开按 page.moduleId 初始化归属模块
    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const current = props.page?.moduleId || '';
        moduleId.value = current;
        baselineModuleId.value = current;
      },
    );

    const copyPreviewLink = async () => {
      if (!props.page) return;
      try {
        await navigator.clipboard.writeText(getPreviewUrl(props.page.id));
        ElMessage.success('预览链接已复制');
      } catch {
        ElMessage.error('复制失败，请手动复制');
      }
    };

    const handlePreview = () => {
      if (props.page) openPreview(props.page.id);
    };

    const handleSaveModule = async () => {
      if (!props.page) return;
      saving.value = true;
      try {
        await setPageModuleApi(props.page.id, moduleId.value || null);
        baselineModuleId.value = moduleId.value;
        ElMessage.success('归属模块已保存');
        emit('saved');
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        saving.value = false;
      }
    };

    return () => {
      const page = props.page;
      return (
        <Dialog
          modelValue={props.modelValue}
          title="页面详情"
          width="600px"
          autoHeight
          contentHeight="68vh"
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
          v-slots={{
            default: () =>
              page ? (
                <div class={bodyClass}>
                  <div class={heroClass}>
                    <div class={heroMainClass}>
                      <span class={heroTitleClass}>{page.name}</span>
                      <span class={heroDescClass}>{page.description || '暂无描述'}</span>
                    </div>
                    <ElTag class={heroTagClass} size="small" type={STATUS_TAG[page.status] as any}>
                      {STATUS_LABEL[page.status]}
                    </ElTag>
                  </div>

                  <div class={metaGridClass}>
                    <div class={metaItemClass}>
                      <span class={metaLabelClass}>版本</span>
                      <span class={metaValueClass}>v{page.version}</span>
                    </div>
                    <div class={metaItemClass}>
                      <span class={metaLabelClass}>作者</span>
                      <span class={metaValueClass}>{page.author || '—'}</span>
                    </div>
                    <div class={metaItemClass}>
                      <span class={metaLabelClass}>更新时间</span>
                      <span class={metaValueClass}>{page.updatedAt || '—'}</span>
                    </div>
                    <div class={metaItemClass}>
                      <span class={metaLabelClass}>页面 ID</span>
                      <span class={cn(metaValueClass, monoClass)}>{page.id}</span>
                    </div>
                  </div>

                  <div class={moduleCardClass}>
                    <div class={moduleHeaderClass}>
                      <span class={moduleTitleClass}>归属模块</span>
                      <span class={moduleHintClass}>关联后，编辑器画布与预览会应用该模块勾选的样式集主题</span>
                    </div>
                    <div class={moduleRowClass}>
                      <ElSelect
                        v-model={moduleId.value}
                        class="min-w-0 flex-1"
                        placeholder="不关联模块（使用默认主题）"
                        clearable
                        filterable
                      >
                        {moduleOptions.value.map((option) => (
                          <ElOption key={option.id} label={option.name} value={option.id} />
                        ))}
                      </ElSelect>
                      <ElButton
                        type="primary"
                        loading={saving.value}
                        disabled={!moduleDirty.value}
                        onClick={handleSaveModule}
                      >
                        保存
                      </ElButton>
                    </div>
                  </div>
                </div>
              ) : null,

            footer: () => (
              <div class={footerClass}>
                <ElButton link onClick={copyPreviewLink}>
                  复制预览链接
                </ElButton>
                <div class={footerActionsClass}>
                  <ElButton onClick={() => emit('update:modelValue', false)}>关闭</ElButton>
                  <ElButton type="primary" onClick={handlePreview}>
                    预览
                  </ElButton>
                </div>
              </div>
            ),
          }}
        />
      );
    };
  },
});
