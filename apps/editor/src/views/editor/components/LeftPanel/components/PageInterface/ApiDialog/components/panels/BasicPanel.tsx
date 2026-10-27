import { defineComponent, type PropType } from 'vue';
import { ElTreeSelect } from 'element-plus';
import { FormList } from '@free-code/ui/Form';
import type { ApiDialogApi } from '../../types';
import { panelFormClass, panelHintClass } from '../../styles';

/** 基础信息：公共识别字段 + 「挂载组件」树选择（始终挂载，校验 ref 不因切分区丢失） */
export default defineComponent({
  name: 'ApiDialogBasicPanel',
  props: {
    api: { type: Object as PropType<ApiDialogApi>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      return (
        <div style={{ display: api.activeTab.value === 'basic' ? 'block' : 'none' }}>
          <div class={panelFormClass}>
            <FormList
              ref={api.formRefCommon}
              modelValue={api.form}
              schema={api.commonSchema.value}
              labelWidth="120px"
              v-slots={{
                autoLoadElementId: () => (
                  <ElTreeSelect
                    v-model={api.form.autoLoadElementId}
                    data={api.autoLoadElementTree.value}
                    node-key="value"
                    props={{ label: 'label', children: 'children' }}
                    render-after-expand={false}
                    default-expand-all
                    // 允许选父组件（容器）：EP 单选树默认只让叶子节点可选中，父节点点击只是展开。
                    // checkStrictly 打开后任意层级都能选中；展开改由节点前的箭头负责。
                    checkStrictly
                    clearable
                    filterable
                    disabled={api.readonly}
                    placeholder="页面加载（默认）"
                    class="w-full"
                  />
                ),
              }}
            />
          </div>
          {api.form.autoLoad ? (
            <div class={panelHintClass}>
              {api.autoLoadElementMissing.value
                ? '挂载组件已删除，该接口不会自动加载；请改回「页面加载（默认）」或重新选择组件。'
                : api.form.sourceType === 'api'
                  ? api.currentAutoLoadElementId.value
                    ? '所选组件挂载后自动加载（每个页面会话仅一次）；参数在「入参」Tab 配置。'
                    : '页面初始化后按接口顺序自动加载；参数在「入参」Tab 配置。'
                  : '未选组件时页面初始化后自动加载；选了组件则等该组件挂载后再加载。'}
            </div>
          ) : null}
        </div>
      );
    };
  },
});
