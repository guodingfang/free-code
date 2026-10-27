import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElForm, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import { IconPicker } from '@free-code/ui';
import { OFFLINE_ICON_NAMES } from '@/components/ReIcon/src/offlineIcon';
import type { BasicForm } from '../../types';
import { formBodyClass, formGridClass } from '../../styles';

/** 基本信息分区：编码只读，其余字段随保存按钮提交 */
export default defineComponent({
  name: 'ModuleBasicPanel',
  props: {
    detail: { type: Object as PropType<ModuleItem | null>, default: null },
    form: { type: Object as PropType<BasicForm>, required: true },
  },
  setup(props) {
    return () => (
      <div class={formBodyClass}>
        <ElForm labelWidth="96px" class={formGridClass}>
          <ElFormItem label="模块编码" class="col-span-full">
            <ElInput modelValue={props.detail?.code || ''} disabled />
          </ElFormItem>
          <ElFormItem label="模块名称" required>
            <ElInput v-model={props.form.name} placeholder="如 山西新能源" maxlength={50} />
          </ElFormItem>
          <ElFormItem label="状态">
            <ElSelect v-model={props.form.status} style={{ width: '100%' }}>
              <ElOption label="启用" value="enabled" />
              <ElOption label="停用" value="disabled" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="负责人">
            <ElInput v-model={props.form.leader} placeholder="负责人姓名" maxlength={50} />
          </ElFormItem>
          <ElFormItem label="图标">
            <IconPicker
              v-model={props.form.icon}
              prefix="ep"
              icons={OFFLINE_ICON_NAMES}
              placeholder="图标名（可选，如 ep:box）"
              clearable
            />
          </ElFormItem>
          <ElFormItem label="描述" class="col-span-full">
            <ElInput
              v-model={props.form.description}
              type="textarea"
              rows={4}
              placeholder="模块描述"
              maxlength={200}
              showWordLimit
            />
          </ElFormItem>
        </ElForm>
      </div>
    );
  },
});
