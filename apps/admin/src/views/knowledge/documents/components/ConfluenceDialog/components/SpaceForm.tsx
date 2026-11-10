import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElInputNumber, ElSwitch } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import Field from '../../../../components/Field';
import { formGridClass, mutedClass } from '../../../../styles';
import type { ConfluenceFormState } from '../constants';
import DocumentMetaFields from '../../DocumentMetaFields';

export default defineComponent({
  name: 'ConfluenceSpaceForm',
  props: {
    form: { type: Object as PropType<ConfluenceFormState>, required: true },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
  },
  setup(props) {
    return () => (
      <div class={formGridClass}>
        <Field label="空间 Key" required hint="只能包含字母、数字和 _ ~ . -">
          <ElInput v-model={props.form.spaceKey} maxlength={64} placeholder="如 ENG" />
        </Field>
        <Field label="页面标签" hint="只同步带该 label 的页面；留空同步整个空间">
          <ElInput v-model={props.form.label} maxlength={255} placeholder="可选" />
        </Field>
        <Field label="本次上限" hint="从游标位置起最多扫描的页数（1–200）；超限后端直接报错，不会静默截断">
          <ElInputNumber v-model={props.form.limit} min={1} max={200} step={10} style={{ width: '100%' }} />
        </Field>
        <Field label="失败即中断" hint="开启后遇到单页失败立即停止；中断前已处理页面已落库">
          <ElSwitch v-model={props.form.failFast} />
        </Field>
        <Field label="归档缺失页面" hint="仅完整同步（无标签、未截断、无失败）时才归档本次未出现的页面">
          <ElSwitch v-model={props.form.archiveMissing} />
        </Field>
        <DocumentMetaFields
          form={props.form}
          modules={props.modules}
          tagOptions={props.tagOptions}
          moduleHint="写入本次导入的文档"
          tagHint="选择或输入后回车创建"
        />
        <div class={['col-span-full', mutedClass]}>
          同步是同步接口，单次从游标位置最多扫描 {props.form.limit} 页、每页独立拉取，可能需要几分钟；
          空间较大时按结果里的游标继续同步，直到不再截断。
        </div>
      </div>
    );
  },
});
