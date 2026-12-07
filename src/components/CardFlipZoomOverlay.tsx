import React, {useEffect} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {X} from 'lucide-react';
import {CosmeticRarity, FramedCardArtwork} from '../lib/cosmetics';
import {registerBackHandler} from '../lib/native';

export interface ZoomedCardPayload {
  id: string;
  key: string;
  rarity?: CosmeticRarity;
  title?: string;
  imageSrc?: string;
  rect: {left: number; top: number; width: number; height: number};
}

interface CardFlipZoomOverlayProps {
  zoomedCard: ZoomedCardPayload | null;
  tileRefs: React.MutableRefObject<Map<string, HTMLElement>>;
  onClose: () => void;
  onExitComplete: () => void;
  lockBodyScroll?: boolean;
  performanceMode?: boolean;
}

export const CardFlipZoomOverlay: React.FC<CardFlipZoomOverlayProps> = ({
  zoomedCard,
  tileRefs,
  onClose,
  onExitComplete,
  lockBodyScroll = true,
  performanceMode = false,
}) => {
  useEffect(() => {
    if (!zoomedCard) return;
    let prevOverflow = '';
    if (lockBodyScroll && typeof document !== 'undefined') {
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    const unregister = registerBackHandler(onClose);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      if (lockBodyScroll && typeof document !== 'undefined') {
        document.body.style.overflow = prevOverflow;
      }
      unregister();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [zoomedCard, onClose, lockBodyScroll]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence onExitComplete={onExitComplete}>
      {zoomedCard &&
        (() => {
          const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
          const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
          const aspect = 320 / 456;
          const maxW = Math.min(vw * 0.84, 340);
          const maxH = vh * 0.74;
          const targetWidth = Math.min(maxW, maxH * aspect);
          const targetHeight = targetWidth / aspect;
          const targetLeft = (vw - targetWidth) / 2;
          const targetTop = (vh - targetHeight) / 2;

          const liveEl = tileRefs.current.get(zoomedCard.key);
          const liveRect = liveEl ? liveEl.getBoundingClientRect() : zoomedCard.rect;
          const fromRect =
            liveRect.width > 0 && liveRect.height > 0 ? liveRect : zoomedCard.rect;

          const deltaX = fromRect.left + fromRect.width / 2 - (targetLeft + targetWidth / 2);
          const deltaY = fromRect.top + fromRect.height / 2 - (targetTop + targetHeight / 2);
          const fromScale = Math.max(0.08, fromRect.width / targetWidth);

          return (
            <motion.div
              key={zoomedCard.key}
              initial={false}
              animate={{opacity: 1}}
              exit={{opacity: 1, transition: {duration: performanceMode ? 0 : 0.24}}}
              className="fixed inset-0 z-[95]"
            >
              <motion.div
                initial={performanceMode ? false : {opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                transition={performanceMode ? {duration: 0} : {duration: 0.2, ease: 'easeOut'}}
                onClick={onClose}
                className={`fixed inset-0 z-0 cursor-zoom-out ${
                  performanceMode ? 'bg-black/75' : 'bg-black/50 backdrop-blur-md'
                }`}
              />

              <motion.button
                type="button"
                initial={performanceMode ? false : {opacity: 0, scale: 0.85}}
                animate={{opacity: 1, scale: 1}}
                exit={{opacity: 0, scale: 0.85}}
                transition={{duration: performanceMode ? 0 : 0.16}}
                onClick={onClose}
                aria-label="بستن بزرگ‌نمایی کارت"
                className={`fixed top-safe-inset left-5 z-20 h-11 w-11 rounded-full text-white flex items-center justify-center hover:bg-black/75 cursor-pointer ${
                  performanceMode
                    ? 'bg-black/75'
                    : 'bg-black/55 backdrop-blur-md active:scale-95 transition-colors'
                }`}
              >
                <X className="h-5 w-5" />
              </motion.button>

              <motion.div
                initial={
                  performanceMode
                    ? false
                    : {
                        x: deltaX,
                        y: deltaY,
                        scale: fromScale,
                      }
                }
                animate={{
                  x: 0,
                  y: 0,
                  scale: 1,
                }}
                exit={
                  performanceMode
                    ? {opacity: 0}
                    : {
                        x: deltaX,
                        y: deltaY,
                        scale: fromScale,
                      }
                }
                transition={
                  performanceMode
                    ? {duration: 0}
                    : {
                        type: 'spring',
                        stiffness: 380,
                        damping: 32,
                        mass: 0.85,
                      }
                }
                onClick={onClose}
                style={{
                  position: 'fixed',
                  left: targetLeft,
                  top: targetTop,
                  width: targetWidth,
                  height: targetHeight,
                }}
                className={`z-10 overflow-hidden cursor-zoom-out ${
                  performanceMode ? '' : 'shadow-2xl will-change-transform'
                }`}
              >
                <FramedCardArtwork
                  cardId={zoomedCard.id}
                  rarity={zoomedCard.rarity}
                  title={zoomedCard.title}
                  imageSrc={zoomedCard.imageSrc}
                  size="modal"
                />
              </motion.div>
            </motion.div>
          );
        })()}
    </AnimatePresence>,
    document.body
  );
};
