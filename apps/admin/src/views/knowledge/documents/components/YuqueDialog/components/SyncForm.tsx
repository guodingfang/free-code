import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInputNumber, ElSwitch } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import Field from '../../../../components/Field';
import { formGridClass, fullRowClass, mutedClass } from '../../../../styles';
import { YUQUE_SYNC_MAX_LIMIT, type YuqueFormState } from '../constants';
import DocumentMetaFields from '../../DocumentMetaFields';

export default defineComponent({
  name: 'YuqueSyncForm',
  props: {
    form: { type: Object as PropType<YuqueFormState>, required: true },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
    namespace: { type: String, default: '' },
    tocRootUuid: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <div class={formGridClass}>
        <Field label="同步范围" hint="按服务端配置的知识库与目录子树限定的范围；换范围需要改服务端配置">
          <div class="flex h-8 items-center text-[13px] text-foreground">
            {props.namespace || '服务端配置的知识库'}
            {props.tocRootUuid ? <span class={['ml-1.5', mutedClass]}>· 子树 {props.tocRootUuid}</span> : null}
          </div>
        </Field>
        <Field
          label="每批上限"
          hint={`每批最多处理 ${YUQUE_SYNC_MAX_LIMIT} 篇；超上限后端直接报错，不会静默截断。未跑完会自动续扫`}
        >
          <ElInputNumber
            v-model={props.form.limit}
            min={1}
            max={YUQUE_SYNC_MAX_LIMIT}
            step={10}
            style={{ width: '100%' }}
          />
        </Field>
        <Field label="失败即中断" hint="开启后遇到单篇失败立即停止；中断前已处理的文档已落库">
          <ElSwitch v-model={props.form.failFast} />
        </Field>
        <DocumentMetaFields
          form={props.form}
          modules={props.modules}
          tagOptions={props.tagOptions}
          moduleHint="写入本次同步到的所有文档"
          tagHint="不选时后端按目录自动打标签"
        />
        <div class={[fullRowClass, mutedClass]}>
          同步一次点到底：未跑完会用服务端游标自动续扫，直到整棵子树处理完。实测 200 篇/批约 3 分钟，
          整库几百篇需要几分钟；中途关闭页面不会中断服务端执行，但本页收不到剩余结果。
        </div>
      </div>
    );
  },
});
