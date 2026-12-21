import React, { useId } from 'react';

export type MascotMood = 'idle' | 'speaking' | 'listening' | 'win' | 'loss' | 'alert';

interface ArxMascotProps {
  mood: MascotMood;
  size?: 'hero' | 'compact';
  onClick?: () => void;
  title?: string;
}

/**
 * White-platinum & royal sapphire blue ARX TOMAS AI Chronograph Character.
 * Designed for crisp porcelain light surfaces with luminous blue optics,
 * animated equalizer mouth, orbital radar rings, and reactive mood accents.
 */
export const ArxMascot: React.FC<ArxMascotProps> = ({
  mood,
  size = 'hero',
  onClick,
  title = 'ARX TOMAS AI — tap to hear BIG/SMALL, 2 numbers & risk tip',
}) => {
  const uid = useId().replace(/:/g, '');
  const isHero = size === 'hero';

  const accent =
    mood === 'listening'
      ? '#e11d48'
      : mood === 'win'
      ? '#059669'
      : mood === 'loss'
      ? '#dc2626'
      : mood === 'alert'
      ? '#d97706'
      : '#2563eb';

  const accentGlow =
    mood === 'listening'
      ? '#fb7185'
      : mood === 'win'
      ? '#34d399'
      : mood === 'loss'
      ? '#f87171'
      : mood === 'alert'
      ? '#fbbf24'
      : '#38bdf8';

  const accentSoft =
    mood === 'listening'
      ? 'rgba(225,29,72,0.14)'
      : mood === 'win'
      ? 'rgba(5,150,105,0.14)'
      : mood === 'loss'
      ? 'rgba(220,38,38,0.12)'
      : mood === 'alert'
      ? 'rgba(217,119,6,0.14)'
      : 'rgba(37,99,235,0.14)';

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
        {/* Brushed royal-blue & platinum bezel */}
        <linearGradient id={`blueBezel-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="35%" stopColor="#2563eb" />
          <stop offset="70%" stopColor="#1e40af" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>

        {/* Porcelain-titanium outer shell */}
        <radialGradient id={`whiteShell-${uid}`} cx="36%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="56%" stopColor="#eff6ff" />
          <stop offset="100%" stopColor="#dbeafe" />
        </radialGradient>

        {/* Deep sapphire visor glass */}
        <radialGradient id={`visorGlass-${uid}`} cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#1e3a8a" />
          <stop offset="58%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#091024" />
        </radialGradient>

        {/* Soft sky aura */}
        <radialGradient id={`aura-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accentSoft} />
          <stop offset="72%" stopColor="rgba(255,255,255,0)" />
        </radialGradient>

        {/* Visor specular glass reflection */}
        <linearGradient id={`sheen-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>

        {/* Optical glow */}
        <filter id={`eyeGlow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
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
            strokeOpacity={mood === 'listening' || mood === 'speaking' ? '0.45' : '0.22'}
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
            stroke="rgba(37,99,235,0.16)"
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
            rx="54"
            ry="9"
            fill="rgba(30,58,138,0.18)"
            className="anim-mascot-shadow"
          />
        </g>
      )}

      {/* Animated Character Body */}
      <g className={isHero ? bodyAnimClass : ''}>
        {/* Watch crown / top antenna */}
        <rect x="116" y="24" width="28" height="12" rx="4" fill={`url(#blueBezel-${uid})`} />
        <rect x="122" y="16" width="16" height="10" rx="3" fill="#ffffff" stroke={`url(#blueBezel-${uid})`} strokeWidth="1.8" />
        <circle cx="130" cy="14" r="4.5" fill={accent} filter={`url(#eyeGlow-${uid})`} />

        {/* Chronograph ear pods */}
        <g>
          <rect x="28" y="102" width="16" height="44" rx="8" fill="#ffffff" stroke={`url(#blueBezel-${uid})`} strokeWidth="2.5" />
          <rect x="33" y="114" width="6" height="20" rx="3" fill={accent} opacity="0.92" />
          <rect x="216" y="102" width="16" height="44" rx="8" fill="#ffffff" stroke={`url(#blueBezel-${uid})`} strokeWidth="2.5" />
          <rect x="221" y="114" width="6" height="20" rx="3" fill={accent} opacity="0.92" />
        </g>

        {/* Articulated legs & floating hands (hero only) */}
        {isHero && (
          <g>
            <rect x="108" y="206" width="44" height="14" rx="6" fill="#eff6ff" stroke={`url(#blueBezel-${uid})`} strokeWidth="1.8" />
            <circle cx="130" cy="213" r="3" fill={accent} />

            {/* Left leg & blue-trimmed boot */}
            <path d="M108 219 L104 238" stroke="#93c5fd" strokeWidth="10" strokeLinecap="round" />
            <path d="M84 244 C84 236 112 234 116 244 C117 248 112 251 98 251 C88 251 84 248 84 244 Z" fill="#ffffff" stroke={`url(#blueBezel-${uid})`} strokeWidth="2.2" />

            {/* Right leg & blue-trimmed boot */}
            <path d="M152 219 L156 238" stroke="#93c5fd" strokeWidth="10" strokeLinecap="round" />
            <path d="M144 244 C148 234 176 236 176 244 C176 248 172 251 162 251 C148 251 143 248 144 244 Z" fill="#ffffff" stroke={`url(#blueBezel-${uid})`} strokeWidth="2.2" />

            {/* Left hand */}
            <g>
              <path d="M44 152 Q26 178 36 202" fill="none" stroke="#93c5fd" strokeWidth="8" strokeLinecap="round" />
              <circle cx="38" cy="204" r="10.5" fill="#ffffff" stroke={`url(#blueBezel-${uid})`} strokeWidth="2.2" />
              <circle cx="38" cy="204" r="3.4" fill={accent} opacity="0.95" />
            </g>

            {/* Right hand (wave greeting) */}
            <g>
              <path d="M216 148 Q236 168 228 194" fill="none" stroke="#93c5fd" strokeWidth="8" strokeLinecap="round" />
              <circle cx="227" cy="196" r="10.5" fill="#ffffff" stroke={`url(#blueBezel-${uid})`} strokeWidth="2.2" />
              <circle cx="227" cy="196" r="3.4" fill={accent} opacity="0.95" />
            </g>
          </g>
        )}

        {/* Outer Brushed Royal-Blue Chronograph Casing */}
        <circle cx="130" cy="126" r="88" fill={`url(#whiteShell-${uid})`} stroke={`url(#blueBezel-${uid})`} strokeWidth="6" />
        {/* Deep Sapphire Visor Glass */}
        <circle cx="130" cy="126" r="76" fill={`url(#visorGlass-${uid})`} stroke="#93c5fd" strokeWidth="1.6" />

        {/* Subtle Top Glass Reflection */}
        <path
          d="M72 108 A62 56 0 0 1 188 108 A74 44 0 0 0 72 108 Z"
          fill={`url(#sheen-${uid})`}
          opacity="0.72"
        />

        {/* Precision HUD Calibration Arcs */}
        <path
          d="M78 158 A62 62 0 0 1 78 94"
          fill="none"
          stroke={accentGlow}
          strokeOpacity="0.32"
          strokeWidth="1.4"
          strokeDasharray="3 4"
        />
        <path
          d="M182 94 A62 62 0 0 1 182 158"
          fill="none"
          stroke={accentGlow}
          strokeOpacity="0.32"
          strokeWidth="1.4"
          strokeDasharray="3 4"
        />
        {(mood === 'speaking' || mood === 'listening') && (
          <line
            x1="68"
            y1="138"
            x2="192"
            y2="138"
            stroke={accentGlow}
            strokeOpacity="0.28"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />
        )}

        {/* Hour Ticks */}
        <g stroke="#93c5fd" strokeWidth="3" strokeLinecap="round" opacity="0.88">
          <path d="M130 55 v8" />
          <path d="M130 189 v8" />
          <path d="M59 126 h8" />
          <path d="M193 126 h8" />
        </g>
        <g stroke="rgba(147,197,253,0.45)" strokeWidth="1.6" strokeLinecap="round">
          <path d="M82 78 l5 5" />
          <path d="M178 78 l-5 5" />
          <path d="M82 174 l5 -5" />
          <path d="M178 174 l-5 -5" />
        </g>

        {/* Expressive Luminous Eyes */}
        {mood === 'win' ? (
          <g filter={`url(#eyeGlow-${uid})`}>
            <path d="M86 122 Q100 104 114 122" fill="none" stroke={accentGlow} strokeWidth="6" strokeLinecap="round" />
            <path d="M146 122 Q160 104 174 122" fill="none" stroke={accentGlow} strokeWidth="6" strokeLinecap="round" />
          </g>
        ) : (
          <g className="anim-mascot-blink" filter={`url(#eyeGlow-${uid})`}>
            <rect x="85" y="101" width="30" height="36" rx="14" fill="#060d20" stroke={accentGlow} strokeWidth="2.8" />
            <ellipse cx="100" cy="119" rx="9" ry="12" fill={accentGlow} />
            <circle cx="103" cy="113" r="3.6" fill="#ffffff" />

            <rect x="145" y="101" width="30" height="36" rx="14" fill="#060d20" stroke={accentGlow} strokeWidth="2.8" />
            <ellipse cx="160" cy="119" rx="9" ry="12" fill={accentGlow} />
            <circle cx="163" cy="113" r="3.6" fill="#ffffff" />
          </g>
        )}

        {/* Luminous cheek accents */}
        <ellipse cx="78" cy="146" rx="9" ry="4" fill={accentGlow} opacity="0.24" />
        <ellipse cx="182" cy="146" rx="9" ry="4" fill={accentGlow} opacity="0.24" />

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
                fill={accentGlow}
                className="anim-wave-bar"
                style={{ animationDelay: `${i * 0.1}s`, transformOrigin: `${130 + dx}px 166px` }}
              />
            ))}
          </g>
        ) : mood === 'listening' ? (
          <g filter={`url(#eyeGlow-${uid})`}>
            <circle cx="130" cy="158" r="7.5" fill="none" stroke={accentGlow} strokeWidth="2.8" />
            <circle cx="130" cy="158" r="3" fill={accentGlow} />
          </g>
        ) : (
          <path
            d={
              mood === 'loss'
                ? 'M108 164 Q130 152 152 164'
                : 'M106 154 Q130 172 154 154'
            }
            fill="none"
            stroke={accentGlow}
            strokeWidth="4.2"
            strokeLinecap="round"
            filter={`url(#eyeGlow-${uid})`}
          />
        )}

        {/* Micro TOMAS Emblem */}
        <text
          x="130"
          y="181"
          textAnchor="middle"
          fill="#bfdbfe"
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
      className="group relative inline-flex cursor-pointer items-center justify-center rounded-full transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
    >
      {content}
    </button>
  );
};
