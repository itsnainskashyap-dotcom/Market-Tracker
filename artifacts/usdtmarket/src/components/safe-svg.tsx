import DOMPurify from "isomorphic-dompurify";
import { useMemo } from "react";

type Props = {
  svg: string | null | undefined;
  className?: string;
  fallback?: React.ReactNode;
};

export function SafeSvg({ svg, className, fallback = null }: Props) {
  const sanitized = useMemo(() => {
    if (!svg) return null;
    const clean = DOMPurify.sanitize(svg, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ["script", "foreignObject", "iframe"],
      FORBID_ATTR: ["onerror", "onload", "onclick"],
    });
    return clean || null;
  }, [svg]);

  if (!sanitized) return <>{fallback}</>;
  return <div className={className} dangerouslySetInnerHTML={{ __html: sanitized }} />;
}
