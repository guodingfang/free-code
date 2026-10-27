import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import type { ComponentAsset } from '@free-code/types';
import GridPanel from './GridPanel';
import {
  COMPONENT_EMPTY_HINT,
  componentColumns,
  componentStatusLabel,
  componentVisibilityLabel,
} from '../../constants';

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
            <ElTag size="small" type="primary">
              {componentVisibilityLabel[row.visibility] || row.visibility}
            </ElTag>
          ),
          status: ({ row }: any) => (
            <ElTag
              size="small"
              type={
                row.status === 'published'
                  ? 'success'
                  : row.status === 'draft'
                    ? 'warning'
                    : row.status === 'offline'
                      ? 'info'
                      : 'danger'
              }
            >
              {componentStatusLabel[row.status] || row.status}
            </ElTag>
          ),
        }}
      />
    );
  },
});
