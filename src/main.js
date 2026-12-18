import { createApp } from 'vue'
import { GlycerineViewerPlugin } from 'glycerine-viewer'
import 'primevue/resources/primevue.min.css'
import 'primevue/resources/themes/lara-light-blue/theme.css'
import 'glycerine-viewer/style.css'
import App from './App.vue'
import './styles.css'

createApp(App).use(GlycerineViewerPlugin).mount('#app')
