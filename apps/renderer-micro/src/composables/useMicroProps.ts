import { inject, type InjectionKey } from 'vue';
import type { MicroProps } from '@/types';

export const MicroPropsKey: InjectionKey<MicroProps> = Symbol('micro-props');

export function useMicroProps(): MicroProps {
  return inject(MicroPropsKey, {});
}
