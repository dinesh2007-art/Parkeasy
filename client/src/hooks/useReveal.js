import { createElement, useEffect, useRef, useState } from 'react';

/**
 * Observe when an element enters the viewport and trigger staggered CSS entrance motion.
 */
export function useReveal(options = {}) {
  const { threshold = 0.08, rootMargin = '0px 0px -24px 0px', once = true } = options;
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.unobserve(entry.target);
          } else if (!once) {
            setVisible(false);
          }
        });
      },
      { threshold, rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold, rootMargin, once]);

  return { ref, visible };
}

export function Reveal({ children, delay = 0, className = '', style = {} }) {
  const { ref, visible } = useReveal();
  return createElement(
    'div',
    {
      ref,
      className: `reveal-item ${visible ? 'is-visible' : ''} ${className}`.trim(),
      style: { '--reveal-delay': `${delay}ms`, ...style },
    },
    children
  );
}
