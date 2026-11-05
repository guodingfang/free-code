import { computed, defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import type { ApiContract } from '@free-code/types';
import { cloneJson } from '@free-code/utils';
import { Button, ContractEditor, Dialog } from '@free-code/ui';
import { interceptorHintClass } from '../styles';
import Section from './Section';

/** 数据源出参 / 入参契约：编辑过程留在弹框草稿里，点「应用」才回写表单。 */
export default defineComponent({
  name: 'DataSourceContractSection',
  props: {
    contract: { type: Object as PropType<ApiContract | null>, default: null },
    showBody: { type: Boolean, default: false },
    onUpdateContract: { type: Function as PropType<(value: ApiContract | null) => void>, required: true },
  },
  setup(props) {
    const visible = ref(false);
    const draft = ref<ApiContract | null>(null);

    const summary = computed(() => {
      const contract = props.contract;
      if (!contract) return '未配置';
      const fieldCount = contract.responseData?.length ?? 0;
      const paramCount = contract.requestParams?.length ?? 0;
      const bodyText = contract.requestBody ? '有请求体' : '无请求体';
      return `出参 ${fieldCount} 个字段 · 参数 ${paramCount} 个 · ${bodyText}`;
    });

    const open = () => {
      draft.value = props.contract ? cloneJson(props.contract) : null;
      visible.value = true;
    };

    const apply = () => {
      props.onUpdateContract(draft.value);
      visible.value = false;
    };

    return () => (
      <>
        <Section title="接口契约" meta={summary.value}>
          {{
            extra: () => (
              <Button size="small" onClick={open}>
                {props.contract ? '编辑契约' : '配置契约'}
              </Button>
            ),
            default: () => (
              <div class={interceptorHintClass}>
                契约仅描述字段结构，后端原样存储；指标绑定数据源时用 responseData 的字段路径做 sourcePath 候选。
                当前后端不支持清空契约，删空后保存仍保留服务端旧值。
              </div>
            ),
          }}
        </Section>
        <Dialog
          modelValue={visible.value}
          title="接口契约"
          width="880px"
          contentHeight="70vh"
          appendToBody
          onUpdate:modelValue={(value: boolean) => (visible.value = value)}
        >
          {{
            default: () => (
              <ContractEditor
                modelValue={draft.value}
                showBody={props.showBody}
                onUpdate:modelValue={(value: ApiContract | null) => (draft.value = value)}
              />
            ),
            footer: () => (
              <div class="flex justify-end gap-2">
                <Button onClick={() => (visible.value = false)}>取消</Button>
                <Button type="primary" onClick={apply}>
                  应用
                </Button>
              </div>
            ),
          }}
        </Dialog>
      </>
    );
  },
});
