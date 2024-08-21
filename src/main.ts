import { createApp } from 'vue';
import App from '@/App';
import router from '@/router';
import store from '@/store';
import 'normalize.css';
import '@/assets/styles/element/dark.scss';
const app = createApp(App);
app.use(router).use(store);

app.mount('#app');
