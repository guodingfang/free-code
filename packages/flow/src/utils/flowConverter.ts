import type { EventType, Action } from '@free-code/types';
import type { FlowNode, FlowEdge } from '../types';

let _idCounter = 0;
const genId = (prefix: string) => `${prefix}_${++_idCounter}`;

/** EventType → flow nodes/edges (事件动作链) */
export function eventToFlow(event: EventType): { nodes: FlowNode[]; edges: FlowEdge[] } {
  _idCounter = 0;
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const GAP_X = 220;
  const START_X = 50;
  const Y = 100;

  const triggerId = genId('trigger');
  nodes.push({
    id: triggerId,
    type: 'triggerNode',
    position: { x: START_X, y: Y },
    data: {
      label: event.eventName,
      nodeType: 'trigger',
      icon: '⚡',
      config: { nickName: event.nickName, eventName: event.eventName },
    },
  });

  let prevId = triggerId;

  event.actions.forEach((action: Action, i: number) => {
    const actionId = genId('action');
    const label = action.params?.title || action.params?.content || action.params?.apiId || `动作 ${i + 1}`;
    nodes.push({
      id: actionId,
      type: 'actionNode',
      position: { x: START_X + GAP_X * (i + 1), y: Y },
      data: {
        label,
        nodeType: 'action',
        actionType: action.type,
        icon: getActionIcon(action.type),
        config: { ...action },
      },
    });

    edges.push({
      id: `e-${prevId}-${actionId}`,
      source: prevId,
      target: actionId,
      type: 'default',
    });

    prevId = actionId;
  });

  return { nodes, edges };
}

/** flow nodes/edges → EventType (反向转换) */
export function flowToEvent(nodes: FlowNode[], edges: FlowEdge[], originalEvent: EventType): EventType {
  const trigger = nodes.find((n) => n.data?.nodeType === 'trigger');
  if (!trigger) return originalEvent;

  const actions: Action[] = [];
  let currentId = trigger.id;

  while (true) {
    const outEdge = edges.find((e) => e.source === currentId);
    if (!outEdge) break;
    const nextNode = nodes.find((n) => n.id === outEdge.target);
    if (!nextNode || nextNode.data?.nodeType !== 'action') break;
    if (nextNode.data?.config) {
      actions.push({ type: nextNode.data.config.type, params: nextNode.data.config.params } as Action);
    }
    currentId = nextNode.id;
  }

  return {
    ...originalEvent,
    nickName: trigger.data?.config?.nickName || originalEvent.nickName,
    actions,
  };
}

function getActionIcon(type: string): string {
  const map: Record<string, string> = {
    callApi: '📡',
    refresh: '🔄',
    message: '💬',
    navigate: '🔀',
    copy: '📋',
    custom: '⚙️',
  };
  return map[type] || '⚙️';
}
