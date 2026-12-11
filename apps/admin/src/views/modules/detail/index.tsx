import { computed, defineComponent, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ENV_KEYS, ENV_LABELS as ENV_LABEL, ENV_SHORT_LABELS as ENV_SHORT } from '@free-code/types';
import { Card, Page } from '@free-code/ui';
import DetailSectionNav from '@/components/DetailSectionNav';
import { cn } from '@/utils/cn';
import ModuleHeader from './components/ModuleHeader';
import SectionFooter from './components/SectionFooter';
import BasicPanel from './components/panels/BasicPanel';
import DataSourcesPanel from './components/panels/DataSourcesPanel';
import DictsPanel from './components/panels/DictsPanel';
import EnvPanel from './components/panels/EnvPanel';
import InterceptorsPanel from './components/panels/InterceptorsPanel';
import PagesPanel from './components/panels/PagesPanel';
import StyleSetsPanel from './components/panels/StyleSetsPanel';
import VariablesPanel from './components/panels/VariablesPanel';
import { useModuleDetail } from './composables/useModuleDetail';
import { useModuleSaves } from './composables/useModuleSaves';
import { SECTION_META } from './constants';
import {
  envSwitchClass,
  envSwitchItemActiveClass,
  envSwitchItemClass,
  envSwitchItemIdleClass,
  layoutClass,
  panelClass,
  sectionDescClass,
  sectionHeaderClass,
  sectionTitleClass,
  surfaceCardClass,
} from './styles';
import type { SectionDef, SectionKey } from './types';

/** 模块详情聚合页：模块信息头 + 左侧分区导航 + 右侧内容面板 */
export default defineComponent({
  name: 'ModuleDetail',
  setup() {
    const route = useRoute();
    const router = useRouter();
    const moduleId = String(route.params.id);

    const moduleDetail = useModuleDetail(moduleId);
    const moduleSaves = useModuleSaves({
      moduleId,
      detail: moduleDetail.detail,
      basicForm: moduleDetail.basicForm,
      envForm: moduleDetail.envForm,
      interceptorDraft: moduleDetail.interceptorDraft,
      styleSetIds: moduleDetail.styleSetIds,
    });

    const sections = computed<SectionDef[]>(() => {
      const counts: Partial<Record<SectionKey, number>> = {
        pages: moduleDetail.pages.value.length,
        dicts: moduleDetail.dictList.value.length,
        stylesets: moduleDetail.styleSetIds.value.length,
        datasources: moduleDetail.dataSources.value.length,
        variables: moduleDetail.variables.value.length,
      };
      return SECTION_META.map((section) => ({ ...section, count: counts[section.key] }));
    });

    const renderBody = () => {
      switch (moduleDetail.activeTab.value) {
        case 'basic':
          return <BasicPanel detail={moduleDetail.detail.value} form={moduleDetail.basicForm} />;
        case 'pages':
          return (
            <PagesPanel
              list={moduleDetail.pages.value}
              loading={moduleDetail.pageLoading.value}
              onRefresh={() => void moduleDetail.loadPages()}
            />
          );
        case 'env':
          return <EnvPanel envForm={moduleDetail.envForm} activeEnv={moduleDetail.activeEnv.value} />;
        case 'interceptors':
          return (
            <InterceptorsPanel
              draft={moduleDetail.interceptorDraft.value}
              onUpdateDraft={(value) => {
                moduleDetail.interceptorDraft.value = value;
              }}
            />
          );
        case 'dicts':
          return <DictsPanel list={moduleDetail.dictList.value} loading={moduleDetail.dictLoading.value} />;
        case 'stylesets':
          return (
            <StyleSetsPanel
              styleSets={moduleDetail.styleSets.value}
              styleSetLoading={moduleDetail.styleSetLoading.value}
              linkedStyleSets={moduleDetail.linkedStyleSets.value}
              availableStyleSets={moduleDetail.availableStyleSets.value}
              pendingStyleSetId={moduleDetail.pendingStyleSetId.value}
              onUpdatePendingStyleSetId={(value) => {
                moduleDetail.pendingStyleSetId.value = value;
              }}
              onAdd={moduleDetail.addStyleSet}
              onRemove={moduleDetail.removeStyleSet}
              onMove={moduleDetail.moveStyleSet}
            />
          );
        case 'datasources':
          return (
            <DataSourcesPanel list={moduleDetail.dataSources.value} loading={moduleDetail.dataSourceLoading.value} />
          );
        case 'variables':
          return <VariablesPanel list={moduleDetail.variables.value} loading={moduleDetail.variableLoading.value} />;
        default:
          return null;
      }
    };

    onMounted(() => {
      moduleDetail.load();
      moduleDetail.loadDicts();
      moduleDetail.loadPages();
      moduleDetail.loadStyleSets();
      moduleDetail.loadDataSources();
      moduleDetail.loadVariables();
    });

    return () => {
      const activeSection =
        sections.value.find((section) => section.key === moduleDetail.activeTab.value) || sections.value[0];
      return (
        <Page
          v-slots={{
            header: () => (
              <ModuleHeader
                detail={moduleDetail.detail.value}
                icon={moduleDetail.basicForm.icon}
                onBack={() => router.push('/admin/modules')}
              />
            ),
            default: () => (
              <div class={layoutClass}>
                <DetailSectionNav
                  sections={sections.value}
                  activeTab={moduleDetail.activeTab.value}
                  onSelect={(key) => {
                    moduleDetail.activeTab.value = key as SectionKey;
                  }}
                />

                <Card padding="0" class={cn(surfaceCardClass, 'flex-1 min-w-0')}>
                  <div class={panelClass}>
                    <div class={sectionHeaderClass}>
                      <div>
                        <div class={sectionTitleClass}>{activeSection.label}</div>
                        <div class={sectionDescClass}>
                          {moduleDetail.activeTab.value === 'env'
                            ? `按环境配置接口前缀、请求头与拦截器；当前编辑「${ENV_LABEL[moduleDetail.activeEnv.value]}」。`
                            : activeSection.description}
                        </div>
                      </div>
                      {moduleDetail.activeTab.value === 'env' && (
                        <div class={envSwitchClass}>
                          {ENV_KEYS.map((envKey) => (
                            <button
                              type="button"
                              key={envKey}
                              class={cn(
                                envSwitchItemClass,
                                moduleDetail.activeEnv.value === envKey
                                  ? envSwitchItemActiveClass
                                  : envSwitchItemIdleClass,
                              )}
                              onClick={() => {
                                moduleDetail.activeEnv.value = envKey;
                              }}
                            >
                              {ENV_SHORT[envKey]}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    {renderBody()}
                    <SectionFooter
                      activeTab={moduleDetail.activeTab.value}
                      basicSaving={moduleSaves.basicSaving.value}
                      envSaving={moduleSaves.envSaving.value}
                      interceptorSaving={moduleSaves.interceptorSaving.value}
                      styleSetSaving={moduleSaves.styleSetSaving.value}
                      onSaveBasic={moduleSaves.saveBasic}
                      onSaveEnv={moduleSaves.saveEnv}
                      onSaveInterceptors={moduleSaves.saveInterceptors}
                      onSaveStyleSets={moduleSaves.saveStyleSets}
                    />
                  </div>
                </Card>
              </div>
            ),
          }}
        />
      );
    };
  },
});
