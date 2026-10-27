import { computed, defineComponent } from 'vue';
import { ElScrollbar } from 'element-plus';
import { PanelEmpty } from '@free-code/ui';
import { useEditorStore } from '@free-code/store';
import { useApiBinding } from './composables/useApiBinding';
import { useTransforms } from './composables/useTransforms';
import BindingCard from './components/BindingCard';
import FieldPathCard from './components/FieldPathCard';
import TransformRuleList from './components/TransformRuleList';
import PreviewSection from './components/PreviewSection';
import TransformRuleDialog from './TransformRuleDialog';

/** 数据源面板：绑定、字段路径、转换规则与数据预览 */
export default defineComponent({
  setup() {
    const editorStore = useEditorStore();
    const selected = computed(() => editorStore.selectElementMap);

    const binding = useApiBinding();
    const transforms = useTransforms({
      ensureApi: binding.ensureApi,
      selectedTransforms: binding.selectedTransforms,
      commit: binding.commit,
    });

    return () => {
      if (!selected.value) {
        return (
          <div class="h-full">
            <PanelEmpty icon="lucide:database" title="未选中组件" hint="选中组件后，可以为它绑定接口或字典作为数据源" />
          </div>
        );
      }

      return (
        <ElScrollbar class="h-full">
          <div class="flex flex-col pb-4">
            {/* 数据源绑定 */}
            <BindingCard binding={binding} />

            {/* 字段路径 / 数据处理（仅 API） */}
            {binding.sourceKind.value === 'api' ? (
              <>
                <FieldPathCard binding={binding} />
                <TransformRuleList binding={binding} transforms={transforms} />
              </>
            ) : null}

            {/* 数据预览 */}
            <PreviewSection binding={binding} />

            <TransformRuleDialog
              modelValue={transforms.ruleDialog.value}
              rule={transforms.editingRule.value}
              onUpdate:modelValue={(value: boolean) => {
                transforms.ruleDialog.value = value;
              }}
              onSaved={transforms.onRuleSaved}
            />
          </div>
        </ElScrollbar>
      );
    };
  },
});
