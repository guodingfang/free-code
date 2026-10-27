import { defineComponent, type PropType } from 'vue';
import { ElIcon, ElSwitch } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import type { ApiContract } from '@free-code/types';
import { useContractDraft } from './composables/useContractDraft';
import SectionCard from './components/SectionCard';
import ContractFieldList from './components/ContractFieldList';
import ContractParamsTable from './components/ContractParamsTable';
import { addRowClass, emptyClass, paginationClass, rootClass, switchLabelClass } from './styles';

/**
 * 契约编辑器（递归字段树 + 请求参数表）—— @free-code/ui 展示层，无业务副作用。
 * modelValue 为 ApiContract；内部可编辑副本，结构化变更后整体 emit（推断按钮由调用方驱动）。
 * origin 徽标：consumed(消费) sample(样例) manual(手工) stale(失效→页面已不再使用，灰显)。
 */
export default defineComponent({
  name: 'ContractEditor',
  props: {
    modelValue: { type: Object as PropType<ApiContract | null>, default: null },
    readonly: { type: Boolean, default: false },
    /** 是否展示「请求体（Body DTO）」区（调用方按请求方法判定：POST/PUT/DELETE 才传 true） */
    showBody: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const draft = useContractDraft({ modelValue: () => props.modelValue, readonly: () => props.readonly }, emit);

    return () => {
      const isReadonly = props.readonly;

      return (
        <div class={rootClass}>
          <SectionCard title="出参字段">
            {{
              hint: () => (
                <>
                  渲染 VO · 作用在信封 <code>{'{code, data, msg}'}</code> 解包后的那一层
                </>
              ),
              extra: () =>
                !isReadonly ? (
                  <label class={switchLabelClass}>
                    <ElSwitch
                      size="small"
                      modelValue={draft.isArray.value}
                      onChange={(value: boolean | string | number) => {
                        draft.isArray.value = !!value;
                        draft.commit();
                      }}
                    />
                    <span>响应顶层即数组</span>
                  </label>
                ) : null,
              default: () => (
                <>
                  {draft.fields.value.length || !isReadonly ? (
                    <ContractFieldList list={draft.fields.value} prefix="" readonly={isReadonly} draft={draft} />
                  ) : (
                    <div class={emptyClass}>暂无出参字段</div>
                  )}
                  {draft.pagination.value?.listField ? (
                    <div class={paginationClass}>
                      分页：行列表 {draft.pagination.value.listField}，总数{' '}
                      {draft.pagination.value.totalField || '（未标）'}
                    </div>
                  ) : null}
                </>
              ),
            }}
          </SectionCard>

          {props.showBody ? (
            <SectionCard title="请求体字段">
              {{
                hint: () => 'Body DTO · POST / PUT / DELETE 请求体 JSON 结构',
                extra: () =>
                  !isReadonly && draft.body.value ? (
                    <label class={switchLabelClass}>
                      <ElSwitch
                        size="small"
                        modelValue={draft.bodyIsArray.value}
                        onChange={(value: boolean | string | number) => {
                          draft.toggleBodyArray(value);
                        }}
                      />
                      <span>请求体顶层即数组</span>
                    </label>
                  ) : null,
                default: () => (
                  <>
                    {draft.body.value ? (
                      <ContractFieldList list={draft.bodyList()} prefix="b" readonly={isReadonly} draft={draft} />
                    ) : isReadonly ? (
                      <div class={emptyClass}>暂无请求体字段</div>
                    ) : (
                      <button type="button" class={addRowClass} onClick={draft.addBodyField}>
                        <ElIcon size={12}>
                          <Plus />
                        </ElIcon>
                        <span>添加请求体字段</span>
                      </button>
                    )}
                  </>
                ),
              }}
            </SectionCard>
          ) : null}

          {draft.params.value.length || !isReadonly ? (
            <ContractParamsTable readonly={isReadonly} draft={draft} />
          ) : null}
        </div>
      );
    };
  },
});
