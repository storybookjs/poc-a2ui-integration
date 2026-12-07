import { styled } from 'storybook/theming/emotion';

export const Panel = styled.div(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  minHeight: 0,
  color: theme.color.defaultText,
  fontSize: theme.typography.size.s2,
}));

export const Section = styled.section(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  padding: 16,
  borderBottom: `1px solid ${theme.appBorderColor}`,
}));

export const SectionTitle = styled.h3(({ theme }) => ({
  margin: 0,
  fontSize: theme.typography.size.s1,
  lineHeight: '16px',
  fontWeight: theme.typography.weight.bold,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: theme.textMutedColor,
}));

export const Row = styled.div({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
});

export const Spacer = styled.div({ flex: 1 });

export const Muted = styled.span(({ theme }) => ({
  color: theme.textMutedColor,
  fontSize: theme.typography.size.s1,
  lineHeight: '18px',
}));

export const Problem = styled.div(({ theme }) => ({
  padding: '8px 10px',
  borderRadius: theme.appBorderRadius,
  background: theme.background.negative,
  color: theme.color.negativeText,
  fontSize: theme.typography.size.s1,
  lineHeight: '18px',
  overflowWrap: 'anywhere',
}));

export const Success = styled.div(({ theme }) => ({
  padding: '8px 10px',
  borderRadius: theme.appBorderRadius,
  background: theme.background.positive,
  color: theme.color.positiveText,
  fontSize: theme.typography.size.s1,
  lineHeight: '18px',
}));

export const Mono = styled.code(({ theme }) => ({
  margin: 0,
  padding: 0,
  border: 0,
  background: 'none',
  fontFamily: theme.typography.fonts.mono,
  fontSize: theme.typography.size.s1,
}));

export const Key = styled.kbd(({ theme }) => ({
  padding: '1px 5px',
  border: `1px solid ${theme.appBorderColor}`,
  borderRadius: 4,
  background: theme.background.app,
  color: theme.color.defaultText,
  fontFamily: 'inherit',
  fontSize: theme.typography.size.s1 - 1,
  fontWeight: theme.typography.weight.bold,
}));

export const Chips = styled.div({
  display: 'flex',
  flexWrap: 'wrap',
  gap: 6,
});

export const Tag = styled.span<{ tone?: 'neutral' | 'positive' | 'warning' | 'negative' }>(
  ({ theme, tone = 'neutral' }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    height: 20,
    padding: '0 6px',
    borderRadius: 4,
    fontSize: 11,
    lineHeight: '16px',
    fontWeight: theme.typography.weight.bold,
    whiteSpace: 'nowrap',
    ...(tone === 'neutral' && { background: theme.background.hoverable, color: theme.color.secondary }),
    ...(tone === 'positive' && { background: theme.background.positive, color: theme.color.positiveText }),
    ...(tone === 'warning' && { background: theme.background.warning, color: theme.color.warningText }),
    ...(tone === 'negative' && { background: theme.background.negative, color: theme.color.negativeText }),
  })
);
