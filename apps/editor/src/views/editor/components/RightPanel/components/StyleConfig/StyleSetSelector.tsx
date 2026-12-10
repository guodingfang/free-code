import { computed, defineComponent } from 'vue';
import { ElOption, ElSelect } from 'element-plus';
import { useEditorStore, usePageStore } from '@free-code/store';
import { Field, rowClass } from '../common';
import CollapsibleSection from '../common/CollapsibleSection';
import { useStyleSetCatalog } from '@/composables/useStyleSetCatalog';

/**
 * 元素级样式集：作用于该元素子树，优先级高于页面 / 模块，清空即继承。
 */
export default defineComponent({
  name: 'ElementStyleSetSelector',
  setup() {
    const editorStore = useEditorStore();
    const pageStore = usePageStore();
    const { styleSets, pageStyleSetIds } = useStyleSetCatalog();

    const currentStyleSetId = computed(() => editorStore.selectElementMap?.config.styleSetId || '');

    const pageSummary = computed(() => {
      if (pageStore.styleSetIds !== undefined && pageStore.styleSetIds.length === 0) return '页面未使用样式集';
      return `页面级 ${pageStyleSetIds.value.length} 个`;
    });

    const hint = computed(() =>
      currentStyleSetId.value
        ? '该元素及其子树使用所选样式集，未定义的 token 继续继承页面。'
        : `未选择时继承${pageSummary.value}。`,
    );

    const handleChange = (value: string) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      editorStore.setElementStyleSet(elementId, value || undefined);
    };

    return () => (
      <CollapsibleSection title="样式集" ownerKey="style">
        <div class={rowClass}>
          <Field inline label="元素样式集" hint={hint.value} note={currentStyleSetId.value ? '' : '继承页面'}>
            <ElSelect
              modelValue={currentStyleSetId.value || undefined}
              clearable
              placeholder="继承页面样式集"
              style={{ width: '100%' }}
              onChange={handleChange}
            >
              {styleSets.value.map((styleSet) => (
                <ElOption key={styleSet.id} label={styleSet.name} value={styleSet.id}>
                  <span>{styleSet.name}</span>
                  <span class="ml-2 font-mono text-[11px] text-foreground-disabled">{styleSet.code}</span>
                </ElOption>
              ))}
            </ElSelect>
          </Field>
        </div>
      </CollapsibleSection>
    );
  },
});
