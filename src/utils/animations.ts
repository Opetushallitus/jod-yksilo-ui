// The clone transitions transform for 1s and opacity for 0.9s after a 0.2s delay
const CLONE_REMOVAL_TIMEOUT_MS = 1500;

/**
 * A function to animate an element moving to a target element.
 * @param element Element to animate
 * @param target Target element to where to move to
 * @param onAnimationComplete Callback after animation is done
 */
export const animateElementToTarget = (element: HTMLElement, target: HTMLElement, onAnimationComplete?: () => void) => {
  const sourceRect = element.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();

  // Create a clone of the element to animate
  const clone = element.cloneNode(true) as HTMLElement;
  clone.ariaHidden = 'true';
  document.body.appendChild(clone);

  const startTop = sourceRect.top + globalThis.scrollY;
  const startLeft = sourceRect.left + globalThis.scrollX;
  const deltaX = targetRect.left + globalThis.scrollX - startLeft;
  const deltaY = targetRect.top + scrollY - startTop;

  Object.assign(clone.style, {
    position: 'absolute',
    top: `${startTop}px`,
    left: `${startLeft}px`,
    width: `${sourceRect.width}px`,
    height: `${sourceRect.height}px`,
    listStyleType: 'none',
    margin: 0,
    zIndex: 9999,
    pointerEvents: 'none',
    transition: ['transform 1s ease-out 0s', 'opacity 0.9s ease-out 0.2s'],
    transform: 'translate(0px, 0px) scale(1)',
    opacity: '1',
  });

  // Hide original during animation
  element.style.opacity = '0.0';

  // Make the browser apply the start styles first. Otherwise Firefox and Safari may not transition the just added clone at
  // all, and no transitionend fires to remove it.
  clone.getBoundingClientRect();

  // Animate to target using transform: translate
  clone.style.transform = `translate(${deltaX}px, ${deltaY}px) scale(0.9)`;
  clone.style.opacity = '0.0';

  // Remove clone after animation, or after the longest transition if it does not run for some reason
  let finished = false;
  const finish = () => {
    if (finished) {
      return;
    }
    finished = true;
    clone.remove();
    onAnimationComplete?.();
  };
  clone.addEventListener('transitionend', finish, { once: true });
  setTimeout(finish, CLONE_REMOVAL_TIMEOUT_MS);
};

/**
 * Scales and fades out an element to hide it.
 * @param element Element to hide
 * @param onAnimationComplete Callback to fire once the animation has finished
 */
export const animateHideElement = (element: HTMLElement, onAnimationComplete?: () => void) => {
  // Fade out and scale down
  Object.assign(element.style, {
    transition: 'transform 0.3s ease-out, opacity 0.3s ease-out',
    transformOrigin: 'center center',
    transform: 'scale(0)',
    opacity: '0',
    pointerEvents: 'none',
  });
  element.addEventListener(
    'transitionend',
    () => {
      onAnimationComplete?.();
    },
    { once: true },
  );
};
