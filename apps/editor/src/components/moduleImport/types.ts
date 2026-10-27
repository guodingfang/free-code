export interface ModuleImportRow {
  /** 资源唯一键（勾选态与「是否已引用」都按它判断） */
  key: string;
  name: string;
  code: string;
  /** 行尾标签文案（字典条目数 / 变量类型 / 数据源类型） */
  tag: string;
}
