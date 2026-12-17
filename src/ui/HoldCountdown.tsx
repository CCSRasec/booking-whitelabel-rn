import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { type Clock, type Hold, formatCountdown, holdRemainingSeconds } from '@/domain';

interface Props {
  hold: Hold;
  clock: Clock;
  onExpire: () => void;
}

export function HoldCountdown({ hold, clock, onExpire }: Props) {
  const [remaining, setRemaining] = useState(() => holdRemainingSeconds(hold, clock.now()));

  useEffect(() => {
    const tick = () => {
      const next = holdRemainingSeconds(hold, clock.now());
      setRemaining(next);
      if (next === 0) onExpire();
      return next;
    };
    if (tick() === 0) return;
    const id = setInterval(() => {
      if (tick() === 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [hold, clock, onExpire]);

  return (
    <Text testID="hold-countdown" accessibilityLiveRegion="polite" className="text-muted">
      Horário reservado para você por{' '}
      <Text className="font-bold text-text">{formatCountdown(remaining)}</Text>
    </Text>
  );
}
