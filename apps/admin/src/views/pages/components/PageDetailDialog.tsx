import { defineComponent, ref, watch } from 'vue';
import { ElButton, ElMessage, ElOption, ElSelect, ElTag } from 'element-plus';
import { css } from '@emotion/css';
import type { ModuleItem, PageMeta } from '@free-code/types';
import { openPreview, getPreviewUrl } from '@/utils/open';
import { setPageModule } from '@/api/page';
import { Dialog } from '@free-code/ui';

const STATUS_LABEL: Record<string, string> = { draft: '草稿', published: '已发布', offline: '已下线' };
const STATUS_TAG: Record<string, string> = { draft: 'info', published: 'success', offline: 'warning' };

const rowLabelClass = css({ color: 'var(--el-text-color-secondary)', marginRight: '8px' });
const detailGridClass = css({ display: 'grid', gap: '14px' });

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
    const saving = ref(false);

    // 每次打开按 page.moduleId 初始化归属模块
    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) moduleId.value = props.page?.moduleId || '';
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
        const response = await setPageModule(props.page.id, moduleId.value || null);
        if (response.code !== 0) {
          ElMessage.error(response.message);
          return;
        }
        ElMessage.success('归属模块已保存');
        emit('saved');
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
          width="480px"
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
          v-slots={{
            default: () =>
              page ? (
                <div class={detailGridClass}>
                  <div>
                    <span class={rowLabelClass}>页面名称</span>
                    {page.name}
                  </div>
                  <div>
                    <span class={rowLabelClass}>描述</span>
                    {page.description || '—'}
                  </div>
                  <div>
                    <span class={rowLabelClass}>状态</span>
                    <ElTag size="small" type={STATUS_TAG[page.status] as any}>
                      {STATUS_LABEL[page.status]}
                    </ElTag>
                  </div>
                  <div>
                    <span class={rowLabelClass}>版本</span>v{page.version}
                  </div>
                  <div>
                    <span class={rowLabelClass}>作者</span>
                    {page.author}
                  </div>
                  <div>
                    <span class={rowLabelClass}>归属模块</span>
                    <ElSelect
                      v-model={moduleId.value}
                      placeholder="选择模块（未关联 = 默认主题）"
                      clearable
                      style={{ width: '210px' }}
                    >
                      {props.modules.map((module) => (
                        <ElOption key={module.id} label={module.name} value={module.id} />
                      ))}
                    </ElSelect>
                    <ElButton
                      size="small"
                      type="primary"
                      loading={saving.value}
                      onClick={handleSaveModule}
                      style={{ marginLeft: '8px' }}
                    >
                      保存
                    </ElButton>
                  </div>
                  <div>
                    <span class={rowLabelClass}>更新时间</span>
                    {page.updatedAt}
                  </div>
                </div>
              ) : null,

            footer: () => (
              <>
                <ElButton onClick={copyPreviewLink}>复制预览链接</ElButton>
                <ElButton type="primary" onClick={handlePreview}>
                  预览
                </ElButton>
              </>
            ),
          }}
        />
      );
    };
  },
});
