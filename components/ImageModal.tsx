import React, { useEffect } from 'react';

const ImageModal: React.FC<{ src: string | null; onClose: () => void }> = ({ src, onClose }) => {
  useEffect(() => {
    if (!src) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [src, onClose]);
  if (!src) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={onClose}>
      <img src={src} alt="感恩卡放大" className="max-h-[94vh] max-w-full object-contain rounded-lg border-4 border-gold" />
      <button onClick={onClose} className="absolute top-4 right-4 w-12 h-12 rounded-full bg-brick text-white text-2xl border-2 border-white" aria-label="關閉">✕</button>
    </div>
  );
};

export default ImageModal;
