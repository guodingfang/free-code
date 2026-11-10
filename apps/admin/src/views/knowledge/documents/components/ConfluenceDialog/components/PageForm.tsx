import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import Field from '../../../../components/Field';
import { formGridClass } from '../../../../styles';
import type { ConfluenceFormState } from '../constants';
import DocumentMetaFields from '../../DocumentMetaFields';

export default defineComponent({
  name: 'ConfluencePageForm',
  props: {
    form: { type: Object as PropType<ConfluenceFormState>, required: true },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
    pageUrlHostWarning: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <div class={formGridClass}>
        <Field label="页面 ID" required hint="纯数字，1–32 位；与页面链接二选一">
          <ElInput v-model={props.form.pageId} placeholder="如 123456" />
        </Field>
        <Field label="页面链接" hint="只支持后端白名单内的本空间链接">
          <ElInput v-model={props.form.pageUrl} placeholder="https://…/pages/123456/Title" />
          {props.pageUrlHostWarning ? (
            <span class="text-[12px] leading-[18px] text-danger">{props.pageUrlHostWarning}</span>
          ) : null}
        </Field>
        <DocumentMetaFields
          form={props.form}
          modules={props.modules}
          tagOptions={props.tagOptions}
          moduleHint="写入本次导入的文档"
          tagHint="选择或输入后回车创建"
        />
      </div>
    );
  },
});
