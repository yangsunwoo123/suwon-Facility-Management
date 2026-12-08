interface Props {
  size?: number;
  /** light = 밝은 배경용 로고, dark = 네이비 배경용 로고 */
  variant?: 'light' | 'dark';
  showText?: boolean;
  /** showText 일 때 글자색 반전 (어두운 배경 위) */
  inverted?: boolean;
  className?: string;
}

export default function SuwonLogo({ size = 48, variant = 'light', showText = false, inverted = false, className = '' }: Props) {
  const src = variant === 'dark' ? '/logo-dark.jpg' : '/logo-light.jpg';
  const img = (
    <img
      src={src}
      alt="수원대학교 로고"
      width={size}
      height={size}
      className={showText ? 'shrink-0 rounded-full object-cover' : `rounded-full object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  );

  if (!showText) return img;

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {img}
      <div className="leading-tight">
        <div
          className="font-extrabold tracking-tight"
          style={{ color: inverted ? '#ffffff' : '#003670', fontSize: Math.round(size * 0.34) }}
        >
          수원대학교
        </div>
        <div
          className="font-semibold tracking-[0.06em]"
          style={{ color: inverted ? 'rgba(255,255,255,.7)' : '#b8960c', fontSize: Math.max(10, Math.round(size * 0.2)) }}
        >
          UNIVERSITY OF SUWON
        </div>
      </div>
    </div>
  );
}
