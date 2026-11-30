'use client';
import { useEffect, useState } from 'react';
import { imageUrl } from '../lib/client/images';

/** 이 기기 안의 이미지 저장소에서 꺼내 보여 준다 */
export default function StoredImg({ id, className, alt }: { id: string; className?: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void imageUrl(id).then((u) => alive && setSrc(u));
    return () => {
      alive = false;
    };
  }, [id]);
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} className={className} alt={alt} />;
}
