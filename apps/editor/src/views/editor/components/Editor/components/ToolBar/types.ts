export interface HistoryItem {
  label: string;
  active: boolean; // 当前所在位置
  future: boolean; // 是否在 future（重做）栈中
}
