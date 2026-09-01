import { defineComponent } from 'vue';
import { ElButton, ElMessage, ElTag } from 'element-plus';
import { css } from '@emotion/css';
import type { PageMeta } from '@free-code/types';
import { openPreview, getPreviewUrl } from '@/utils/open';
import { Dialog } from '@free-code/ui';

const STATUS_LABEL: Record<string, string> = { draft: '草稿', published: '已发布', offline: '已下线' };
const STATUS_TAG: Record<string, string> = { draft: 'info', published: 'success', offline: 'warning' };

const rowLabelClass = css({ color: 'var(--el-text-color-secondary)', marginRight: '8px' });
const detailGridClass = css({ display: 'grid', gap: '14px' });

/** 页面详情弹窗：展示名称/描述/状态/版本/作者/更新时间，支持复制预览链接与预览 */
export default defineComponent({
  name: 'PageDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    page: { type: Object as () => PageMeta | null, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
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

    return () => {
      const page = props.page;
      return (
        <Dialog
          modelValue={props.modelValue}
          title="页面详情"
          width="480px"
          onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
        >
          {{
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
        </Dialog>
      );
    };
  },
});
