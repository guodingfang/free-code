import { defineComponent, KeepAlive } from 'vue';
import { RouterView } from 'vue-router';

export default defineComponent({
  setup() {
    return () => (
      <RouterView
        v-slots={{
          default: ({ Component }: { Component: any }) =>
            Component ? (
              <KeepAlive>
                <Component />
              </KeepAlive>
            ) : null,
        }}
      />
    );
  },
});
