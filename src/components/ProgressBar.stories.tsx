import type { Meta, StoryObj } from '@storybook/react-vite';

import { ProgressBar } from './ProgressBar.tsx';

const meta = { title: 'Acme/ProgressBar', component: ProgressBar } satisfies Meta<typeof ProgressBar>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { label: 'Quarterly target', value: 72 } };
export const NearlyFull: Story = { args: { label: 'Storage used', value: 94, tone: 'danger' } };
