import type { Meta, StoryObj } from '@storybook/react-vite';

import { Alert } from './Alert.tsx';

const meta = { title: 'Acme/Alert', component: Alert } satisfies Meta<typeof Alert>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Info: Story = {
  args: { title: 'Export is running', children: 'We will email you when the file is ready.' },
};
export const Danger: Story = {
  args: { tone: 'danger', title: 'Payment failed', children: 'Update the card on file to keep the plan active.' },
};
