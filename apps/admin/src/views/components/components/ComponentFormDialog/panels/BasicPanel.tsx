import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElForm, ElFormItem, ElInput, ElInputNumber, ElOption, ElSelect } from 'element-plus';
import { IconPicker } from '@free-code/ui';
import { formBodyClass } from '@/style/detail-layout';
import { GROUP_OPTIONS } from '../../../constants';
import type { ComponentFormState } from '../constants';
import { COMPONENT_ICON_NAMES, STATUS_OPTIONS } from '../constants';

export default defineComponent({
  name: 'ComponentBasicPanel',
  props: {
    form: { type: Object as PropType<ComponentFormState>, required: true },
  },
  setup(props) {
    return () => (
      <div class={formBodyClass}>
        <ElForm labelWidth="96px" model={props.form} class="max-w-190">
          <ElFormItem label="组件名称" required>
            <ElInput v-model={props.form.name} maxlength={50} showWordLimit placeholder="组件显示名称" />
          </ElFormItem>
          <ElFormItem label="所属分组">
            <ElSelect
              v-model={props.form.groupName}
              clearable
              filterable
              allow-create
              placeholder="面板分组"
              style={{ width: '100%' }}
            >
              {GROUP_OPTIONS.map((option) => (
                <ElOption key={option.value} value={option.value} label={option.label} />
              ))}
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="图标">
            <IconPicker
              v-model={props.form.icon}
              prefix="lucide"
              icons={COMPONENT_ICON_NAMES}
              placeholder="图标名（可选，如 lucide:table）"
              clearable
            />
          </ElFormItem>
          <ElFormItem label="状态">
            <ElSelect v-model={props.form.status} style={{ width: '100%' }}>
              {STATUS_OPTIONS.map((option) => (
                <ElOption key={option.value} value={option.value} label={option.label} />
              ))}
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="排序">
            <ElInputNumber
              v-model={props.form.sort}
              controls={false}
              placeholder="面板排序"
              style={{ width: '100%' }}
            />
          </ElFormItem>
          <ElFormItem label="版本">
            <ElInput v-model={props.form.version} maxlength={20} placeholder="如 1.0.0" />
          </ElFormItem>
          <ElFormItem label="描述">
            <ElInput
              v-model={props.form.description}
              type="textarea"
              rows={3}
              maxlength={200}
              showWordLimit
              placeholder="用途说明（可选）"
            />
          </ElFormItem>
        </ElForm>
      </div>
    );
  },
});
