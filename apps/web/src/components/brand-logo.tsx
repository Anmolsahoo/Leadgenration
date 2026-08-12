interface BrandLogoProps {
  className?: string;
  full?: boolean;
}

export function BrandLogo({ className = '', full = false }: BrandLogoProps) {
  if (full) {
    return (
      <img
        alt="LeadSphere — B2B Location Intelligence"
        className={`rounded-2xl bg-white object-contain shadow-2xl shadow-sky-950/30 ${className}`}
        src="/brand/leadsphere-logo.png"
      />
    );
  }

  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-1 shadow-glow">
        <img alt="" className="h-full w-full object-contain" src="/brand/leadsphere-mark.png" />
      </span>
      <span className="text-lg font-bold tracking-tight">
        Lead<span className="text-sky-300">Sphere</span>
      </span>
    </span>
  );
}
