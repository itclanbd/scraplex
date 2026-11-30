import Image from "next/image";

const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

/** next/image for local files and Supabase Storage (resized, modern formats); plain <img> for anything else. */
export function Img({ src, alt, width, height, className, priority, sizes }: { src: string; alt: string; width: number; height: number; className?: string; priority?: boolean; sizes?: string }) {
  if (!src) return null;
  const local = src.startsWith("/") && !src.startsWith("//");
  const storage = /\.supabase\.co\/storage\/v1\/object\/public\//.test(src) || (!!SUPA && src.startsWith(SUPA + "/storage/v1/object/public/"));
  if ((local || storage) && !/\.svg(\?|$)/i.test(src)) {
    return <Image src={src} alt={alt} width={width} height={height} className={className} priority={priority} sizes={sizes} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={width} height={height} className={className} loading={priority ? undefined : "lazy"} />;
}
