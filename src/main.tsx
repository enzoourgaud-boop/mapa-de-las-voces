import { render } from 'preact';
import '@fontsource/sancreek/400.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/opendyslexic/400.css';
import '@fontsource/opendyslexic/700.css';
import './styles/main.css';
import './styles/boards.css';
import './styles/a11y.css';
import './styles/mundo.css';
import { App } from './ui/App';

render(<App />, document.getElementById('root')!);
