import { animate, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  HeartPulse,
  MapPin,
  Package,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

interface PinConfig {
  id: number;
  x: string;
  y: string;
  category: string;
  label: string;
  location: string;
  delay: number;
  bobDuration: number;
  icon: typeof Building2;
  accentColor: string;
}

const PINS: PinConfig[] = [
  {
    id: 1,
    x: '33%',
    y: '32%',
    category: 'IT & Software',
    label: 'Cloud & AI Solutions',
    location: 'Infocity, Bhubaneswar',
    delay: 0.15,
    bobDuration: 2.4,
    icon: Building2,
    accentColor: '#38BDF8',
  },
  {
    id: 2,
    x: '67%',
    y: '30%',
    category: 'Healthcare',
    label: 'Apex Diagnostics & Clinic',
    location: 'Chandrasekharpur',
    delay: 0.3,
    bobDuration: 2.8,
    icon: HeartPulse,
    accentColor: '#34D399',
  },
  {
    id: 3,
    x: '32%',
    y: '68%',
    category: 'Logistics',
    label: 'Global Express Freight',
    location: 'Rasulgarh Hub',
    delay: 0.45,
    bobDuration: 2.2,
    icon: Package,
    accentColor: '#F59E0B',
  },
  {
    id: 4,
    x: '68%',
    y: '66%',
    category: 'Retail & Commercial',
    label: 'Metropolitan Commercial Hub',
    location: 'Janpath Road',
    delay: 0.6,
    bobDuration: 2.6,
    icon: ShoppingBag,
    accentColor: '#A78BFA',
  },
];

const CATEGORY_PILLS = [
  'All Sectors',
  'IT & Software',
  'Healthcare',
  'Retail & Commercial',
  'Logistics',
];

export interface LeadDiscoveryCardProps {
  title?: string;
  eyebrow?: string;
  radiusLabel?: string;
  countTarget?: number;
  targetLink?: string;
  className?: string;
}

export function LeadDiscoveryCard({
  title = 'Bhubaneswar · High Intent Commercial Leads',
  eyebrow = 'MULTI-INDUSTRY LEAD DISCOVERY',
  radiusLabel = 'Radius 5 km',
  countTarget = 52,
  targetLink = '/register',
  className = '',
}: LeadDiscoveryCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const [leadCount, setLeadCount] = useState<number>(shouldReduceMotion ? countTarget : 0);
  const [activePinHighlight, setActivePinHighlight] = useState<number | null>(null);

  // Animated Count Up
  useEffect(() => {
    if (shouldReduceMotion) {
      setLeadCount(countTarget);
      return;
    }

    const controls = animate(0, countTarget, {
      duration: 1.2,
      ease: [0.16, 1, 0.3, 1], // easeOutExpo
      onUpdate: (value) => setLeadCount(Math.round(value)),
    });

    return () => controls.stop();
  }, [countTarget, shouldReduceMotion]);

  // Radar sweep detection simulation
  useEffect(() => {
    if (shouldReduceMotion) return;

    let activeTimeouts: ReturnType<typeof setTimeout>[] = [];

    const scheduleSweep = () => {
      for (const t of activeTimeouts) clearTimeout(t);
      activeTimeouts = [
        setTimeout(() => setActivePinHighlight(1), 500),
        setTimeout(() => setActivePinHighlight(2), 1200),
        setTimeout(() => setActivePinHighlight(4), 2200),
        setTimeout(() => setActivePinHighlight(3), 3100),
        setTimeout(() => setActivePinHighlight(null), 3800),
      ];
    };

    scheduleSweep();
    const interval = setInterval(scheduleSweep, 4000);

    return () => {
      clearInterval(interval);
      for (const t of activeTimeouts) clearTimeout(t);
    };
  }, [shouldReduceMotion]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: shouldReduceMotion ? 0 : -2 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className={`relative overflow-hidden rounded-[24px] border border-white/[0.06] bg-gradient-to-b from-[#0B1220] to-[#0D1424] p-6 shadow-[0_20px_50px_rgba(8,112,184,0.16)] transition-shadow duration-300 hover:shadow-[0_24px_60px_rgba(14,165,233,0.24)] ${className}`}
      style={{
        boxShadow:
          '0 20px 50px -10px rgba(14, 165, 233, 0.16), 0 0 0 1px rgba(255, 255, 255, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
      }}
    >
      {/* Soft Background Grid Texture */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:28px_28px]" />

      {/* Top Ambient Glow Bleed */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-80 -translate-x-1/2 rounded-full bg-sky-500/10 blur-[80px]" />

      {/* Top Header Row */}
      <div className="relative z-10 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7C8DA6]">
              {eyebrow}
            </p>
            <h3 className="mt-1 text-[20px] font-bold leading-snug tracking-tight text-white">
              {title}
            </h3>
          </div>

          {/* Top-right Pill Badge */}
          <span className="shrink-0 inline-flex items-center rounded-full border border-emerald-500/30 bg-[rgba(34,197,94,0.12)] px-3 py-1 text-xs font-semibold text-[#4ADE80] shadow-[0_0_12px_rgba(74,222,128,0.18)]">
            <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {radiusLabel}
          </span>
        </div>

        {/* Multi-Industry Categories Badges */}
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_PILLS.map((cat, i) => (
            <span
              key={cat}
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-all ${
                i === 0
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30 font-semibold'
                  : 'bg-white/[0.04] text-slate-400 border border-white/5'
              }`}
            >
              {cat}
            </span>
          ))}
        </div>
      </div>

      {/* Center Radar / Sonar Visualization */}
      <div className="relative my-6 flex h-72 w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.05] bg-[#070D18]/90">
        {/* Background Radar Radial Ambient */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.15)_0%,transparent_65%)]" />

        {/* Grid Axis Crosshairs */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-sky-500/10" />
        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[1px] bg-sky-500/10" />

        {/* Outer Pulsing Concentric Ring 1 */}
        <motion.div
          className="pointer-events-none absolute h-60 w-60 rounded-full border border-sky-400/20"
          animate={
            shouldReduceMotion
              ? { scale: 1, opacity: 0.2 }
              : {
                  scale: [1, 1.15],
                  opacity: [0.6, 0],
                }
          }
          transition={{
            duration: 2.5,
            repeat: shouldReduceMotion ? 0 : Infinity,
            ease: 'easeOut',
          }}
        />

        {/* Outer Pulsing Concentric Ring 2 (Staggered) */}
        <motion.div
          className="pointer-events-none absolute h-60 w-60 rounded-full border border-sky-400/15"
          animate={
            shouldReduceMotion
              ? { scale: 1, opacity: 0.15 }
              : {
                  scale: [1, 1.15],
                  opacity: [0.6, 0],
                }
          }
          transition={{
            duration: 2.5,
            repeat: shouldReduceMotion ? 0 : Infinity,
            ease: 'easeOut',
            delay: 1.25,
          }}
        />

        {/* Symmetrical Concentric Boundary Rings */}
        <div className="pointer-events-none absolute h-60 w-60 rounded-full border border-sky-500/[0.14]" />
        <div className="pointer-events-none absolute h-40 w-40 rounded-full border border-sky-500/[0.18]" />
        <div className="pointer-events-none absolute h-20 w-20 rounded-full border border-sky-500/[0.24]" />

        {/* Rotating Radar Sweep Line / Wedge */}
        {!shouldReduceMotion && (
          <motion.div
            className="pointer-events-none absolute h-60 w-60 rounded-full"
            style={{
              background:
                'conic-gradient(from 0deg at 50% 50%, rgba(56, 189, 248, 0.28) 0deg, rgba(56, 189, 248, 0.08) 35deg, transparent 60deg, transparent 360deg)',
            }}
            animate={{ rotate: 360 }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: 'linear',
            }}
          />
        )}

        {/* 4 Location Pin Markers placed symmetrically inside radar radius */}
        {PINS.map((pin) => {
          const isHighlighted = activePinHighlight === pin.id;
          const Icon = pin.icon;

          return (
            <motion.div
              key={pin.id}
              className="absolute z-20"
              style={{ left: pin.x, top: pin.y }}
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : -20, scale: 0.4 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                delay: pin.delay,
                type: 'spring',
                stiffness: 260,
                damping: 18,
              }}
            >
              {/* Idle Float & Radar Detection Flash Wrapper */}
              <motion.div
                animate={
                  shouldReduceMotion
                    ? { y: 0 }
                    : {
                        y: [-3, 3, -3],
                      }
                }
                transition={{
                  duration: pin.bobDuration,
                  repeat: shouldReduceMotion ? 0 : Infinity,
                  ease: 'easeInOut',
                }}
                className="relative -translate-x-1/2 -translate-y-1/2 cursor-pointer group"
              >
                {/* Ping Radar Ripple */}
                {!shouldReduceMotion && (
                  <motion.span
                    className="pointer-events-none absolute -inset-1 rounded-full opacity-60"
                    style={{ backgroundColor: pin.accentColor }}
                    animate={{
                      scale: [1, 2.2],
                      opacity: [0.7, 0],
                    }}
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      ease: 'easeOut',
                      delay: pin.delay,
                    }}
                  />
                )}

                {/* Pin Marker Icon Container */}
                <div
                  className={`relative flex items-center justify-center rounded-full p-2 transition-all duration-300 ${
                    isHighlighted
                      ? 'scale-125 text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.8)]'
                      : 'bg-[#0B1528] border border-white/10 shadow-[0_0_12px_rgba(0,0,0,0.5)] group-hover:scale-110 group-hover:border-white/30'
                  }`}
                  style={{
                    backgroundColor: isHighlighted ? pin.accentColor : '#0B1528',
                    color: isHighlighted ? '#040711' : pin.accentColor,
                    borderColor: isHighlighted ? pin.accentColor : 'rgba(255,255,255,0.15)',
                  }}
                >
                  <Icon className="h-4 w-4 drop-shadow-sm" />
                </div>

                {/* Pin Tooltip */}
                <div className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-30 whitespace-nowrap rounded-xl bg-slate-900/95 px-3 py-1.5 text-left border border-white/15 shadow-2xl backdrop-blur-xl space-y-0.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                    {pin.category}
                  </p>
                  <p className="text-xs font-semibold text-white">{pin.label}</p>
                  <p className="text-[10px] text-slate-400 flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-slate-500" />
                    {pin.location}
                  </p>
                </div>
              </motion.div>
            </motion.div>
          );
        })}

        {/* Center Glowing Search Orb */}
        <motion.div
          className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border-2 border-sky-400/60 bg-[#0B1528] text-sky-300 shadow-[0_0_24px_rgba(56,189,248,0.5)]"
          animate={
            shouldReduceMotion
              ? { scale: 1 }
              : {
                  scale: [0.95, 1.05, 0.95],
                }
          }
          transition={{
            duration: 3,
            repeat: shouldReduceMotion ? 0 : Infinity,
            ease: 'easeInOut',
          }}
        >
          {/* Inner radial gradient glow */}
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_center,#38BDF8_0%,transparent_75%)] opacity-30" />
          <Search className="h-5 w-5 text-sky-200 drop-shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
        </motion.div>
      </div>

      {/* Bottom Footer Row */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
        {/* Bottom-left: Count Up Text */}
        <div className="flex items-center gap-2 text-slate-300">
          <span className="font-bold text-white text-base tabular-nums tracking-tight">
            {leadCount}
          </span>
          <span className="text-slate-400">verified commercial leads</span>
          <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
            Across 4 Sectors
          </span>
        </div>

        {/* Bottom-right: Interactive CTA Link */}
        <Link
          to={targetLink}
          className="group inline-flex items-center gap-1.5 font-semibold text-[#60A5FA] transition-all duration-200 hover:text-sky-300 hover:drop-shadow-[0_0_8px_rgba(96,165,250,0.6)]"
        >
          <span className="hover:underline underline-offset-4">Ready to assign & convert</span>
          <motion.span
            className="inline-block"
            initial={{ x: 0 }}
            whileHover={{ x: shouldReduceMotion ? 0 : 4 }}
            transition={{ type: 'spring', stiffness: 400, damping: 15 }}
          >
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </motion.span>
        </Link>
      </div>
    </motion.div>
  );
}
