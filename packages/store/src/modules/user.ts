import { defineStore } from 'pinia';

export const useUserStore = defineStore('user', {
  state: () => {
    return {
      name: 'John Doe',
    };
  },
  actions: {
    setName(name: string) {
      this.name = name;
    },
  },
});
