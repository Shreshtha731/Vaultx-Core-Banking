import { useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';

export function AnimatedBalance({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const controls = animate(prevRef.current, value, {
      duration: 0.75,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(latest),
    });
    prevRef.current = value;
    return () => controls.stop();
  }, [value]);

  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(display);

  return <span className="mono">{formatted}</span>;
}
