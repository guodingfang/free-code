import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElOption, ElSelect, ElTag } from 'element-plus';
import type { PageMeta, PageSchema } from '@free-code/types';
import { formatPageVersion } from '@free-code/utils';
import { Button } from '@free-code/ui';
import { STATUS_LABEL, STATUS_TAG } from '@/views/pages/constants';
import { formBodyClass } from '@/style/detail-layout';

interface ModuleOption {
  id: string;
  name: string;
}

function renderMetaItem(label: string, value: string, mono = false) {
  return (
    <div class="flex min-w-0 flex-col gap-0.5 rounded-lg border border-border-light px-3 py-2">
      <span class="text-xs leading-4 text-foreground-secondary">{label}</span>
      <span
        class={
          mono
            ? 'break-all font-mono text-[12px] leading-5 text-foreground-emphasis'
            : 'break-all text-[13px] leading-5 text-foreground-emphasis'
        }
      >
        {value || '—'}
      </span>
    </div>
  );
}

/** 基本信息分区：只读元信息 + 可修改的归属模块（名称与描述去编辑器改） */
export default defineComponent({
  name: 'PageBasicPanel',
  props: {
    meta: { type: Object as PropType<PageMeta | null>, default: null },
    schema: { type: Object as PropType<PageSchema | null>, default: null },
    moduleId: { type: String, default: '' },
    moduleOptions: { type: Array as PropType<ModuleOption[]>, required: true },
    moduleDirty: { type: Boolean, default: false },
    saving: { type: Boolean, default: false },
    /** 无 page:update / 无页面 edit ACL 时只读展示归属模块 */
    editable: { type: Boolean, default: true },
    onUpdateModuleId: { type: Function as PropType<(value: string) => void>, required: true },
    onSaveModule: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    return () => {
      const name = props.schema?.pageName || props.meta?.name || '—';
      const description = props.meta?.description || '';
      const status = props.meta?.status;
      const pageId = props.schema?.pageId || props.meta?.id || '';
      return (
        <div class={formBodyClass}>
          <div class="flex max-w-190 flex-col gap-4">
            <div class="flex items-start justify-between gap-4 rounded-lg bg-background-subtle px-4 py-3.5">
              <div class="flex min-w-0 flex-col gap-1">
                <span class="break-all text-[16px] font-semibold leading-6 text-foreground-emphasis">{name}</span>
                <span class="break-words text-xs leading-4.5 text-foreground-secondary">
                  {description || '暂无描述'}
                </span>
              </div>
              {status && (
                <ElTag size="small" type={(STATUS_TAG[status] || 'info') as any}>
                  {STATUS_LABEL[status] || status}
                </ElTag>
              )}
            </div>

            <div class="grid grid-cols-2 gap-3">
              {renderMetaItem('版本', props.meta ? formatPageVersion(props.meta.version) : '')}
              {renderMetaItem('作者', props.meta?.author || '')}
              {renderMetaItem('创建时间', props.meta?.createdAt || '')}
              {renderMetaItem('更新时间', props.meta?.updatedAt || '')}
              <div class="col-span-full">{renderMetaItem('页面 ID', pageId, true)}</div>
            </div>

            <div class="flex flex-col gap-3 rounded-lg border border-border-light p-5">
              <div class="flex flex-wrap items-baseline gap-2">
                <span class="text-[15px] font-semibold text-foreground-emphasis">归属模块</span>
                <span class="text-xs leading-4.5 text-foreground-secondary">
                  关联后，编辑器画布与预览会应用该模块勾选的样式集主题；名称与描述请在编辑器中修改。
                </span>
              </div>
              <div class="flex items-center gap-2">
                <ElSelect
                  modelValue={props.moduleId}
                  class="min-w-0 flex-1"
                  placeholder="不关联模块（使用默认主题）"
                  clearable
                  filterable
                  disabled={!props.editable}
                  onUpdate:modelValue={(value: string) => props.onUpdateModuleId(value || '')}
                >
                  {props.moduleOptions.map((option) => (
                    <ElOption key={option.id} label={option.name} value={option.id} />
                  ))}
                </ElSelect>
                {props.editable ? (
                  <Button
                    type="primary"
                    loading={props.saving}
                    disabled={!props.moduleDirty}
                    onClick={props.onSaveModule}
                  >
                    保存
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      );
    };
  },
});
