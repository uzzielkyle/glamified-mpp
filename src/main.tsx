import { render } from 'solid-js/web';
// Fonts are bundled (Latin subset only) so the app looks right offline.
import '@fontsource/playfair-display/latin-500.css';
import '@fontsource/playfair-display/latin-700.css';
import '@fontsource/playfair-display/latin-500-italic.css';
import '@fontsource/playfair-display/latin-700-italic.css';
import './fonts.css';
import './styles.css';
import '~/lib/install';
import App from './App';

render(() => <App />, document.getElementById('root')!);
