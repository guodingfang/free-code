import { defineComponent, type PropType } from 'vue';
import { FormList } from '@free-code/ui/Form';
import VariableWriteEditor from '@/components/VariableWriteEditor';
import type { VariableWriteRule } from '@free-code/types';
import type { ApiDialogApi } from '../../types';
import { argsBlockClass, argsTitleClass, panelFormClass, panelHintClass } from '../../styles';

/** 出参：信封解包字段 + 返回数据写入页面变量（字段级映射） */
export default defineComponent({
  name: 'ApiDialogResponsePanel',
  props: {
    api: { type: Object as PropType<ApiDialogApi>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      return (
        <div style={{ display: api.activeTab.value === 'response' ? 'block' : 'none' }}>
          <div class={panelFormClass}>
            <FormList
              ref={api.formRefResponse}
              modelValue={api.form}
              schema={api.apiResponseSchema.value}
              labelWidth="120px"
            />
          </div>

          {/* 返回数据 → 页面变量：字段级映射，可多条；未配置时接口只更新自身 states，不碰变量 */}
          <div class={argsBlockClass}>
            <div class={argsTitleClass}>数据写入页面变量</div>
            <div class={panelHintClass}>
              接口成功返回后，把 data 里的字段写进页面变量（自动加载 / 组件绑定 / 事件调用都会写，按顺序执行）。
              「取返回值」留空 = 整个 data；「变量内字段」留空 = 覆盖整个变量，填了只更新该字段。
            </div>
            <VariableWriteEditor
              modelValue={api.form.variableWrites}
              variables={api.variables.value}
              sourceOptions={api.sourceOptions.value}
              readonly={api.readonly}
              onUpdate:modelValue={(rules: VariableWriteRule[]) => api.setVariableWrites(rules)}
            />
          </div>
        </div>
      );
    };
  },
});
