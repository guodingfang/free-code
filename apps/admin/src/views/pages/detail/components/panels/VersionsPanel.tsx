import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import type { PageEnv, PageVersionRecord } from '@free-code/types';
import { PAGE_ENVS, PAGE_ENV_LABELS } from '@free-code/types';
import { formatPageVersion } from '@free-code/utils';
import DetailGridPanel from '@/components/DetailGridPanel';
import { RowActions } from '@/components/list';
import { PAGE_ENV_TAG } from '@/views/pages/constants';
import { VERSION_EMPTY_HINT, versionColumns } from '../../constants';

/** 版本记录分区：快照列表 + 各环境部署指针 + 回滚（回滚覆盖工作副本并置草稿） */
export default defineComponent({
  name: 'PageVersionsPanel',
  props: {
    list: { type: Array as PropType<PageVersionRecord[]>, required: true },
    loading: { type: Boolean, default: false },
    /** 回滚与部署都要求 page:rollback / page:publish 且页面可编辑 */
    canRollback: { type: Boolean, default: true },
    canDeploy: { type: Boolean, default: true },
    onRollback: { type: Function as PropType<(record: PageVersionRecord) => void>, required: true },
    onDeploy: { type: Function as PropType<(record: PageVersionRecord) => void>, required: true },
  },
  setup(props) {
    return () => (
      <DetailGridPanel
        columns={versionColumns}
        data={props.list}
        loading={props.loading}
        hint={VERSION_EMPTY_HINT}
        v-slots={{
          version: ({ row }: any) => (
            <ElTag size="small" type="info">
              {formatPageVersion(row.version)}
            </ElTag>
          ),
          envs: ({ row }: any) => {
            const envs: PageEnv[] = Array.isArray(row.envs) ? row.envs : [];
            if (!envs.length) return <span class="text-foreground-secondary">—</span>;
            return (
              <div class="flex flex-wrap items-center gap-1">
                {envs.map((env) => (
                  <ElTag key={env} size="small" type={PAGE_ENV_TAG[env] as any}>
                    {PAGE_ENV_LABELS[env]}
                  </ElTag>
                ))}
              </div>
            );
          },
          action: ({ row }: any) => {
            const deployedEverywhere = PAGE_ENVS.every((env) => Array.isArray(row.envs) && row.envs.includes(env));
            return (
              <RowActions
                actions={[
                  {
                    key: 'rollback',
                    label: '回滚',
                    type: 'warning',
                    visible: props.canRollback,
                    onClick: () => props.onRollback(row),
                  },
                  {
                    key: 'deploy',
                    label: '部署',
                    disabled: deployedEverywhere,
                    visible: props.canDeploy,
                    title: deployedEverywhere ? '该版本已部署到全部环境' : '部署到指定环境',
                    onClick: () => props.onDeploy(row),
                  },
                ]}
              />
            );
          },
        }}
      />
    );
  },
});
