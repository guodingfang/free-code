import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import type { ComponentAsset } from '@free-code/types';
import GridPanel from '@/components/DetailGridPanel';
import {
  COMPONENT_STATUS_LABEL,
  COMPONENT_STATUS_TAG,
  COMPONENT_VISIBILITY_LABEL,
  COMPONENT_VISIBILITY_TAG,
} from '@/constants/component';
import { COMPONENT_EMPTY_HINT, componentColumns } from '../../constants';

/** 模块私有组合组件分区 */
export default defineComponent({
  name: 'ModuleComponentsPanel',
  props: {
    list: { type: Array as PropType<ComponentAsset[]>, required: true },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <GridPanel
        columns={componentColumns}
        data={props.list}
        loading={props.loading}
        hint={COMPONENT_EMPTY_HINT}
        v-slots={{
          visibility: ({ row }: any) => (
            <ElTag size="small" type={COMPONENT_VISIBILITY_TAG[row.visibility] || 'primary'}>
              {COMPONENT_VISIBILITY_LABEL[row.visibility] || row.visibility}
            </ElTag>
          ),
          status: ({ row }: any) => (
            <ElTag size="small" type={COMPONENT_STATUS_TAG[row.status] || 'info'}>
              {COMPONENT_STATUS_LABEL[row.status] || row.status}
            </ElTag>
          ),
        }}
      />
    );
  },
});
