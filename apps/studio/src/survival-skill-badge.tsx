import {
	Anvil,
	Bird,
	BowArrow,
	CloudLightning,
	Crosshair,
	Crown,
	Eclipse,
	Feather,
	Flame,
	Flower2,
	Footprints,
	Gem,
	Hammer,
	Hand,
	Heart,
	Hourglass,
	LoaderPinwheel,
	Moon,
	MoveUpRight,
	Orbit,
	PawPrint,
	Shell,
	Shield,
	Snowflake,
	Sparkles,
	Sun,
	SunDim,
	Sunrise,
	Sword,
	Swords,
	Timer,
	Tornado,
	Triangle,
	Turtle,
	WandSparkles,
	Waves,
	Wind,
	Zap,
} from "lucide-react";
import { ultimateColors } from "../../../packages/three/src/ultimate-effects";
import { colors } from "./survival-effects";

// Use the cast's own light colour across selection, upgrades and combat.
const icons = [
	Sword,
	MoveUpRight,
	Hammer,
	Snowflake,
	Zap,
	Sun,
	Swords,
	Tornado,
	Anvil,
	Waves,
	BowArrow,
	CloudLightning,
	Sunrise,
	Orbit,
	Flame,
	Hourglass,
	Moon,
	Gem,
	Eclipse,
	Bird,
	SunDim,
	Shell,
	WandSparkles,
	Wind,
	Sparkles,
	Triangle,
	Crown,
	Feather,
	PawPrint,
	Turtle,
	Flower2,
	LoaderPinwheel,
	Hand,
];
const bonuses = {
	health: [Heart, 0x4beaa7],
	speed: [Footprints, 0x62d5ff],
	interval: [Timer, 0xffcb52],
	damage: [Crosshair, 0xff725b],
	dodge: [Shield, 0x66c7ff],
} as const;
const palette = [...colors, ...ultimateColors];
export function SkillBadge({
	skill,
}: {
	skill: number | keyof typeof bonuses;
}) {
	const [Icon, tint] =
		typeof skill === "number" ? [icons[skill], palette[skill]] : bonuses[skill];
	return (
		<i
			className="sv-badge"
			aria-hidden="true"
			style={{ color: `#${tint.toString(16).padStart(6, "0")}` }}
		>
			<Icon />
		</i>
	);
}
