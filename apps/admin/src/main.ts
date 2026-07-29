import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App';
import router from './router';
import 'normalize.css';
import '@free-code/ui/src/styles/index.scss';

const app = createApp(App);
app.use(createPinia()).use(router);
app.mount('#app');
