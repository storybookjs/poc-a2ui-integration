import type { Meta, StoryObj } from '@storybook/react-vite';
import LinearProgress from '@mui/material/LinearProgress';

const meta = { title: 'MUI/LinearProgress', component: LinearProgress } satisfies Meta<typeof LinearProgress>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { variant: 'determinate', value: 72 } };
