import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../realworld/**/*.stories.@(ts|tsx)'],
  addons: [import.meta.dirname + '/../addon/preset.ts'],
  framework: '@storybook/react-vite',
};

export default config;
