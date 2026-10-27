import { defineComponent, type PropType } from 'vue';
import { ElCheckbox, ElIcon, ElInput, ElOption, ElPopover, ElSelect } from 'element-plus';
import { ArrowDown, ArrowUp, Delete, InfoFilled, Plus } from '@element-plus/icons-vue';
import { cx } from '@emotion/css';
import type { ContractParam } from '@free-code/types';
import { PARAM_INS, PARAM_TYPES } from '../constants';
import type { ContractDraftApi } from '../types';
import {
  actionsClass,
  addRowClass,
  badgeClass,
  dangerIconBtnClass,
  emptyClass,
  iconBtnClass,
  infoBtnClass,
  nameInputClass,
  paramInSelectClass,
  popoverClass,
  requiredClass,
  rowClass,
  typeSelectClass,
} from '../styles';
import SectionCard from './SectionCard';

export default defineComponent({
  name: 'ContractParamsTable',
  props: {
    readonly: { type: Boolean, default: false },
    draft: { type: Object as PropType<ContractDraftApi>, required: true },
  },
  setup(props) {
    return () => {
      const { draft, readonly } = props;

      return (
        <SectionCard title="请求参数">
          {{
            hint: () => 'DTO：query / path / header',
            default: () => (
              <>
                {draft.params.value.length ? (
                  draft.params.value.map((param, index) => (
                    <div class={rowClass} key={index}>
                      <span class={badgeClass(param.in)}>{param.in}</span>
                      <ElInput
                        class={nameInputClass}
                        size="small"
                        modelValue={param.name}
                        disabled={readonly}
                        placeholder="参数名"
                        onUpdate:modelValue={(value: string) => {
                          param.name = value;
                          draft.commit();
                        }}
                      />
                      <ElSelect
                        class={paramInSelectClass}
                        size="small"
                        modelValue={param.in}
                        disabled={readonly}
                        onChange={(value: ContractParam['in']) => {
                          param.in = value;
                          draft.commit();
                        }}
                      >
                        {PARAM_INS.map((type) => (
                          <ElOption key={type} label={type} value={type} />
                        ))}
                      </ElSelect>
                      <ElSelect
                        class={typeSelectClass}
                        size="small"
                        modelValue={param.type}
                        disabled={readonly}
                        onChange={(value: ContractParam['type']) => {
                          param.type = value;
                          draft.commit();
                        }}
                      >
                        {PARAM_TYPES.map((type) => (
                          <ElOption key={type} label={type} value={type} />
                        ))}
                      </ElSelect>
                      <ElCheckbox
                        class={requiredClass}
                        size="small"
                        modelValue={!!param.required}
                        disabled={readonly}
                        onChange={(value: boolean | string | number) => {
                          param.required = !!value;
                          draft.commit();
                        }}
                        label="必填"
                      />
                      {!readonly ? (
                        <>
                          <ElPopover trigger="click" width="240">
                            {{
                              reference: () => (
                                <button type="button" class={cx(iconBtnClass, infoBtnClass)} title="描述 / 示例">
                                  <ElIcon
                                    size={13}
                                    style={{ color: param.description ? 'var(--primary-color)' : undefined }}
                                  >
                                    <InfoFilled />
                                  </ElIcon>
                                </button>
                              ),
                              default: () => (
                                <div class={popoverClass}>
                                  <ElInput
                                    size="small"
                                    modelValue={param.description}
                                    placeholder="说明"
                                    onUpdate:modelValue={(value: string) => {
                                      param.description = value;
                                      draft.commit();
                                    }}
                                  />
                                  <ElInput
                                    size="small"
                                    modelValue={param.example == null ? '' : String(param.example)}
                                    placeholder="示例值"
                                    onUpdate:modelValue={(value: string) => {
                                      param.example = value;
                                      draft.commit();
                                    }}
                                  />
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
                              onClick={() => draft.moveParam(index, -1)}
                            >
                              <ElIcon size={12}>
                                <ArrowUp />
                              </ElIcon>
                            </button>
                            <button
                              type="button"
                              class={iconBtnClass}
                              title="下移"
                              disabled={index === draft.params.value.length - 1}
                              onClick={() => draft.moveParam(index, 1)}
                            >
                              <ElIcon size={12}>
                                <ArrowDown />
                              </ElIcon>
                            </button>
                            <button
                              type="button"
                              class={cx(iconBtnClass, dangerIconBtnClass)}
                              title="删除参数"
                              onClick={() => draft.removeParam(index)}
                            >
                              <ElIcon size={12}>
                                <Delete />
                              </ElIcon>
                            </button>
                          </span>
                        </>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <div class={emptyClass}>暂无请求参数</div>
                )}
                {!readonly ? (
                  <button type="button" class={addRowClass} onClick={draft.addParam}>
                    <ElIcon size={12}>
                      <Plus />
                    </ElIcon>
                    <span>添加参数</span>
                  </button>
                ) : null}
              </>
            ),
          }}
        </SectionCard>
      );
    };
  },
});
