import { defineComponent, type PropType } from 'vue';
import { ContractEditor } from '@free-code/ui';
import type { ApiContract } from '@free-code/types';
import type { ApiDialogApi } from '../../types';

/** VO/DTO 契约（作用于信封 data 解包后的那一层） */
export default defineComponent({
  name: 'ApiDialogContractPanel',
  props: {
    api: { type: Object as PropType<ApiDialogApi>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      return (
        <div style={{ display: api.activeTab.value === 'contract' ? 'block' : 'none' }}>
          <ContractEditor
            modelValue={api.contractDraft.value}
            readonly={api.contractReadonly.value}
            showBody={api.isBodyMethod()}
            onUpdate:modelValue={(value: ApiContract | null) => api.setContract(value)}
          />
        </div>
      );
    };
  },
});
