import { defineComponent, type PropType } from 'vue';
import { ElCheckbox, ElIcon, ElInput, ElOption, ElPopover, ElSelect } from 'element-plus';
import { ArrowDown, ArrowUp, CaretBottom, CaretRight, Delete, InfoFilled } from '@element-plus/icons-vue';
import { cx } from '@emotion/css';
import type { ContractField } from '@free-code/types';
import { Button } from '../../General/Button';
import { FIELD_TYPES, ORIGIN_META } from '../constants';
import { childListOf } from '../utils';
import type { ContractDraftApi } from '../types';
import {
  actionsClass,
  badgeClass,
  caretPlaceholderClass,
  dangerIconBtnClass,
  iconBtnClass,
  infoBtnClass,
  nameInputClass,
  popoverClass,
  popoverLabelClass,
  requiredClass,
  rowClass,
  scalarHintClass,
  staleRowClass,
  subtreeClass,
  toggleClass,
  typeSelectClass,
} from '../styles';

export default defineComponent({
  name: 'ContractFieldRow',
  props: {
    field: { type: Object as PropType<ContractField>, required: true },
    index: { type: Number, required: true },
    list: { type: Array as PropType<ContractField[]>, required: true },
    rowKey: { type: String, required: true },
    readonly: { type: Boolean, default: false },
    draft: { type: Object as PropType<ContractDraftApi>, required: true },
    /** 递归渲染入口由列表组件注入，避免 Row ↔ List 互相 import */
    renderList: { type: Function as PropType<(list: ContractField[], prefix: string) => any>, required: true },
  },
  setup(props) {
    return () => {
      const { field, index, list, readonly, draft, rowKey } = props;
      const children = childListOf(field);
      const open = draft.expanded.value.has(rowKey);
      const scalarHint = field.type === 'array' && field.items && field.items.type !== 'object';

      return (
        <div>
          <div class={cx(rowClass, field.origin === 'stale' ? staleRowClass : undefined)}>
            {children ? (
              <button type="button" class={toggleClass} onClick={() => draft.toggle(rowKey)}>
                <ElIcon size={12}>{open ? <CaretBottom /> : <CaretRight />}</ElIcon>
              </button>
            ) : (
              <span class={caretPlaceholderClass} />
            )}
            <ElInput
              class={nameInputClass}
              size="small"
              modelValue={field.name}
              disabled={readonly}
              placeholder="字段名"
              onUpdate:modelValue={(value: string) => {
                field.name = value;
                draft.commit();
              }}
            />
            <ElSelect
              class={typeSelectClass}
              size="small"
              modelValue={field.type}
              disabled={readonly}
              onChange={(value: ContractField['type']) => draft.toggleType(field, value)}
            >
              {FIELD_TYPES.map((type) => (
                <ElOption key={type} label={type} value={type} />
              ))}
            </ElSelect>
            {field.origin !== 'stale' ? (
              <ElCheckbox
                class={requiredClass}
                size="small"
                modelValue={!!field.required}
                disabled={readonly}
                onChange={(value: boolean | string | number) => {
                  field.required = !!value;
                  draft.commit();
                }}
                label="必填"
              />
            ) : null}
            {scalarHint ? <span class={scalarHintClass}>元素:{field.items?.type}</span> : null}
            <span
              class={badgeClass(field.origin)}
              title={field.origin === 'stale' ? '页面已不使用此字段（保留供参考）' : `来源：${field.origin}`}
            >
              {ORIGIN_META[field.origin]?.label ?? field.origin}
            </span>
            {!readonly ? (
              <>
                <ElPopover trigger="click" width="260">
                  {{
                    reference: () => (
                      <button type="button" class={cx(iconBtnClass, infoBtnClass)} title="描述 / 示例 / 格式 / enum">
                        <ElIcon size={13} style={{ color: field.description ? 'var(--primary-color)' : undefined }}>
                          <InfoFilled />
                        </ElIcon>
                      </button>
                    ),
                    default: () => (
                      <div class={popoverClass}>
                        <div>
                          <div class={popoverLabelClass}>描述</div>
                          <ElInput
                            size="small"
                            modelValue={field.description}
                            placeholder="给后端看的字段说明"
                            onUpdate:modelValue={(value: string) => draft.setMeta(field, { description: value })}
                          />
                        </div>
                        <div>
                          <div class={popoverLabelClass}>示例</div>
                          <ElInput
                            size="small"
                            modelValue={field.example == null ? '' : String(field.example)}
                            placeholder="示例值"
                            onUpdate:modelValue={(value: string) => draft.setMeta(field, { example: value })}
                          />
                        </div>
                        <div>
                          <div class={popoverLabelClass}>format（可选）</div>
                          <ElInput
                            size="small"
                            modelValue={field.format}
                            placeholder="如 date-time / email / int64"
                            onUpdate:modelValue={(value: string) => draft.setMeta(field, { format: value })}
                          />
                        </div>
                        <div>
                          <div class={popoverLabelClass}>enum（每行一个）</div>
                          <ElInput
                            type="textarea"
                            rows={3}
                            modelValue={(field.enum ?? []).map((entry) => String(entry)).join('\n')}
                            onUpdate:modelValue={(value: string) =>
                              draft.setMeta(field, {
                                enum: value
                                  .split('\n')
                                  .map((entry) => entry.trim())
                                  .filter(Boolean),
                              })
                            }
                          />
                        </div>
                        {children ? (
                          <Button
                            size="small"
                            disabled={!field.properties && field.type !== 'array'}
                            onClick={() => draft.addChild(list, field)}
                          >
                            + 添加子字段
                          </Button>
                        ) : null}
                      </div>
                    ),
                  }}
                </ElPopover>
                <span class={cx(actionsClass, 'contract-row-actions')}>
                  <button
                    type="button"
                    class={iconBtnClass}
                    title="上移"
                    disabled={index === 0}
                    onClick={() => draft.moveField(list, index, -1)}
                  >
                    <ElIcon size={12}>
                      <ArrowUp />
                    </ElIcon>
                  </button>
                  <button
                    type="button"
                    class={iconBtnClass}
                    title="下移"
                    disabled={index === list.length - 1}
                    onClick={() => draft.moveField(list, index, 1)}
                  >
                    <ElIcon size={12}>
                      <ArrowDown />
                    </ElIcon>
                  </button>
                  <button
                    type="button"
                    class={cx(iconBtnClass, dangerIconBtnClass)}
                    title="删除字段"
                    onClick={() => draft.removeField(list, index)}
                  >
                    <ElIcon size={12}>
                      <Delete />
                    </ElIcon>
                  </button>
                </span>
              </>
            ) : null}
          </div>
          {open && children ? <div class={subtreeClass}>{props.renderList(children, rowKey)}</div> : null}
        </div>
      );
    };
  },
});
