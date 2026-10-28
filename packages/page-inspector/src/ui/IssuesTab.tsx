import { defineComponent, PropType } from 'vue';
import type { PageInspectorLocatePayload, PageReport } from '../analyze/types';
import IssueList from './IssueList';

/** 静态检查结果页签：问题列表本体与运行时自检共用 `IssueList` */
export default defineComponent({
  name: 'PageInspectorIssues',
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
    return () => (
      <IssueList
        issues={props.report.issues}
        onLocate={props.onLocate}
        hint="错误会直接影响渲染或请求；警告通常意味着配置没接完；提示是需要留意的结构 / 命名问题。"
        emptyTitle="未发现问题"
        emptyDescription="组件结构、数据引用与配置检查均已通过。"
      />
    );
  },
});
