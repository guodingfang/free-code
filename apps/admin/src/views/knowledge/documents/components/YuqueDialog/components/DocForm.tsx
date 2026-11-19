import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import Field from '../../../../components/Field';
import { formGridClass, fullRowClass, fieldHintClass } from '../../../../styles';
import type { YuqueFormState } from '../constants';
import DocumentMetaFields from '../../DocumentMetaFields';

export default defineComponent({
  name: 'YuqueDocForm',
  props: {
    form: { type: Object as PropType<YuqueFormState>, required: true },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
    hostWarning: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <div class={formGridClass}>
        <Field
          label="语雀文档链接"
          full
          hint="直接粘贴浏览器地址，如 https://xxx.yuque.com/group/book/slug；允许跨库，不用和当前同步库一致"
        >
          <ElInput v-model={props.form.docUrl} placeholder="https://…/group/book/slug" clearable />
          {props.hostWarning ? <span class="text-[12px] leading-[18px] text-danger">{props.hostWarning}</span> : null}
        </Field>
        <Field label="或文档 slug / ID" full hint="链接优先；纯数字按 docId，其余按 slug，用服务端配置的知识库">
          <ElInput v-model={props.form.docKey} placeholder="如 gc9umih69mwpdraz 或 285106597" clearable />
        </Field>
        <div class={['col-span-full', fieldHintClass]}>
          重复导入同一篇语雀文档不会新增文档：按 docId 定位后内容未变则返回「已保留版本」，内容更新则追加版本。 数据表 /
          电子表格 / 白板类文档无法导出 Markdown，会直接报错而不是静默入库。
        </div>
        <DocumentMetaFields
          form={props.form}
          modules={props.modules}
          tagOptions={props.tagOptions}
          moduleHint="写入本次导入的文档"
          tagHint="不选时后端按目录自动打标签"
        />
      </div>
    );
  },
});
