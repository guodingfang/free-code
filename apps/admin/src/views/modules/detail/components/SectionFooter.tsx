import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElButton } from 'element-plus';
import type { SectionKey } from '../types';
import { footerClass } from '../styles';

/** 各分区的保存页脚：只有可编辑分区显示对应按钮 */
export default defineComponent({
  name: 'ModuleSectionFooter',
  props: {
    activeTab: { type: String as PropType<SectionKey>, required: true },
    basicSaving: { type: Boolean, default: false },
    envSaving: { type: Boolean, default: false },
    interceptorSaving: { type: Boolean, default: false },
    styleSetSaving: { type: Boolean, default: false },
    onSaveBasic: { type: Function as PropType<() => void>, required: true },
    onSaveEnv: { type: Function as PropType<() => void>, required: true },
    onSaveInterceptors: { type: Function as PropType<() => void>, required: true },
    onSaveStyleSets: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    const renderFooter = () => {
      if (props.activeTab === 'basic') {
        return (
          <div class={footerClass}>
            <ElButton type="primary" loading={props.basicSaving} onClick={props.onSaveBasic}>
              保存基本信息
            </ElButton>
          </div>
        );
      }
      if (props.activeTab === 'env') {
        return (
          <div class={footerClass}>
            <ElButton type="primary" loading={props.envSaving} onClick={props.onSaveEnv}>
              保存环境配置
            </ElButton>
          </div>
        );
      }
      if (props.activeTab === 'interceptors') {
        return (
          <div class={footerClass}>
            <ElButton type="primary" loading={props.interceptorSaving} onClick={props.onSaveInterceptors}>
              保存请求拦截器
            </ElButton>
          </div>
        );
      }
      if (props.activeTab === 'stylesets') {
        return (
          <div class={footerClass}>
            <ElButton type="primary" loading={props.styleSetSaving} onClick={props.onSaveStyleSets}>
              保存关联样式
            </ElButton>
          </div>
        );
      }
      return null;
    };

    return () => renderFooter();
  },
});
