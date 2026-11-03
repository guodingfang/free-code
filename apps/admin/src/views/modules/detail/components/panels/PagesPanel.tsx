import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElSpace, ElTag } from 'element-plus';
import type { PageMeta } from '@free-code/types';
import { PAGE_ENV_LABELS } from '@free-code/types';
import { Button } from '@free-code/ui';
import { PAGE_ENV_TAG, STATUS_LABEL, STATUS_TAG } from '@/views/pages/constants';
import type { PageEnvPointerRow } from '@/views/pages/envPointers';
import { openEditor, openPreview } from '@/utils/open';
import { PAGE_EMPTY_HINT, modulePageColumns } from '../../constants';
import GridPanel from '@/components/DetailGridPanel';

/** 模块归属页面分区（只读；编辑 / 预览带票据打开编辑器与渲染器） */
export default defineComponent({
  name: 'ModulePagesPanel',
  props: {
    list: { type: Array as PropType<PageMeta[]>, required: true },
    loading: { type: Boolean, default: false },
    envPointers: { type: Object as PropType<Record<string, PageEnvPointerRow[]>>, default: () => ({}) },
    envPointersLoading: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <GridPanel
        columns={modulePageColumns}
        data={props.list}
        loading={props.loading}
        hint={PAGE_EMPTY_HINT}
        v-slots={{
          description: ({ row }: any) => (
            <span class="block truncate text-left text-foreground-secondary" title={row.description}>
              {row.description || '—'}
            </span>
          ),
          status: ({ row }: any) => (
            <ElTag size="small" type={(STATUS_TAG[row.status] || 'info') as any}>
              {STATUS_LABEL[row.status] || row.status}
            </ElTag>
          ),
          publishInfo: ({ row }: any) => {
            const pointers = props.envPointers[String(row.id)];
            if (!pointers) {
              return <span class="text-foreground-secondary">{props.envPointersLoading ? '加载中…' : '—'}</span>;
            }
            if (!pointers.length) return <span class="text-foreground-secondary">未发布</span>;
            return (
              <span class="flex items-center gap-1 whitespace-nowrap">
                {pointers.map((pointer) => (
                  <ElTag key={pointer.env} size="small" type={PAGE_ENV_TAG[pointer.env] as any}>
                    {PAGE_ENV_LABELS[pointer.env]} v{pointer.version}
                  </ElTag>
                ))}
              </span>
            );
          },
          action: ({ row }: any) => (
            <ElSpace size={4}>
              <Button size="small" link type="primary" onClick={() => openEditor(row.id)}>
                编辑
              </Button>
              <Button size="small" link onClick={() => openPreview(row.id)}>
                预览
              </Button>
            </ElSpace>
          ),
        }}
      />
    );
  },
});
