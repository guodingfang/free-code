import { ElButton, ElFormItem, ElInput } from 'element-plus';
import { defineComponent } from 'vue';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { createId } from '@free-code/utils';
import { useEditorStore } from '@free-code/store';
import { TabConfig } from '@free-code/components';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

export default defineComponent({
  props: {
    formData: {
      type: Object,
      default: () => {},
    },
  },
  setup(props) {
    const editorStore = useEditorStore();

    const handleCreate = (index: number) => {
      const id = createId('Tab');

      const { config, events, methods = [] }: any = TabConfig || {};

      editorStore.editElementProps({
        ...props.formData,
        items: [
          ...props.formData.items,
          {
            id,
            name: `active${index + 1}`,
            label: `Tab${index + 1}`,
          },
        ],
      });

      editorStore.addChildElements({
        type: 'Tab',
        name: '子标签',
        parentId: editorStore.selectedElement!.id,
        id,
        config: {
          ...config,
          props: {
            ...config.props,
            name: `active${index + 1}`,
            label: `Tab${index + 1}`,
          },
        },
        events,
        methods,
        api: {},
        elements: [],
      });
    };
    return () => {
      console.log('props.formData=>', props.formData);
      return (
        <div class={css(cs.flex, cs.fd_c)}>
          {props.formData?.items?.map((item: any) => (
            <ElFormItem class={FormItemStyle} label="页签">
              <ElInput
                v-model={item.label}
                onInput={(val) => {
                  console.log('🚀 ~ val:', val);
                  editorStore.editElementInfo({
                    id: item.id,
                    key: 'label',
                    value: val,
                  });
                }}
              />
            </ElFormItem>
          ))}

          <ElFormItem class={FormItemStyle}>
            <ElButton
              class={css(cs.wid_100)}
              type="primary"
              plain
              onClick={() => handleCreate(props.formData?.items?.length)}
            >
              添加
            </ElButton>
          </ElFormItem>
        </div>
      );
    };
  },
});
