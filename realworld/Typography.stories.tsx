import type { Meta, StoryObj } from '@storybook/react-vite';
import Typography from '@mui/material/Typography';

const meta = { title: 'MUI/Typography', component: Typography } satisfies Meta<typeof Typography>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { variant: 'h4', children: 'Sales overview' } };
