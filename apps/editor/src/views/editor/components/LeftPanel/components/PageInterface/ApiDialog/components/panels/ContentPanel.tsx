import { defineComponent, type PropType } from 'vue';
import { FormList } from '@free-code/ui/Form';
import type { ApiDialogApi } from '../../types';
import { panelFormClass } from '../../styles';
import { LazyCodeEditor } from '../../lazyCodeEditor';

/** 非 api 类型（static / expression / database）的数据内容 */
export default defineComponent({
  name: 'ApiDialogContentPanel',
  props: {
    api: { type: Object as PropType<ApiDialogApi>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      return (
        <div style={{ display: api.activeTab.value === 'content' ? 'block' : 'none' }}>
          <div class={panelFormClass}>
            <FormList
              ref={api.formRefExtra}
              modelValue={api.form}
              schema={api.extraSchema.value}
              labelWidth="120px"
              v-slots={{
                data: () => (
                  <LazyCodeEditor class="w-full" height="120px" v-model={api.form.data} readOnly={api.readonly} />
                ),
                expression: () => (
                  <LazyCodeEditor class="w-full" height="120px" v-model={api.form.expression} readOnly={api.readonly} />
                ),
                sql: () => (
                  <LazyCodeEditor
                    class="w-full"
                    height="120px"
                    language="sql"
                    v-model={api.form.sql}
                    readOnly={api.readonly}
                  />
                ),
              }}
            />
          </div>
        </div>
      );
    };
  },
});
