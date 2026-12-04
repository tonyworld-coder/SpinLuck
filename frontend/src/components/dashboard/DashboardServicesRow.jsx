import { Link } from "react-router-dom";
import {
  Building2,
  ChevronRight,
  Gamepad2,
  Gift,
  History,
  Trophy,
  Users,
} from "lucide-react";
import { useDuelPublicConfig } from "../../hooks/useDuelPublicConfig";

const TILES = [
  { to: "/game-lobby", label: "Join game", icon: Gamepad2, hash: false },
  { to: "/game-history?tab=open", label: "My games", icon: History, hash: false },
  { to: "#live-games", label: "Live", icon: Users, hash: true },
  { to: "#referral", label: "Refer", icon: Gift, hash: true },
  { to: "#achievements", label: "Badges", icon: Trophy, hash: true },
  { to: "/bank-accounts", label: "Bank", icon: Building2, hash: false },
];

export default function DashboardServicesRow() {
  const { visible: duelVisible } = useDuelPublicConfig({ poll: false });

  const tiles = duelVisible
    ? [
        ...TILES.slice(0, 1),
        { to: "/two-man-spin", label: "2-player", icon: Users, hash: false },
        ...TILES.slice(1),
      ]
    : TILES;

  return (
    <section className="tonyworld-section-card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-gray-900 dark:text-white">Quick play</h2>
        <Link
          to="/game-lobby"
          className="text-xs font-semibold text-violet-600 flex items-center gap-0.5"
        >
          Show all <ChevronRight size={14} />
        </Link>
      </div>
      <div className="tonyworld-services-scroll">
        {tiles.map(({ to, label, icon: Icon, hash }) =>
          hash ? (
            <a key={`${to}-${label}`} href={to} className="tonyworld-service-tile">
              <span className="tonyworld-service-icon">
                <Icon size={24} strokeWidth={1.75} />
              </span>
              {label}
            </a>
          ) : (
            <Link key={`${to}-${label}`} to={to} className="tonyworld-service-tile">
              <span className="tonyworld-service-icon">
                <Icon size={24} strokeWidth={1.75} />
              </span>
              {label}
            </Link>
          ),
        )}
      </div>
    </section>
  );
}
