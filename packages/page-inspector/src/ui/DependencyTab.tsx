import { defineComponent, PropType } from 'vue';
import { Link2 } from '@free-code/icons';
import type { DependencyGroup, PageInspectorLocatePayload, PageReport, ReferenceRecord } from '../analyze/types';
import {
  depDescriptionClass,
  depHeadClass,
  depItemClass,
  depKeyClass,
  depListClass,
  depMetaClass,
  depNameClass,
  depSpacerClass,
  depTagClass,
  depTagDangerClass,
  depTagWarningClass,
  groupClass,
  groupCountClass,
  groupEmptyClass,
  groupHeaderClass,
  groupTitleClass,
  groupUnusedClass,
  refChipClass,
  refChipStaticClass,
  refCountClass,
  refListClass,
  refViaClass,
  sectionHintClass,
} from './styles';

const EMPTY_TEXT: Record<DependencyGroup['kind'], string> = {
  api: '页面还没有定义接口',
  variable: '页面还没有定义变量',
  dict: '页面还没有引用字典',
  styleSet: '页面没有显式使用样式集（默认跟随模块）',
};

/** 依赖与引用：按接口 / 变量 / 字典 / 样式集分组，列出引用方并支持定位 */
export default defineComponent({
  name: 'PageInspectorDependencies',
  props: {
    report: {
      type: Object as PropType<PageReport>,
      required: true,
    },
    onLocate: {
      type: Function as PropType<(payload: PageInspectorLocatePayload) => void>,
      default: undefined,
    },
  },
  setup(props) {
    const renderReference = (record: ReferenceRecord) => {
      const label = `${record.elementName} · ${record.vias.join(' / ')}`;
      if (record.elementId && props.onLocate) {
        return (
          <button
            key={`${record.kind}-${record.key}-${record.elementId}`}
            type="button"
            class={refChipClass}
            title={`定位到 ${label}`}
            onClick={() =>
              props.onLocate?.({
                elementId: record.elementId as string,
                elementType: record.elementType,
              })
            }
          >
            <span>{record.elementName}</span>
            <span class={refViaClass}>{record.vias.join(' / ')}</span>
          </button>
        );
      }
      return (
        <span key={`${record.kind}-${record.key}-page`} class={refChipStaticClass} title={label}>
          <span>{record.elementName}</span>
          <span class={refViaClass}>{record.vias.join(' / ')}</span>
        </span>
      );
    };

    return () => (
      <div>
        <p class={sectionHintClass}>页面里定义 / 引用的资产，以及它们被哪些组件使用。点击组件标签可以定位到画布。</p>
        {props.report.dependencies.map((group) => (
          <section key={group.kind} class={groupClass}>
            <div class={groupHeaderClass}>
              <span class={groupTitleClass}>{group.label}</span>
              <span class={groupCountClass}>{group.items.length}</span>
              {group.unusedCount ? <span class={groupUnusedClass}>{group.unusedCount} 项未使用</span> : null}
            </div>
            {group.items.length ? (
              <div class={depListClass}>
                {group.items.map((item) => (
                  <div key={item.key} class={depItemClass}>
                    <div class={depHeadClass}>
                      <span class={depNameClass}>{item.label}</span>
                      {item.label === item.key ? null : <code class={depKeyClass}>{item.key}</code>}
                      {item.meta ? <span class={depMetaClass}>{item.meta}</span> : null}
                      <span class={depSpacerClass} />
                      {item.defined ? null : <span class={[depTagClass, depTagDangerClass].join(' ')}>未定义</span>}
                      {item.unused ? <span class={[depTagClass, depTagWarningClass].join(' ')}>未使用</span> : null}
                      <span class={refCountClass}>{item.references.length} 处引用</span>
                    </div>
                    {item.description ? <div class={depDescriptionClass}>{item.description}</div> : null}
                    {item.references.length ? (
                      <div class={refListClass}>{item.references.map(renderReference)}</div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div class={groupEmptyClass}>
                <Link2 size={13} style={{ marginRight: '4px', verticalAlign: '-2px' }} />
                {EMPTY_TEXT[group.kind]}
              </div>
            )}
          </section>
        ))}
      </div>
    );
  },
});
