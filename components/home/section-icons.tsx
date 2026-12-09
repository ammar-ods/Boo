import {
  Baby,
  Briefcase,
  Cake,
  Camera,
  Crown,
  CupSoda,
  Flower2,
  Frame,
  Gem,
  Gift,
  Heart,
  Home,
  Lamp,
  MoonStar,
  Package,
  Palette,
  PartyPopper,
  Pencil,
  Scissors,
  Shirt,
  Sparkles,
  Star,
  Trees,
  Users,
  type LucideIcon,
} from "lucide-react";

export const SECTION_ICONS: { id: string; Icon: LucideIcon }[] = [
  { id: "sparkles", Icon: Sparkles },
  { id: "gift", Icon: Gift },
  { id: "shirt", Icon: Shirt },
  { id: "cup", Icon: CupSoda },
  { id: "trees", Icon: Trees },
  { id: "baby", Icon: Baby },
  { id: "heart", Icon: Heart },
  { id: "frame", Icon: Frame },
  { id: "moon", Icon: MoonStar },
  { id: "package", Icon: Package },
  { id: "briefcase", Icon: Briefcase },
  { id: "scissors", Icon: Scissors },
  { id: "palette", Icon: Palette },
  { id: "flower", Icon: Flower2 },
  { id: "cake", Icon: Cake },
  { id: "star", Icon: Star },
  { id: "home", Icon: Home },
  { id: "gem", Icon: Gem },
  { id: "pencil", Icon: Pencil },
  { id: "camera", Icon: Camera },
  { id: "users", Icon: Users },
  { id: "party", Icon: PartyPopper },
  { id: "crown", Icon: Crown },
  { id: "lamp", Icon: Lamp },
];

export function isCustomSectionIcon(icon?: string) {
  return Boolean(icon && (icon.startsWith("/") || icon.startsWith("http")));
}

export function SectionGlyph({
  icon,
  fallback,
  className = "size-7",
}: {
  icon?: string;
  fallback: LucideIcon;
  className?: string;
}) {
  if (isCustomSectionIcon(icon)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={icon} alt="" className={`${className} object-contain`} />
    );
  }
  const named = SECTION_ICONS.find((item) => item.id === icon);
  const Icon = named?.Icon ?? fallback;
  return <Icon className={className} strokeWidth={1.75} />;
}
