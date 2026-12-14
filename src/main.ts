import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { installAudioUnlock } from './lib/feedback/audio';
import { installHapticsUnlock } from './lib/feedback/haptics';
import { installDriveAutoSync, resumeDriveSync } from './lib/sync/drive';
import { loadDriveSyncSettings } from './lib/state/drive.svelte';
import { loadFeedbackPrefs } from './lib/state/feedback.svelte';
import { loadProfile } from './lib/state/profile.svelte';
import { loadPriorities } from './lib/state/priorities.svelte';
import { loadTheme } from './lib/state/theme.svelte';
import { loadNightReminder } from './lib/state/reminder.svelte';
import { loadVoicePrefs } from './lib/state/voice.svelte';

const target = document.getElementById('app');
if (!target) {
  throw new Error('App root element #app was not found.');
}

void loadTheme();
const app = mount(App, { target });

// Feedback priming is gesture-driven and non-blocking: the shell renders first,
// then the AudioContext is created on the first tap and preferences hydrate.
installAudioUnlock();
installHapticsUnlock();
void loadFeedbackPrefs();
void loadProfile();
void loadPriorities();
void loadDriveSyncSettings().then(() => resumeDriveSync());
void loadNightReminder();
void loadVoicePrefs();

// The Drive worker only listens for local writes and lifecycle events; it never
// blocks boot or a user action.
installDriveAutoSync();

export default app;
