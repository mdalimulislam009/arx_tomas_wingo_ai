import React, { useState } from 'react';
import { ballToneClass } from '../lib/engine';

export const BALL_IMGS: Record<number, string> = {
  0: 'https://i.postimg.cc/vZsq9nGm/num0-4-10.png',
  1: 'https://i.postimg.cc/mDt8RNyD/num0-4-6.png',
  2: 'https://i.postimg.cc/ryRQPjmw/num0-4-9.png',
  3: 'https://i.postimg.cc/HLP9S81T/num0-4-1.png',
  4: 'https://i.postimg.cc/K80Pz3zL/num0-4-2.png',
  5: 'https://i.postimg.cc/jj9y6Vyd/num0-4-11.png',
  6: 'https://i.postimg.cc/gjyRPnQV/num0-4-12.png',
  7: 'https://i.postimg.cc/NfYmkk2T/num0-4-4.png',
  8: 'https://i.postimg.cc/vHz9qxWb/num0-4-5.png',
  9: 'https://i.postimg.cc/wBtmjWnY/num0-4-7.png',
};

interface NumberBallProps {
  num: number;
  sizeClass?: string;
  textClass?: string;
  className?: string;
  title?: string;
}

export const NumberBall: React.FC<NumberBallProps> = ({
  num,
  sizeClass = 'h-8 w-8',
  textClass = 'text-xs',
  className = '',
  title,
}) => {
  const [failed, setFailed] = useState(false);
  const digit = ((Math.round(num) % 10) + 10) % 10;
  const src = BALL_IMGS[digit];

  if (!src || failed) {
    return (
      <span
        title={title ?? `#${digit}`}
        className={`inline-flex shrink-0 items-center justify-center rounded-full font-mono-num font-extrabold text-white shadow-xs ${sizeClass} ${textClass} ${ballToneClass(digit)} ${className}`}
      >
        {digit}
      </span>
    );
  }

  return (
    <span
      title={title ?? `#${digit}`}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${sizeClass} ${className}`}
    >
      <img
        src={src}
        alt={`Ball ${digit}`}
        decoding="async"
        draggable={false}
        onError={() => setFailed(true)}
        className="h-full w-full select-none object-contain drop-shadow-[0_2px_4px_rgba(15,23,42,0.22)]"
      />
    </span>
  );
};
