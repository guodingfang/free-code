import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { ModuleItem } from '@free-code/types';
import { Button, Dialog } from '@free-code/ui';
import { mutedClass } from '../../../styles';
import { MODE_OPTIONS, type ConfluenceMode } from './constants';
import { useConfluenceImport } from './composables/useConfluenceImport';
import SegmentSwitch from '../SegmentSwitch';
import PageForm from './components/PageForm';
import SpaceForm from './components/SpaceForm';
import SyncResult from './components/SyncResult';
import SyncingState from './components/SyncingState';

export default defineComponent({
  name: 'ConfluenceDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const state = useConfluenceImport({
      visible: () => props.modelValue,
      onSaved: () => emit('saved'),
      onClose: () => emit('update:modelValue', false),
    });

    const renderErrorBox = () =>
      state.errorText.value ? (
        <div class="rounded-base border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-5 text-danger">
          {state.errorText.value}
        </div>
      ) : null;

    const renderBody = () => (
      <div class="flex flex-col gap-4">
        {state.syncing.value ? null : (
          <SegmentSwitch
            options={MODE_OPTIONS}
            value={state.mode.value}
            disabled={state.busy.value}
            onChange={(mode) => {
              state.mode.value = mode as ConfluenceMode;
              state.errorText.value = '';
            }}
          />
        )}
        {state.syncing.value ? (
          <SyncingState
            spaceKey={state.form.spaceKey.trim()}
            activeStart={state.activeStart.value}
            limit={state.form.limit}
            elapsed={state.elapsed.value}
          />
        ) : null}
        {!state.syncing.value && state.mode.value === 'space' && state.result.value ? (
          <SyncResult result={state.result.value} />
        ) : null}
        {!state.syncing.value && !(state.mode.value === 'space' && state.result.value) ? (
          <>
            {state.mode.value === 'page' ? (
              <PageForm
                form={state.form}
                modules={props.modules}
                tagOptions={props.tagOptions}
                pageUrlHostWarning={state.pageUrlHostWarning.value}
              />
            ) : (
              <SpaceForm form={state.form} modules={props.modules} tagOptions={props.tagOptions} />
            )}
            {renderErrorBox()}
          </>
        ) : null}
      </div>
    );

    const renderFooter = () => {
      const syncResult = state.result.value;
      const nextStart = syncResult?.truncated ? syncResult.nextStart : null;
      const showSyncResultActions = !state.syncing.value && state.mode.value === 'space' && Boolean(syncResult);
      return (
        <div class="flex items-center justify-between gap-2">
          <span class={mutedClass}>{state.footerHint.value}</span>
          <div class="flex items-center gap-2">
            {showSyncResultActions ? (
              <>
                <Button onClick={state.close}>完成</Button>
                {nextStart != null ? (
                  <>
                    <Button onClick={() => state.submitSync(0)}>从头同步</Button>
                    <Button type="primary" onClick={() => state.submitSync(nextStart)}>
                      继续同步
                    </Button>
                  </>
                ) : (
                  <Button type="primary" onClick={() => state.submitSync(0)}>
                    再次同步
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button disabled={state.busy.value} onClick={state.close}>
                  取消
                </Button>
                <Button
                  type="primary"
                  loading={state.busy.value}
                  disabled={state.mode.value === 'space' && state.syncConflict.value}
                  onClick={state.mode.value === 'page' ? state.submitPage : () => state.submitSync(0)}
                >
                  {state.mode.value === 'page' ? '导入页面' : '开始同步'}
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
        title="Confluence 导入"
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
