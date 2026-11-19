import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { ModuleItem } from '@free-code/types';
import { Button, Dialog } from '@free-code/ui';
import { mutedClass } from '../../../styles';
import { yuqueStatus } from '../../../yuqueAvailability';
import SegmentSwitch from '../SegmentSwitch';
import { useYuqueImport } from './composables/useYuqueImport';
import DocForm from './components/DocForm';
import SyncForm from './components/SyncForm';
import SyncResult from './components/SyncResult';
import SyncingState from './components/SyncingState';
import { MODE_OPTIONS, type YuqueMode } from './constants';

export default defineComponent({
  name: 'YuqueDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const state = useYuqueImport({
      visible: () => props.modelValue,
      onSaved: () => emit('saved'),
      onClose: () => emit('update:modelValue', false),
    });

    /** 只做前置提示，不拦截提交：host 白名单的最终判定在服务端（1001 会给出实际与允许域名） */
    const hostWarning = () => {
      const raw = state.form.docUrl.trim();
      const allowed = yuqueStatus.value?.allowedHosts ?? [];
      if (!raw || !allowed.length) return '';
      try {
        const host = new URL(raw).hostname.toLowerCase();
        const matched = allowed.some((item) => item.toLowerCase() === host);
        return matched ? '' : `域名 ${host} 不在允许列表（${allowed.join('、')}），后端会拒绝导入。`;
      } catch {
        return '';
      }
    };

    const renderErrorBox = () =>
      state.errorText.value ? (
        <div class="rounded-base border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-5 text-danger">
          {state.errorText.value}
        </div>
      ) : null;

    const renderBody = () => {
      // 只在同步且还没拿到任何结果时展示阻塞态；结果出来后原地展示总账
      const showSyncing = state.syncing.value && state.totals.value.batches === 0;
      const showResult = !state.syncing.value && state.mode.value === 'sync' && state.totals.value.batches > 0;
      return (
        <div class="flex flex-col gap-4">
          {state.syncing.value || showResult ? null : (
            <SegmentSwitch
              options={MODE_OPTIONS}
              value={state.mode.value}
              disabled={state.busy.value}
              onChange={(mode) => {
                state.mode.value = mode as YuqueMode;
                state.errorText.value = '';
              }}
            />
          )}
          {showSyncing ? (
            <SyncingState
              namespace={state.totals.value.namespace || yuqueStatus.value?.namespace || ''}
              progressText={state.progressText.value}
              limit={state.form.limit}
              batches={state.totals.value.batches}
              elapsed={state.elapsed.value}
            />
          ) : null}
          {/* 续扫期间也要能看到进度：批次之间保持结果卡片 + 顶部进行中提示 */}
          {state.syncing.value && state.totals.value.batches > 0 ? (
            <div class="rounded-base border border-primary/25 bg-primary/[0.06] px-3 py-2 text-[12px] leading-5 text-foreground">
              {state.progressText.value}，正在继续处理剩余文档（第 {state.totals.value.batches + 1} 批）…
            </div>
          ) : null}
          {showResult ? <SyncResult totals={state.totals.value} outcome={state.outcome.value} /> : null}
          {state.syncing.value ? null : showResult ? null : state.mode.value === 'doc' ? (
            <DocForm
              form={state.form}
              modules={props.modules}
              tagOptions={props.tagOptions}
              hostWarning={hostWarning()}
            />
          ) : (
            <SyncForm
              form={state.form}
              modules={props.modules}
              tagOptions={props.tagOptions}
              namespace={yuqueStatus.value?.namespace || ''}
              tocRootUuid={yuqueStatus.value?.tocRootUuid || ''}
            />
          )}
          {/* 续扫中途失败时结果卡片仍在，错误必须独立渲染，不能挂在表单分支里 */}
          {state.syncing.value ? null : renderErrorBox()}
        </div>
      );
    };

    const renderFooter = () => {
      const hasResult = !state.syncing.value && state.mode.value === 'sync' && state.totals.value.batches > 0;
      return (
        <div class="flex items-center justify-between gap-2">
          <span class={mutedClass}>{state.footerHint.value}</span>
          <div class="flex items-center gap-2">
            {hasResult ? (
              <>
                <Button onClick={state.close}>完成</Button>
                <Button type="primary" onClick={() => void state.submitSync()}>
                  再次同步
                </Button>
              </>
            ) : (
              <>
                <Button disabled={state.busy.value} onClick={state.close}>
                  取消
                </Button>
                <Button
                  type="primary"
                  loading={state.busy.value}
                  disabled={state.mode.value === 'sync' && state.syncConflict.value}
                  onClick={state.mode.value === 'doc' ? state.submitDoc : () => void state.submitSync()}
                >
                  {state.mode.value === 'doc' ? '导入文档' : '开始同步'}
                </Button>
              </>
            )}
          </div>
        </div>
      );
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="从语雀导入"
        width="800px"
        contentHeight="72vh"
        appendToBody
        showClose={!state.busy.value}
        closeOnPressEscape={!state.busy.value}
        onUpdate:modelValue={(value: boolean) => {
          if (!state.busy.value) emit('update:modelValue', value);
        }}
      >
        {{
          default: () => renderBody(),
          footer: () => renderFooter(),
        }}
      </Dialog>
    );
  },
});
