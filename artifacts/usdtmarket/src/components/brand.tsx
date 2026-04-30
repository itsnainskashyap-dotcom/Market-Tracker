import { BRAND_LOGO } from "@/lib/icons";

interface BrandProps {
  className?: string;
  textClassName?: string;
  logoSize?: number;
  showText?: boolean;
}

export function Brand({ className = "", textClassName = "", logoSize = 32, showText = true }: BrandProps) {
  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <img
        src={BRAND_LOGO}
        alt="USDTMarket"
        width={logoSize}
        height={logoSize}
        className="object-contain shrink-0"
        style={{ width: logoSize, height: logoSize }}
      />
      {showText && (
        <span className={`font-bold tracking-tight leading-none ${textClassName}`}>
          USDT<span className="bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent">Market</span>
        </span>
      )}
    </div>
  );
}
