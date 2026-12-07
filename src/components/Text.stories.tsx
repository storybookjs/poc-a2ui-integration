import type { Meta, StoryObj } from '@storybook/react-vite';

import { Text } from './Text.tsx';

const meta = { title: 'Acme/Text', component: Text } satisfies Meta<typeof Text>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: 'Revenue grew for the third month in a row.' } };
export const Muted: Story = { args: { tone: 'muted', size: 'sm', children: 'Updated 4 minutes ago' } };
