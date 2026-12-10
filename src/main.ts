import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { installAudioUnlock } from './lib/feedback/audio';
import { installHapticsUnlock } from './lib/feedback/haptics';
import { loadFeedbackPrefs } from './lib/state/feedback.svelte';

const target = document.getElementById('app');
if (!target) {
  throw new Error('App root element #app was not found.');
}

const app = mount(App, { target });

// Feedback priming is gesture-driven and non-blocking: the shell renders first,
// then the AudioContext is created on the first tap and preferences hydrate.
installAudioUnlock();
installHapticsUnlock();
void loadFeedbackPrefs();

export default app;
