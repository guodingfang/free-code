import { computed, defineComponent } from 'vue';
import { ElFormItem, ElOption, ElSelect, ElTag } from 'element-plus';
import { css } from '@emotion/css';
import { useEditorStore, usePageStore } from '@free-code/store';
import { cs } from '@free-code/utils/style';
import { Title } from '../common';
import { useStyleSetCatalog } from '@/composables/useStyleSetCatalog';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

const hintClass = css({
  fontSize: '12px',
  lineHeight: 1.6,
  color: 'var(--el-text-color-secondary)',
});

/**
 * 元素级样式集选择：只作用于该元素子树，优先级高于页面/模块级。
 * 清空表示继续继承。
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

    const handleChange = (value: string) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      editorStore.setElementStyleSet(elementId, value || undefined);
    };

    return () => (
      <>
        <Title label="样式集" />
        <ElFormItem class={FormItemStyle} label={'元素样式集'}>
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
                <ElTag size="small" type="info" style={{ marginLeft: '8px' }}>
                  {styleSet.code}
                </ElTag>
              </ElOption>
            ))}
          </ElSelect>
        </ElFormItem>
        <div class={hintClass} style={{ padding: '0 16px 8px' }}>
          {currentStyleSetId.value
            ? '该元素及其子树使用所选样式集，未定义的 token 继续继承页面。'
            : `未选择时继承${pageSummary.value}。`}
        </div>
      </>
    );
  },
});
