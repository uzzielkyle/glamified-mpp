import { render } from 'solid-js/web';
// Fonts are bundled so the app looks right offline (see fonts.css).
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import './fonts.css';
import './styles.css';
import '~/lib/install';
import App from './App';

render(() => <App />, document.getElementById('root')!);
