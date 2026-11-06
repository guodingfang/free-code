interface StyleState {
  value: string;
  priority: string;
  applied: boolean;
}

interface HostStyleSnapshot {
  position: StyleState;
  isolation: StyleState;
}

interface HostLease {
  count: number;
  snapshot: HostStyleSnapshot;
}

/**
 * 宿主样式按引用计数租用：同一元素常同时挂多个效果（如流光 + 呼吸光晕），
 * 任何一个先销毁都不能把其余效果还需要的 position / isolation 还原掉。
 */
const leases = new WeakMap<HTMLElement, HostLease>();

export function acquireHostStyles(target: HTMLElement, options: { isolate?: boolean } = {}): void {
  const existing = leases.get(target);
  if (existing) {
    existing.count += 1;
    // 先挂上的效果可能没要求层叠上下文（水波纹只补定位），后挂的补上
    if (options.isolate && !existing.snapshot.isolation.applied && getComputedStyle(target).isolation !== 'isolate') {
      existing.snapshot.isolation = {
        value: target.style.getPropertyValue('isolation'),
        priority: target.style.getPropertyPriority('isolation'),
        applied: true,
      };
      target.style.setProperty('isolation', 'isolate');
    }
    return;
  }

  const computed = getComputedStyle(target);
  const snapshot: HostStyleSnapshot = {
    position: { value: '', priority: '', applied: false },
    isolation: { value: '', priority: '', applied: false },
  };
  if (computed.position === 'static') {
    snapshot.position = {
      value: target.style.getPropertyValue('position'),
      priority: target.style.getPropertyPriority('position'),
      applied: true,
    };
    target.style.setProperty('position', 'relative');
  }
  if (options.isolate && computed.isolation !== 'isolate') {
    snapshot.isolation = {
      value: target.style.getPropertyValue('isolation'),
      priority: target.style.getPropertyPriority('isolation'),
      applied: true,
    };
    target.style.setProperty('isolation', 'isolate');
  }
  leases.set(target, { count: 1, snapshot });
}

export function releaseHostStyles(target: HTMLElement): void {
  const lease = leases.get(target);
  if (!lease) return;
  lease.count -= 1;
  if (lease.count > 0) return;
  leases.delete(target);

  const { position, isolation } = lease.snapshot;
  if (position.applied) {
    if (position.value) target.style.setProperty('position', position.value, position.priority);
    else target.style.removeProperty('position');
  }
  if (isolation.applied) {
    if (isolation.value) target.style.setProperty('isolation', isolation.value, isolation.priority);
    else target.style.removeProperty('isolation');
  }
}

/** 效果层按 inset:0 铺满宿主，没有真实盒子的根（contents / inline）画不出层 */
export function isUnpositionableTarget(target: HTMLElement): boolean {
  const display = getComputedStyle(target).display;
  return display === 'contents' || display === 'inline';
}

export function createEffectLayer(className: string): HTMLSpanElement {
  const layer = document.createElement('span');
  layer.className = className;
  layer.setAttribute('aria-hidden', 'true');
  return layer;
}
