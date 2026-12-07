import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { Button } from './Button.tsx';

const meta = {
  title: 'Acme/Button',
  component: Button,
  args: { onClick: fn() },
} satisfies Meta<typeof Button>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = { args: { variant: 'primary', children: 'Create report' } };
export const Secondary: Story = { args: { children: 'Export CSV' } };
export const Ghost: Story = { args: { variant: 'ghost', size: 'sm', children: 'View all' } };
