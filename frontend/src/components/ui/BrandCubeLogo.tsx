import { cn } from "@/lib/utils";

interface BrandCubeLogoProps {
  className?: string;
  accent?: "cyan" | "amber";
}

/**
 * Razor-sharp isometric wireframe 3D cube emblem inspired by Login design1.jpg.
 */
export function BrandCubeLogo({ className, accent = "cyan" }: BrandCubeLogoProps) {
  const stroke = accent === "amber" ? "#D6A86E" : "#22D3EE";
  const innerStroke = accent === "amber" ? "rgba(214,168,110,0.45)" : "rgba(34,211,238,0.42)";

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("h-7 w-7", className)}
    >
      {/* Outer isometric hexagon */}
      <polygon
        points="24,4 42,14 42,34 24,44 6,34 6,14"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinejoin="miter"
      />
      {/* Front visible cube edges */}
      <path
        d="M24 44V24M24 24L42 14M24 24L6 14"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="square"
      />
      {/* Inner recessed isometric lattice lines (sharp wireframe depth) */}
      <path
        d="M24 4V24M24 24L42 34M24 24L6 34"
        stroke={innerStroke}
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      {/* Precision origin node */}
      <circle cx="24" cy="24" r="2.2" fill={stroke} />
    </svg>
  );
}
