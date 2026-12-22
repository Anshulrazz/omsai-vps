import {
  GraduationCap,
  Monitor,
  Laptop,
  Cpu,
  Calculator,
  Ruler,
  Layers,
  Presentation,
  Briefcase,
  Palette,
  Code2,
  Network,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const COURSE_ICONS: Record<string, LucideIcon> = {
  graduation: GraduationCap,
  monitor: Monitor,
  laptop: Laptop,
  cpu: Cpu,
  calculator: Calculator,
  ruler: Ruler,
  layers: Layers,
  presentation: Presentation,
  briefcase: Briefcase,
  palette: Palette,
  code: Code2,
  network: Network,
};

const TONES = [
  "from-royal-500 to-navy-700",
  "from-saffron-400 to-saffron-600",
  "from-navy-500 to-navy-800",
  "from-royal-400 to-royal-700",
];

export function CourseIcon({ icon, className, tone = 0 }: { icon: string; className?: string; tone?: number }) {
  const Icon = COURSE_ICONS[icon] ?? Monitor;
  return (
    <span
      className={cn(
        "grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm",
        TONES[tone % TONES.length],
        className,
      )}
    >
      <Icon className="size-6" aria-hidden />
    </span>
  );
}
