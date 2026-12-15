import React, { useState, useEffect } from 'react';

interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  className?: string;
  textClassName?: string;
}

function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  avatarUrl,
  className = 'w-8 h-8',
  textClassName = 'text-xs',
}) => {
  const dicebearUrl = `https://api.dicebear.com/11.x/glyphs/svg?seed=${encodeURIComponent(
    name || 'User'
  )}`;
  const effectiveSrc = avatarUrl || dicebearUrl;

  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [effectiveSrc]);

  if (!imgFailed) {
    return (
      <img
        src={effectiveSrc}
        alt={name}
        onError={() => setImgFailed(true)}
        className={`${className} rounded-full object-cover bg-[#eceae2]`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${className} rounded-full bg-[#10393b] text-white font-medium flex items-center justify-center select-none ${textClassName}`}
    >
      {getInitials(name)}
    </div>
  );
};
