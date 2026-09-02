import { defineComponent, ref, watch } from 'vue';
import { ElButton, ElDialog, ElOption, ElSelect, ElTable, ElTableColumn } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore, useDictStore } from '@free-code/store';

const btnRow = css({ display: 'flex', gap: '4px', marginTop: '4px' });
const hint = css({ fontSize: '12px', color: '#c0c4cc', marginTop: '2px' });

/**
 * Select 选项编辑器：TextArea 手动输入 + 从页面字典填充
 */
export default defineComponent({
  name: 'SelectOptionsEditor',
  props: {
    formData: { type: Object, required: true },
  },
  setup(props) {
    const pageStore = usePageStore();
    const dictStore = useDictStore();
    const showDialog = ref(false);
    const selectedDictType = ref('');

    // 当前 options JSON 文本
    const text = ref('');
    const syncFromData = () => {
      const opts = props.formData?.formWrap?.options;
      if (Array.isArray(opts)) {
        text.value = JSON.stringify(opts, null, 2);
      } else {
        text.value = '';
      }
    };
    watch(() => props.formData?.formWrap?.options, syncFromData, { immediate: true });

    const onTextChange = (val: string) => {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) {
          props.formData.formWrap.options = parsed;
        }
      } catch {
        // 非法 JSON，不更新
      }
    };

    const openDictPicker = () => {
      selectedDictType.value = '';
      showDialog.value = true;
    };

    const confirmFill = async () => {
      if (!selectedDictType.value) return;
      await dictStore.ensureLoaded(selectedDictType.value);
      const items = dictStore.dicts[selectedDictType.value]?.items || [];
      const options = items.map((it: any) => ({ label: it.label, value: it.code }));
      props.formData.formWrap.options = options;
      text.value = JSON.stringify(options, null, 2);
      showDialog.value = false;
    };

    return () => {
      const pageDicts = pageStore.dicts || [];

      return (
        <>
          <div class={css(cs.pl_x4, cs.pr_x4, cs.mb_x2)}>
            <textarea
              value={text.value}
              onInput={(e: any) => { text.value = e.target.value; onTextChange(e.target.value); }}
              rows={3}
              placeholder={'[{"label":"风电","value":"wind"}]'}
              class={css({
                width: '100%',
                padding: '5px 11px',
                fontSize: '13px',
                fontFamily: 'inherit',
                border: '1px solid var(--el-border-color)',
                borderRadius: '4px',
                resize: 'vertical',
                outline: 'none',
                '&:focus': { borderColor: 'var(--el-color-primary)' },
              })}
            />
            {pageDicts.length > 0 ? (
              <div class={btnRow}>
                <ElButton size="small" type="primary" plain onClick={openDictPicker}>
                  从字典填充
                </ElButton>
              </div>
            ) : null}
            <div class={hint}>
              {pageDicts.length > 0
                ? '手动输入 JSON，或从页面字典填充'
                : '手动输入 JSON 数组。可在左侧面板「页面字典」中添加字典。'}
            </div>
          </div>

          <ElDialog title="从字典填充" modelValue={showDialog.value} onUpdate:modelValue={(v: boolean) => (showDialog.value = v)} width="480px" append-to-body>
            <ElSelect
              modelValue={selectedDictType.value}
              onUpdate:modelValue={(v: string) => (selectedDictType.value = v)}
              placeholder="选择页面字典"
              filterable
              style={{ width: '100%' }}
            >
              {pageDicts.map((d) => (
                <ElOption key={d.dictType} value={d.dictType} label={`${d.dictTypeName}（${d.dictType}）`} />
              ))}
            </ElSelect>
            {selectedDictType.value && (() => {
              const dict = pageDicts.find((d) => d.dictType === selectedDictType.value);
              const allDict = dictStore.dicts[selectedDictType.value];
              // 确保加载
              if (!allDict) dictStore.ensureLoaded(selectedDictType.value);
              const items = allDict?.items || [];
              return items.length ? (
                <ElTable data={items} size="small" style={{ marginTop: '12px' }} max-height={240}>
                  <ElTableColumn prop="label" label="标签" />
                  <ElTableColumn prop="code" label="值" />
                </ElTable>
              ) : (
                <div style={{ marginTop: '12px', color: '#909399', fontSize: '13px' }}>
                  {allDict?.loading ? '加载中...' : '暂无数据'}
                </div>
              );
            })()}
            {{
              footer: () => (
                <ElButton type="primary" disabled={!selectedDictType.value} onClick={confirmFill}>
                  填充选项
                </ElButton>
              ),
            }}
          </ElDialog>
        </>
      );
    };
  },
});
