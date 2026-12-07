import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: [import.meta.dirname + '/../addon/preset.ts'],
  framework: '@storybook/react-vite',
};

export default config;
