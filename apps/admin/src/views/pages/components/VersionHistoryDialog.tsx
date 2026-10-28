import { defineComponent, ref, watch } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElTable, ElTableColumn, ElTag, ElSpace } from 'element-plus';
import { getPageVersionsApi, rollbackPageApi } from '@/api';
import type { PageVersionRecord } from '@free-code/types';
import { useUserStore } from '@free-code/store';
import { Dialog } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';

/**
 * 版本历史弹窗：列表 + 回滚（回滚覆盖工作副本并置草稿）。
 *
 * 原先这里还有个「查看 v{n} 页面结构」——**已去掉**：`PageVersionVO` 只有
 * `{ id, pageId, version, operator, remark, createdAt }`，**不含 schema**；
 * `GET /pages/detail` 也只吃 `id`（没有 version 入参），所以历史结构在后端拿不到。
 * 留着那个按钮只会渲染出 `undefined`。要恢复这个能力，得让后端在 `/pages/versions`
 * 里带回结构，或让 `/pages/detail` 接受 `version`。
 */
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

    const load = async () => {
      if (!props.pageId) return;
      loading.value = true;
      try {
        versions.value = await getPageVersionsApi(props.pageId);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) load();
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
      try {
        await rollbackPageApi(props.pageId, row.version, userStore.name);
        ElMessage.success('已回滚到 v' + row.version);
        emit('rolledBack');
        emit('update:modelValue', false);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="版本历史"
        width="780px"
        autoHeight
        contentHeight="60vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div>
              {versions.value.length === 0 && !loading.value ? (
                <EmptyState description="暂无版本记录" />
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
                  <ElTableColumn label="操作" width="120">
                    {{
                      default: ({ row }: any) => (
                        <ElSpace>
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
      </Dialog>
    );
  },
});
