import { computed, defineComponent, ref } from 'vue';
import { ElButton } from 'element-plus';
import { css } from '@emotion/css';
import { useEditorStore } from '@free-code/store';
import { JsonViewer } from '@free-code/ui';
import EventActionDialog from './EventActionDialog';

const box = css({ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' });
const label = css({ fontSize: '12px', color: '#909399' });
const card = css({
  border: '1px solid var(--border-color)',
  borderRadius: '4px',
  padding: '10px',
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});
const cardTitle = css({ fontSize: '13px', fontWeight: 600 });
const actionRow = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  // padding: '6px',
  background: 'var(--background-color)',
  borderRadius: '4px',
});
const summary = css({ flex: '1', fontSize: '12px', wordBreak: 'break-all' });
const emptyHint = css({ fontSize: '12px', color: '#c0c4cc', padding: '4px 0' });

/**
 * 事件配置面板：只做结构展示（事件卡片 + 动作摘要 + JsonViewer 总览），
 * 具体动作编辑全部收敛到 EventActionDialog（Dialog + FormList）。
 */
export default defineComponent({
  setup() {
    const editorStore = useEditorStore();

    const selected = computed(() => editorStore.selectElementMap);
    const capEvents = computed<Array<{ value: string; name: string }>>(
      () => (selected.value?.events as Array<{ value: string; name: string }>) || [],
    );

    const findBinding = (eventName: string) =>
      (selected.value?.config?.events || []).find((e) => e.eventName === eventName);

    const commit = () => {
      editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
    };

    // ===== 编辑弹窗状态 =====
    const editState = ref<{ evt: { value: string; name: string }; index: number } | null>(null);
    const currentAction = computed(() => {
      if (!editState.value) return null;
      return findBinding(editState.value.evt.value)?.actions?.[editState.value.index] || null;
    });
    const openEdit = (evt: { value: string; name: string }, index: number) => {
      editState.value = { evt, index };
    };
    const closeEdit = () => {
      editState.value = null;
    };
    /** 弹窗保存：把重建后的 { type, params } 写回原动作 */
    const onSaved = (payload: { type: string; params: Record<string, any> }) => {
      const st = editState.value;
      if (!st) return;
      const b = findBinding(st.evt.value);
      const a = b?.actions?.[st.index];
      if (b && a) Object.assign(a, payload);
      commit();
    };

    const ensureBinding = (eventName: string, labelName: string) => {
      const cfg = selected.value!.config;
      if (!cfg.events) cfg.events = [];
      let b = cfg.events.find((e) => e.eventName === eventName);
      if (!b) {
        b = { nickName: labelName, eventName, actions: [] };
        cfg.events.push(b);
      }
      return b;
    };

    const addAction = (evt: { value: string; name: string }) => {
      const b = ensureBinding(evt.value, evt.name);
      b.actions.push({ type: 'callApi', params: { apiId: '' } });
      commit();
      // 添加后直接打开编辑弹窗配置
      openEdit(evt, b.actions.length - 1);
    };

    const removeAction = (evt: { value: string }, index: number) => {
      const cfg = selected.value?.config;
      if (!cfg?.events) return;
      const b = cfg.events.find((e) => e.eventName === evt.value);
      if (!b) return;
      b.actions.splice(index, 1);
      if (!b.actions.length) {
        const idx = cfg.events.indexOf(b);
        if (idx >= 0) cfg.events.splice(idx, 1);
      }
      commit();
    };

    /** 动作摘要文本 */
    const actionSummary = (a: any): string => {
      const p = a?.params || {};
      if (a?.type === 'message') return `消息提示 · ${p.content || '(空)'}`;
      return `${a?.type === 'refresh' ? '刷新接口' : '调用接口'} · ${p.apiId || '(未选数据源)'}`;
    };

    return () => {
      if (!selected.value) {
        return (
          <div class={box}>
            <div class={label}>请先选中一个组件</div>
          </div>
        );
      }
      if (!capEvents.value.length) {
        return (
          <div class={box}>
            <div class={label}>该组件无可配置事件</div>
          </div>
        );
      }
      return (
        <div class={box}>
          {capEvents.value.map((evt) => {
            const actions = findBinding(evt.value)?.actions || [];
            return (
              <div key={evt.value} class={card}>
                <div class={cardTitle}>{evt.name}</div>
                {actions.length === 0 ? <div class={emptyHint}>暂无动作</div> : null}
                {actions.map((a, i) => (
                  <div key={i} class={actionRow}>
                    <div class={summary} title={JSON.stringify(a.params || {})}>
                      {actionSummary(a)}
                    </div>
                    <div>
                      <ElButton size="small" onClick={() => openEdit(evt, i)}>
                        编辑
                      </ElButton>
                      <ElButton size="small" type="danger" onClick={() => removeAction(evt, i)}>
                        删除
                      </ElButton>
                    </div>
                  </div>
                ))}
                <ElButton size="small" onClick={() => addAction(evt)}>
                  添加动作
                </ElButton>

                <div class={label}>结构</div>
                <div style={{ height: '200px' }}>
                  <JsonViewer value={findBinding(evt.value)} expandDepth={1} boxed />
                </div>
              </div>
            );
          })}

          <EventActionDialog
            modelValue={!!editState.value}
            eventName={editState.value?.evt.name || ''}
            action={currentAction.value}
            onUpdate:modelValue={(v: boolean) => {
              if (!v) closeEdit();
            }}
            onSaved={onSaved}
          />
        </div>
      );
    };
  },
});
