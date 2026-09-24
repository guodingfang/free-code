import { defineComponent, ref, watch } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElTable, ElTableColumn, ElTag, ElSpace, ElEmpty } from 'element-plus';
import { css } from '@emotion/css';
import { getPageVersions, rollbackPage } from '@/api/page';
import type { PageVersionRecord } from '@free-code/types';
import { useUserStore } from '@free-code/store';
import { Dialog } from '@free-code/ui';

/** 版本历史弹窗：列表 + 查看 schema + 回滚（回滚覆盖工作副本并置草稿） */
export default defineComponent({
  name: 'VersionHistoryDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    pageId: { type: String, default: '' },
  },
  emits: ['update:modelValue', 'rolledBack'],
  setup(props, { emit }) {
    const userStore = useUserStore();
    const versions = ref<PageVersionRecord[]>([]);
    const loading = ref(false);
    const viewSchema = ref<PageVersionRecord | null>(null); // 非空时展示查看子弹窗

    const load = async () => {
      if (!props.pageId) return;
      loading.value = true;
      try {
        const response = await getPageVersions(props.pageId);
        if (response.code !== 0) {
          ElMessage.error(response.message);
          return;
        }
        versions.value = response.data;
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) {
          viewSchema.value = null;
          load();
        }
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleRollback = async (row: PageVersionRecord) => {
      try {
        await ElMessageBox.confirm(`确定回滚到 v${row.version} 吗？将覆盖当前工作副本并置为草稿。`, '版本回滚', {
          type: 'warning',
        });
      } catch {
        return; // 取消
      }
      const response = await rollbackPage(props.pageId, row.version, userStore.name);
      if (response.code !== 0) {
        ElMessage.error(response.message);
        return;
      }
      ElMessage.success('已回滚到 v' + row.version);
      emit('rolledBack');
      emit('update:modelValue', false);
    };

    return () => {
      const current = viewSchema.value;
      return (
        <>
          <Dialog
            modelValue={props.modelValue}
            title="版本历史"
            width="760px"
            onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
          >
            {{
              default: () => (
                <div>
                  {versions.value.length === 0 && !loading.value ? (
                    <ElEmpty description="暂无版本记录" />
                  ) : (
                    <ElTable data={versions.value} v-loading={loading.value} border>
                      <ElTableColumn prop="version" label="版本" width="80">
                        {{
                          default: ({ row }: any) => <ElTag size="small">v{row.version}</ElTag>,
                        }}
                      </ElTableColumn>
                      <ElTableColumn prop="remark" label="说明" minWidth="140" />
                      <ElTableColumn prop="operator" label="操作人" width="110" />
                      <ElTableColumn prop="createdAt" label="发布时间" width="170" />
                      <ElTableColumn label="操作" width="160">
                        {{
                          default: ({ row }: any) => (
                            <ElSpace>
                              <ElButton size="small" link type="primary" onClick={() => (viewSchema.value = row)}>
                                查看
                              </ElButton>
                              <ElButton size="small" link type="warning" onClick={() => handleRollback(row)}>
                                回滚
                              </ElButton>
                            </ElSpace>
                          ),
                        }}
                      </ElTableColumn>
                    </ElTable>
                  )}
                </div>
              ),
              footer: () => (
                <ElButton type="primary" onClick={handleClose}>
                  关闭
                </ElButton>
              ),
            }}
            {current && (
              <Dialog
                modelValue={true}
                title={`v${current.version} 页面结构`}
                width="640px"
                onUpdate:modelValue={(value: boolean) => {
                  if (!value) viewSchema.value = null;
                }}
              >
                {{
                  default: () => (
                    <pre
                      class={css({
                        maxHeight: '420px',
                        overflow: 'auto',
                        fontSize: '12px',
                        lineHeight: 1.6,
                        background: 'var(--el-fill-color-lighter)',
                        padding: '12px',
                        borderRadius: '4px',
                        margin: 0,
                      })}
                    >
                      {JSON.stringify(current.schema, null, 2)}
                    </pre>
                  ),
                }}
              </Dialog>
            )}
          </Dialog>
        </>
      );
    };
  },
});
