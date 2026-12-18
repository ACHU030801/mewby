import { api } from '../lib/api';
import { useStore } from '../store';
import { languageName, provideDictation } from './dictation';

/** Dictation in the binder: recordings go to the notes server, which runs Whisper on this machine. */
export function provideBinderDictation() {
  const toast = useStore.getState().toast;
  return provideDictation({
    check: async () => {
      const status = await api.speech();
      return status.ready ? null : (status.reason ?? 'Dictation isn’t available.');
    },
    transcribe: api.transcribe,
    draft: api.transcribeDraft,
    micBlocked: 'The microphone is blocked for this page. Allow it from the icon at the right of the address bar, then try again.',
    report: (outcome) => {
      if (outcome.kind === 'error') return toast({ message: outcome.message, tone: 'error' });
      if (outcome.kind === 'empty') return toast({ message: 'Didn’t catch any speech. Try again a little closer to the microphone.' });
      // Plain English needs no note; anything translated says what it was heard as.
      const { language } = outcome.transcript;
      const name = language && language !== 'en' ? languageName(language) : null;
      if (name) toast({ message: `Heard ${name}, written in English.` });
    },
  });
}
