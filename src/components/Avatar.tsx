import './acme.css';

export interface AvatarProps {
  /** Full name of the person. The initials are shown when there is no image. */
  name: string;
  /** URL of the profile image. */
  src?: string;
  /** Avatar size. */
  size?: 'sm' | 'md';
}

/** A round picture or initials that represent a person. */
export const Avatar = ({ name, src, size = 'md' }: AvatarProps) => {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  return (
    <span className={`acme-avatar acme-avatar--${size}`} role="img" aria-label={name}>
      {src ? <img src={src} alt="" /> : initials}
    </span>
  );
};
