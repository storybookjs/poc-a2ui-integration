import { ComposerSurface } from './ComposerSurface.tsx';
import { type Runtime, loadRuntime } from './runtime.tsx';

export default {
  title: 'A2UI/Composer',
  parameters: {
    layout: 'fullscreen',
    a2ui: { composer: true },
    controls: { disable: true },
    actions: { disable: true },
    interactions: { disable: true },
  },
};

export const Surface = {
  loaders: [async () => ({ runtime: await loadRuntime() })],
  render: (_args: unknown, { loaded }: { loaded: { runtime: Runtime } }) => (
    <ComposerSurface runtime={loaded.runtime} />
  ),
};
