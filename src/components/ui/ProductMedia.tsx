import React from 'react';
import { FrameTone } from '../../types';
import { FramePreview } from './FramePreview';

interface ProductMediaProps {
  src?: string;
  alt: string;
  aspectRatio?: '4/5' | '5/4' | '3/4' | '4/3' | '1/1' | '16/9' | 'auto';
  frameTone?: FrameTone;
  dimensions?: string;
  label?: string;
  className?: string;
  priority?: boolean;
  showMatting?: boolean;
}

export const ProductMedia: React.FC<ProductMediaProps> = ({
  src,
  alt,
  aspectRatio = '1/1',
  frameTone = 'black',
  dimensions,
  className = '',
  priority = false,
}) => {
  const isWhite = frameTone === 'white';
  const finish: 'black' | 'white' = isWhite ? 'white' : 'black';

  const isLandscape =
    (dimensions && dimensions.startsWith('297')) ||
    aspectRatio === '5/4' ||
    aspectRatio === '4/3';
  const orientation = isLandscape ? 'landscape' : 'portrait';

  // Map requested aspectRatio to stage format
  const stageAspectRatio: 'stage-square' | 'stage-editorial' | 'stage-natural' | 'raw' =
    aspectRatio === '1/1'
      ? 'stage-square'
      : aspectRatio === 'auto'
      ? 'raw'
      : 'stage-editorial';

  return (
    <FramePreview
      src={src}
      alt={alt}
      finish={finish}
      orientation={orientation}
      dimensions={dimensions}
      aspectRatio={stageAspectRatio}
      priority={priority}
      className={className}
    />
  );
};

export { FramePreview };
