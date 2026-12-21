import React, { useId } from 'react';

export type MascotMood = 'idle' | 'speaking' | 'listening' | 'win' | 'loss' | 'alert';

interface ArxMascotProps {
  mood: MascotMood;
  size?: 'hero' | 'compact';
  onClick?: () => void;
  title?: string;
}

/**
 * Brushed mint-platinum & obsidian ARX TOMAS AI Chronograph Character.
 * Features luminous mint visor eyes, animated speaking equalizer mouth,
 * orbital radar rings, TOMAS bezel engraving, and reactive mood accents.
 */
export const ArxMascot: React.FC<ArxMascotProps> = ({
  mood,
  size = 'hero',
  onClick,
  title = 'ARX TOMAS AI — tap to hear live signal',
}) => {
  const uid = useId().replace(/:/g, '');
  const isHero = size === 'hero';

  const accent =
    mood === 'listening'
      ? '#fb7185'
      : mood === 'win'
      ? '#6ee7b7'
      : mood === 'loss'
      ? '#f43f5e'
      : mood === 'alert'
      ? '#fbbf24'
      : '#34d399';

  const accentSoft =
    mood === 'listening'
      ? 'rgba(251,113,133,0.22)'
      : mood === 'win'
      ? 'rgba(110,231,183,0.28)'
      : mood === 'loss'
      ? 'rgba(244,63,94,0.22)'
      : mood === 'alert'
      ? 'rgba(251,191,36,0.20)'
      : 'rgba(52,211,153,0.22)';

  const bodyAnimClass =
    mood === 'speaking'
      ? 'anim-mascot-speak'
      : mood === 'listening'
      ? 'anim-mascot-listen'
      : 'anim-mascot-float';

  const content = (
    <svg
      viewBox="0 0 260 280"
      className={isHero ? 'h-48 w-44 sm:h-52 sm:w-48 select-none overflow-visible' : 'h-12 w-12 select-none'}
      role="img"
      aria-label="ARX TOMAS AI Chronograph Character"
    >
      <defs>
        {/* Brushed mint-platinum bezel */}
        <linearGradient id={`mintBezel-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d1fae5" />
          <stop offset="30%" stopColor="#6ee7b7" />
          <stop offset="68%" stopColor="#059669" />
          <stop offset="100%" stopColor="#a7f3d0" />
        </linearGradient>

        {/* Metallic obsidian-jade shell */}
        <radialGradient id={`jadeBody-${uid}`} cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#1b332b" />
          <stop offset="52%" stopColor="#0d1b17" />
          <stop offset="100%" stopColor="#050b09" />
        </radialGradient>

        {/* Visor inner glass */}
        <radialGradient id={`visorGlass-${uid}`} cx="50%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#122721" />
          <stop offset="65%" stopColor="#081310" />
          <stop offset="100%" stopColor="#040806" />
        </radialGradient>

        {/* Ambient backdrop aura */}
        <radialGradient id={`aura-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accentSoft} />
          <stop offset="70%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>

        {/* Soft visor specular sheen */}
        <linearGradient id={`sheen-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(209,250,229,0.22)" />
          <stop offset="100%" stopColor="rgba(209,250,229,0)" />
        </linearGradient>

        {/* Subtle eye glow */}
        <filter id={`eyeGlow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Ambient Aura & Precision Orbital Rings (hero only) */}
      {isHero && (
        <g>
          <circle cx="130" cy="130" r="118" fill={`url(#aura-${uid})`} />
          <circle
            cx="130"
            cy="130"
            r="108"
            fill="none"
            stroke={accent}
            strokeOpacity={mood === 'listening' || mood === 'speaking' ? '0.50' : '0.24'}
            strokeWidth="1.2"
            strokeDasharray="6 8"
            className="anim-orbit"
            style={{ transformOrigin: '130px 130px' }}
          />
          <circle
            cx="130"
            cy="130"
            r="96"
            fill="none"
            stroke="rgba(110,231,183,0.14)"
            strokeWidth="0.9"
            strokeDasharray="2 10"
            className="anim-orbit-rev"
            style={{ transformOrigin: '130px 130px' }}
          />
          {(mood === 'listening' || mood === 'speaking') && (
            <circle
              cx="130"
              cy="130"
              r="86"
              fill="none"
              stroke={accent}
              strokeWidth="2"
              className="anim-core-pulse"
              style={{ transformOrigin: '130px 130px' }}
            />
          )}
          <ellipse
            cx="130"
            cy="256"
            rx="56"
            ry="10"
            fill="rgba(2,8,6,0.72)"
            className="anim-mascot-shadow"
          />
        </g>
      )}

      {/* Animated Character Body */}
      <g className={isHero ? bodyAnimClass : ''}>
        {/* Crown stem / top antenna knob */}
        <rect x="116" y="24" width="28" height="12" rx="4" fill={`url(#mintBezel-${uid})`} />
        <rect x="122" y="16" width="16" height="10" rx="3" fill="#0d1b17" stroke={`url(#mintBezel-${uid})`} strokeWidth="1.8" />
        <circle cx="130" cy="14" r="4.5" fill={accent} filter={`url(#eyeGlow-${uid})`} />

        {/* Chronograph side pushers / audio ear pods */}
        <g>
          <rect x="28" y="102" width="16" height="44" rx="8" fill="#0f1f1a" stroke={`url(#mintBezel-${uid})`} strokeWidth="2.5" />
          <rect x="33" y="114" width="6" height="20" rx="3" fill={accent} opacity="0.9" />
          <rect x="216" y="102" width="16" height="44" rx="8" fill="#0f1f1a" stroke={`url(#mintBezel-${uid})`} strokeWidth="2.5" />
          <rect x="221" y="114" width="6" height="20" rx="3" fill={accent} opacity="0.9" />
        </g>

        {/* Sleek articulated robotic legs & boots (hero only) */}
        {isHero && (
          <g>
            <rect x="108" y="206" width="44" height="14" rx="6" fill="#0c1915" stroke={`url(#mintBezel-${uid})`} strokeWidth="1.8" />
            <circle cx="130" cy="213" r="3" fill={accent} />

            {/* Left leg & mint-trimmed boot */}
            <path d="M108 219 L104 238" stroke="#152b24" strokeWidth="10" strokeLinecap="round" />
            <path d="M84 244 C84 236 112 234 116 244 C117 248 112 251 98 251 C88 251 84 248 84 244 Z" fill="#0c1713" stroke={`url(#mintBezel-${uid})`} strokeWidth="2" />

            {/* Right leg & mint-trimmed boot */}
            <path d="M152 219 L156 238" stroke="#152b24" strokeWidth="10" strokeLinecap="round" />
            <path d="M144 244 C148 234 176 236 176 244 C176 248 172 251 162 251 C148 251 143 248 144 244 Z" fill="#0c1713" stroke={`url(#mintBezel-${uid})`} strokeWidth="2" />

            {/* Left articulated hand */}
            <g>
              <path d="M44 152 Q26 178 36 202" fill="none" stroke="#163028" strokeWidth="8" strokeLinecap="round" />
              <circle cx="38" cy="204" r="10.5" fill="#0c1713" stroke={`url(#mintBezel-${uid})`} strokeWidth="2" />
              <circle cx="38" cy="204" r="3.2" fill={accent} opacity="0.92" />
            </g>

            {/* Right articulated hand (greeting wave) */}
            <g>
              <path d="M216 148 Q236 168 228 194" fill="none" stroke="#163028" strokeWidth="8" strokeLinecap="round" />
              <circle cx="227" cy="196" r="10.5" fill="#0c1713" stroke={`url(#mintBezel-${uid})`} strokeWidth="2" />
              <circle cx="227" cy="196" r="3.2" fill={accent} opacity="0.92" />
            </g>
          </g>
        )}

        {/* Outer Brushed Mint-Platinum Chronograph Casing */}
        <circle cx="130" cy="126" r="88" fill={`url(#jadeBody-${uid})`} stroke={`url(#mintBezel-${uid})`} strokeWidth="6" />
        {/* Inner Precision Bezel Ring */}
        <circle cx="130" cy="126" r="78" fill={`url(#visorGlass-${uid})`} stroke="rgba(110,231,183,0.14)" strokeWidth="1.5" />

        {/* Subtle Top Glass Reflection */}
        <path
          d="M72 108 A62 56 0 0 1 188 108 A74 44 0 0 0 72 108 Z"
          fill={`url(#sheen-${uid})`}
          opacity="0.7"
        />

        {/* Chronograph Hour Ticks */}
        <g stroke={`url(#mintBezel-${uid})`} strokeWidth="3.2" strokeLinecap="round" opacity="0.88">
          <path d="M130 53 v9" />
          <path d="M130 190 v9" />
          <path d="M57 126 h9" />
          <path d="M194 126 h9" />
        </g>
        <g stroke="rgba(167,243,208,0.32)" strokeWidth="1.8" strokeLinecap="round">
          <path d="M81 77 l5 5" />
          <path d="M179 77 l-5 5" />
          <path d="M81 175 l5 -5" />
          <path d="M179 175 l-5 -5" />
        </g>

        {/* Expressive Luminous Eyes */}
        {mood === 'win' ? (
          <g filter={`url(#eyeGlow-${uid})`}>
            <path d="M86 122 Q100 104 114 122" fill="none" stroke={accent} strokeWidth="6" strokeLinecap="round" />
            <path d="M146 122 Q160 104 174 122" fill="none" stroke={accent} strokeWidth="6" strokeLinecap="round" />
          </g>
        ) : (
          <g className="anim-mascot-blink" filter={`url(#eyeGlow-${uid})`}>
            <rect x="85" y="101" width="30" height="36" rx="14" fill="#040907" stroke={accent} strokeWidth="2.8" />
            <ellipse cx="100" cy="119" rx="9" ry="12" fill={accent} />
            <circle cx="103" cy="113" r="3.6" fill="#ecfdf5" />

            <rect x="145" y="101" width="30" height="36" rx="14" fill="#040907" stroke={accent} strokeWidth="2.8" />
            <ellipse cx="160" cy="119" rx="9" ry="12" fill={accent} />
            <circle cx="163" cy="113" r="3.6" fill="#ecfdf5" />
          </g>
        )}

        {/* Luminous cheek accents */}
        <ellipse cx="78" cy="146" rx="9" ry="4" fill={accent} opacity="0.24" />
        <ellipse cx="182" cy="146" rx="9" ry="4" fill={accent} opacity="0.24" />

        {/* Mouth / Voice Equalizer Indicator */}
        {mood === 'speaking' ? (
          <g filter={`url(#eyeGlow-${uid})`}>
            {[-20, -10, 0, 10, 20].map((dx, i) => (
              <rect
                key={dx}
                x={130 + dx - 3}
                y={150}
                width="6"
                height="16"
                rx="3"
                fill={accent}
                className="anim-wave-bar"
                style={{ animationDelay: `${i * 0.1}s`, transformOrigin: `${130 + dx}px 166px` }}
              />
            ))}
          </g>
        ) : mood === 'listening' ? (
          <g filter={`url(#eyeGlow-${uid})`}>
            <circle cx="130" cy="158" r="7.5" fill="none" stroke={accent} strokeWidth="2.8" />
            <circle cx="130" cy="158" r="3" fill={accent} />
          </g>
        ) : (
          <path
            d={
              mood === 'loss'
                ? 'M108 164 Q130 152 152 164'
                : 'M106 154 Q130 172 154 154'
            }
            fill="none"
            stroke={accent}
            strokeWidth="4.2"
            strokeLinecap="round"
            filter={`url(#eyeGlow-${uid})`}
          />
        )}

        {/* Micro TOMAS Emblem on bottom bezel */}
        <text
          x="130"
          y="181"
          textAnchor="middle"
          fill="rgba(167,243,208,0.88)"
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="2.4"
          fontFamily="JetBrains Mono, monospace"
        >
          TOMAS
        </text>
      </g>
    </svg>
  );

  if (!onClick) {
    return <div className="inline-flex items-center justify-center">{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="group relative inline-flex cursor-pointer items-center justify-center rounded-full transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
    >
      {content}
    </button>
  );
};
