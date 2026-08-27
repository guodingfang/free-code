import { computed, defineComponent, reactive, ref } from 'vue';
import { ElButton, ElCheckbox } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { useEditorStore } from '@free-code/store';
import type { Action } from '@free-code/types';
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
const cardTitle = css({ fontSize: '14px', fontWeight: 600 });
const titleRow = css({ display: 'flex', alignItems: 'center', gap: '8px', height: '32px' });
const spacer = css({ flex: '1' });
const actionRow = css({
  height: '32px',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  background: 'var(--background-color)',
  borderRadius: '4px',
});
/** 多选模式下的动作行：整行可点，hover 反馈 */
const checkRow = css({
  cursor: 'pointer',
  transition: 'background 0.15s',
  '&:hover': { background: 'rgba(0, 0, 0, 0.04)' },
});
const opRow = css({ display: 'flex', alignItems: 'center' });
const summary = css({ flex: '1', fontSize: '12px', wordBreak: 'break-all' });
const emptyHint = css({ fontSize: '12px', color: '#c0c4cc', padding: '4px 0' });

/**
 * 事件配置面板：只做结构展示（事件卡片 + 动作摘要 + JsonViewer 总览），
 * 具体动作编辑全部收敛到 EventActionDialog（Dialog + FormList）。
 *
 * 交互（空间有限改造）：
 * - 平时动作行只保留「编辑」，删除按钮不常驻；
 * - 每个事件卡片标题右侧提供「多选」入口，进入后该卡片动作行出现勾选框；
 * - 卡片内可 全选/勾选 动作 → 「删除选中」批量删除，或「取消」退出多选；
 * - 某事件动作删空后自动移除该事件绑定。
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
    /** isNew=true 表示「添加动作」：不落库，点保存才 push 进 events，取消则什么都不写 */
    const editState = ref<{ evt: { value: string; name: string }; index: number; isNew: boolean } | null>(null);
    const currentAction = computed(() => {
      const st = editState.value;
      if (!st || st.isNew) return null;
      return findBinding(st.evt.value)?.actions?.[st.index] || null;
    });
    const openEdit = (evt: { value: string; name: string }, index: number) => {
      editState.value = { evt, index, isNew: false };
    };
    const openAdd = (evt: { value: string; name: string }) => {
      editState.value = { evt, index: -1, isNew: true };
    };
    const closeEdit = () => {
      editState.value = null;
    };
    /** 弹窗保存：新增动作 push 进 events，编辑动作写回原对象 */
    const onSaved = (payload: { type: string; params: Record<string, any> }) => {
      const st = editState.value;
      if (!st) return;
      if (st.isNew) {
        const b = ensureBinding(st.evt.value, st.evt.name);
        b.actions.push(payload as Action);
      } else {
        const b = findBinding(st.evt.value);
        const a = b?.actions?.[st.index];
        if (b && a) Object.assign(a, payload);
      }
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

    /** 添加动作：只打开编辑弹窗（草稿态），点保存才写入 events；取消不落库 */
    const addAction = (evt: { value: string; name: string }) => {
      openAdd(evt);
    };

    // ===== 卡内多选删除（删除按钮平时不显示，标题处「多选」进入） =====
    /** 事件 value → 是否处于多选模式 */
    const multiMode = reactive<Record<string, boolean>>({});
    /** 事件 value → 动作索引 → 是否勾选 */
    const checked = reactive<Record<string, Record<number, boolean>>>({});

    const toggleMulti = (evtValue: string) => {
      multiMode[evtValue] = !multiMode[evtValue];
      if (multiMode[evtValue]) checked[evtValue] = {};
      else delete checked[evtValue];
    };
    const cancelMulti = (evtValue: string) => {
      delete multiMode[evtValue];
      delete checked[evtValue];
    };
    const isChecked = (evtValue: string, index: number) => !!checked[evtValue]?.[index];
    const toggleCheck = (evtValue: string, index: number) => {
      if (!checked[evtValue]) checked[evtValue] = {};
      checked[evtValue][index] = !checked[evtValue][index];
    };
    const selectedCount = (evtValue: string) => Object.values(checked[evtValue] || {}).filter(Boolean).length;
    const isAllChecked = (evtValue: string, actions: unknown[]) =>
      actions.length > 0 && actions.every((_, i) => !!checked[evtValue]?.[i]);
    const toggleAll = (evtValue: string, actions: unknown[], v: boolean) => {
      if (!checked[evtValue]) checked[evtValue] = {};
      actions.forEach((_, i) => (checked[evtValue][i] = v));
    };

    /** 批量删除勾选动作；某事件动作删空后移除该事件绑定 */
    const removeSelected = (evt: { value: string }) => {
      const cfg = selected.value?.config;
      if (!cfg?.events) return;
      const b = cfg.events.find((e) => e.eventName === evt.value);
      if (!b) return;
      const idxs = checked[evt.value] || {};
      Object.keys(idxs)
        .map(Number)
        .sort((a, b2) => b2 - a)
        .forEach((i) => {
          if (idxs[i]) b.actions.splice(i, 1);
        });
      if (!b.actions.length) {
        const idx = cfg.events.indexOf(b);
        if (idx >= 0) cfg.events.splice(idx, 1);
      }
      delete multiMode[evt.value];
      delete checked[evt.value];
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
            const inMulti = !!multiMode[evt.value];
            const count = selectedCount(evt.value);
            const all = isAllChecked(evt.value, actions);
            return (
              <div key={evt.value} class={card}>
                <div class={titleRow}>
                  <div class={cardTitle}>{evt.name}</div>
                  <div class={spacer} />
                  {inMulti ? (
                    <>
                      <ElCheckbox
                        modelValue={all}
                        indeterminate={count > 0 && !all}
                        onUpdate:modelValue={(v: CheckboxValueType) => toggleAll(evt.value, actions, v === true)}
                      >
                        全选
                      </ElCheckbox>
                      <span class={label}>已选 {count}</span>
                    </>
                  ) : actions.length ? (
                    <ElButton size="small" text type="primary" onClick={() => toggleMulti(evt.value)}>
                      多选
                    </ElButton>
                  ) : null}
                </div>

                {actions.length === 0 ? <div class={emptyHint}>暂无动作</div> : null}
                {actions.map((a, i) => (
                  <div
                    key={i}
                    class={inMulti ? `${actionRow} ${checkRow}` : actionRow}
                    onClick={inMulti ? () => toggleCheck(evt.value, i) : undefined}
                  >
                    {inMulti ? (
                      // pointer-events:none 让点击穿透到行（行 onClick 负责勾选），避免 checkbox 自带事件与行事件双触发
                      <ElCheckbox modelValue={isChecked(evt.value, i)} style={{ pointerEvents: 'none' }} />
                    ) : null}
                    <div class={summary} title={JSON.stringify(a.params || {})}>
                      {actionSummary(a)}
                    </div>
                    {!inMulti ? (
                      <ElButton size="small" onClick={() => openEdit(evt, i)}>
                        编辑
                      </ElButton>
                    ) : null}
                  </div>
                ))}

                {inMulti ? (
                  <div class={opRow}>
                    <ElButton size="small" type="danger" disabled={count === 0} onClick={() => removeSelected(evt)}>
                      删除选中
                    </ElButton>
                    <ElButton size="small" onClick={() => cancelMulti(evt.value)}>
                      取消
                    </ElButton>
                  </div>
                ) : (
                  <ElButton size="small" onClick={() => addAction(evt)}>
                    添加动作
                  </ElButton>
                )}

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
