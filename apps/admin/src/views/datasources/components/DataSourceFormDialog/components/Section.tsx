import { defineComponent } from 'vue';
import { sectionClass, sectionHeaderClass, sectionMetaClass, sectionSpacerClass, sectionTitleClass } from '../styles';

/** 分区壳：标题 + 可选说明 + 右侧操作（extra 插槽） */
export default defineComponent({
  name: 'DataSourceSection',
  props: {
    title: { type: String, required: true },
    meta: { type: String, default: undefined },
  },
  setup(props, { slots }) {
    return () => (
      <section class={sectionClass}>
        <div class={sectionHeaderClass}>
          <span class={sectionTitleClass}>{props.title}</span>
          {props.meta ? <span class={sectionMetaClass}>{props.meta}</span> : null}
          <span class={sectionSpacerClass} />
          {slots.extra?.()}
        </div>
        {slots.default?.()}
      </section>
    );
  },
});
