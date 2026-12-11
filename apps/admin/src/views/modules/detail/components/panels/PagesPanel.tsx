import { defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { ElMessage, ElTag } from 'element-plus';
import type { PageEnv, PageMeta } from '@free-code/types';
import { PAGE_ENV_LABELS } from '@free-code/types';
import FileText from '~icons/lucide/file-text';
import Rocket from '~icons/lucide/rocket';
import { describePublishVersion } from '@free-code/utils';
import { RowActions, RowTitle } from '@/components/list';
import PageVersionCell from '@/views/pages/components/PageVersionCell';
import PublishDialog from '@/views/pages/components/PublishDialog';
import { STATUS_LABEL, STATUS_TAG } from '@/views/pages/constants';
import { publishPageApi } from '@/api';
import { openEditor, openPreview } from '@/utils/open';
import { PAGE_EMPTY_HINT, modulePageColumns } from '../../constants';
import GridPanel from '@/components/DetailGridPanel';

/** 模块归属页面分区（编辑 / 预览 / 发布；编辑与预览带票据打开编辑器与渲染器） */
export default defineComponent({
  name: 'ModulePagesPanel',
  props: {
    list: { type: Array as PropType<PageMeta[]>, required: true },
    loading: { type: Boolean, default: false },
  },
  emits: ['refresh'],
  setup(props, { emit }) {
    // 发布流程与页面管理列表同一套：弹框选环境 + 版本，成功后刷新本面板
    const publishTarget = ref<PageMeta | null>(null);
    const publishDialogVisible = ref(false);
    const publishing = ref(false);

    const openPublish = (row: PageMeta) => {
      publishTarget.value = row;
      publishDialogVisible.value = true;
    };

    const publish = async (env: PageEnv, version: string) => {
      const target = publishTarget.value;
      if (!target) return;
      publishing.value = true;
      try {
        const published = await publishPageApi(String(target.id), env, version);
        const notice = describePublishVersion(version, published.version, PAGE_ENV_LABELS[env]);
        if (notice.mismatch) ElMessage.warning(notice.text);
        else ElMessage.success(notice.text);
        publishDialogVisible.value = false;
        emit('refresh');
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示；弹窗保持打开便于重试 */
      } finally {
        publishing.value = false;
      }
    };

    return () => (
      <>
        <GridPanel
          columns={modulePageColumns}
          data={props.list}
          loading={props.loading}
          hint={PAGE_EMPTY_HINT}
          v-slots={{
            name: ({ row }: any) => <RowTitle icon={FileText} title={row.name} subtitle={String(row.path || row.id)} />,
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
            version: ({ row }: any) => <PageVersionCell version={row.version} envs={row.envs} />,
            action: ({ row }: any) => (
              <RowActions
                actions={[
                  { key: 'edit', label: '编辑', onClick: () => openEditor(row.id) },
                  { key: 'preview', label: '预览', type: 'default', onClick: () => openPreview(row.id) },
                  { key: 'publish', label: '发布', icon: Rocket, type: 'success', onClick: () => openPublish(row) },
                ]}
              />
            ),
          }}
        />
        <PublishDialog
          v-model={publishDialogVisible.value}
          version={publishTarget.value?.version ?? null}
          envPointers={publishTarget.value?.envs ?? []}
          loading={publishing.value}
          onConfirm={publish}
        />
      </>
    );
  },
});
