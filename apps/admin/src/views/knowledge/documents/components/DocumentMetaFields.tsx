import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElOption, ElSelect } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import type { KnowledgeDocType, KnowledgeSensitivity } from '@/api';
import { DOC_TYPE_OPTIONS, SENSITIVITY_OPTIONS } from '../../constants';
import Field from '../../components/Field';

export interface DocumentMetaForm {
  moduleId: string;
  docType: KnowledgeDocType;
  sensitivity: KnowledgeSensitivity;
  tags: string[];
}

/** 新建 / 上传 / Confluence 导入共用的文档元数据字段；默认插槽落在密级与标签之间 */
export default defineComponent({
  name: 'DocumentMetaFields',
  props: {
    form: { type: Object as PropType<DocumentMetaForm>, required: true },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
    moduleHint: { type: String, default: '不选 = 全局文档' },
    tagHint: { type: String, default: '最多 20 个，输入后回车创建' },
    /** 文档类型 / 密级是否显示必填星号 */
    required: { type: Boolean, default: false },
    tagsFull: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    return () => (
      <>
        <Field label="归属模块" hint={props.moduleHint}>
          <ElSelect v-model={props.form.moduleId} clearable filterable placeholder="全局" style={{ width: '100%' }}>
            {props.modules.map((module) => (
              <ElOption key={module.id} label={module.name} value={module.id} />
            ))}
          </ElSelect>
        </Field>
        <Field label="文档类型" required={props.required}>
          <ElSelect v-model={props.form.docType} style={{ width: '100%' }}>
            {DOC_TYPE_OPTIONS.map((option) => (
              <ElOption key={option.value} label={option.label} value={option.value} />
            ))}
          </ElSelect>
        </Field>
        <Field label="密级" required={props.required}>
          <ElSelect v-model={props.form.sensitivity} style={{ width: '100%' }}>
            {SENSITIVITY_OPTIONS.map((option) => (
              <ElOption key={option.value} label={option.label} value={option.value} />
            ))}
          </ElSelect>
        </Field>
        {slots.default?.()}
        <Field label="标签" hint={props.tagHint} full={props.tagsFull}>
          <ElSelect
            v-model={props.form.tags}
            multiple
            filterable
            allow-create
            default-first-option
            placeholder="选择或输入标签"
            style={{ width: '100%' }}
          >
            {props.tagOptions.map((tag) => (
              <ElOption key={tag} label={tag} value={tag} />
            ))}
          </ElSelect>
        </Field>
      </>
    );
  },
});
