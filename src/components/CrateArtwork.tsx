import { CrateTierId } from '../game/types';

interface CrateArtworkProps {
  tier: CrateTierId;
}

export function CrateArtwork({ tier }: CrateArtworkProps) {
  if (tier === 'rookie') {
    return (
      <svg viewBox="0 0 180 150" className="w-36 h-32 mx-auto select-none" aria-hidden="true">
        <defs>
          <linearGradient id="rookieTop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
          <linearGradient id="rookieLeft" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1e3a6e" />
            <stop offset="100%" stopColor="#0f1f3d" />
          </linearGradient>
          <linearGradient id="rookieRight" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#172d59" />
            <stop offset="100%" stopColor="#0c1730" />
          </linearGradient>
          <radialGradient id="rookieGlow" cx="50%" cy="68%" r="48%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="90" cy="118" rx="68" ry="20" fill="url(#rookieGlow)" />
        {/* Lid */}
        <polygon points="90,18 148,46 90,74 32,46" fill="url(#rookieTop)" stroke="#93c5fd" strokeWidth="1.5" />
        <polygon points="90,26 132,46 90,66 48,46" fill="#0f2547" stroke="#60a5fa" strokeWidth="1.2" />
        {/* Left face */}
        <polygon points="32,46 90,74 90,124 32,96" fill="url(#rookieLeft)" stroke="#3b82f6" strokeWidth="1.5" />
        <polygon points="40,56 82,77 82,113 40,92" fill="#0d1b36" stroke="#38bdf8" strokeWidth="1" opacity="0.9" />
        {/* Right face */}
        <polygon points="148,46 90,74 90,124 148,96" fill="url(#rookieRight)" stroke="#2563eb" strokeWidth="1.5" />
        <polygon points="140,56 98,77 98,113 140,92" fill="#0a162c" stroke="#60a5fa" strokeWidth="1" opacity="0.9" />
        {/* Diagonal armored bands */}
        <path d="M32 68 L90 96 L148 68" fill="none" stroke="#38bdf8" strokeWidth="2.5" opacity="0.85" />
        {/* Front latch lock */}
        <polygon points="84,71 96,71 96,86 84,86" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
        <circle cx="90" cy="78" r="2.2" fill="#0369a1" />
        {/* Top chevron emblem */}
        <path d="M76 47 L90 38 L104 47" fill="none" stroke="#bae6fd" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M80 54 L90 47 L100 54" fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (tier === 'velocity') {
    return (
      <svg viewBox="0 0 180 150" className="w-36 h-32 mx-auto select-none" aria-hidden="true">
        <defs>
          <linearGradient id="velTop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e879f9" />
            <stop offset="55%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
          <linearGradient id="velLeft" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3b1764" />
            <stop offset="100%" stopColor="#160c2e" />
          </linearGradient>
          <linearGradient id="velRight" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#26124d" />
            <stop offset="100%" stopColor="#100824" />
          </linearGradient>
          <radialGradient id="velGlow" cx="50%" cy="68%" r="50%">
            <stop offset="0%" stopColor="#c084fc" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="90" cy="118" rx="72" ry="21" fill="url(#velGlow)" />
        {/* Lid */}
        <polygon points="90,15 150,45 90,75 30,45" fill="url(#velTop)" stroke="#f0abfc" strokeWidth="1.6" />
        <polygon points="90,23 134,45 90,67 46,45" fill="#230e42" stroke="#c084fc" strokeWidth="1.3" />
        {/* Left face */}
        <polygon points="30,45 90,75 90,126 30,96" fill="url(#velLeft)" stroke="#a855f7" strokeWidth="1.6" />
        <path d="M36 62 L84 86 L84 96 L36 72 Z" fill="#c084fc" opacity="0.22" />
        <path d="M36 80 L84 104" stroke="#22d3ee" strokeWidth="2.4" opacity="0.9" />
        {/* Right face */}
        <polygon points="150,45 90,75 90,126 150,96" fill="url(#velRight)" stroke="#9333ea" strokeWidth="1.6" />
        <path d="M144 62 L96 86 L96 96 L144 72 Z" fill="#e879f9" opacity="0.18" />
        <path d="M144 80 L96 104" stroke="#f0abfc" strokeWidth="2.4" opacity="0.9" />
        {/* Corner reinforcements */}
        <polygon points="30,45 40,50 40,62 30,57" fill="#e879f9" />
        <polygon points="150,45 140,50 140,62 150,57" fill="#22d3ee" />
        {/* Center plasma lock */}
        <polygon points="90,66 101,75 90,90 79,75" fill="#f5d0fe" stroke="#a855f7" strokeWidth="1.6" />
        <polygon points="90,71 95,75 90,84 85,75" fill="#22d3ee" />
        {/* Top twin-wing lightning */}
        <path d="M93 29 L78 46 L89 46 L85 60 L102 42 L91 42 Z" fill="#67e8f9" stroke="#f5d0fe" strokeWidth="1" />
      </svg>
    );
  }

  // Black Market Crate (Obsidian & 24K Gold Luxury Vault)
  return (
    <svg viewBox="0 0 180 150" className="w-36 h-32 mx-auto select-none" aria-hidden="true">
      <defs>
        <linearGradient id="bmGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff3a8" />
          <stop offset="45%" stopColor="#f5b800" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="bmLeft" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1e1b22" />
          <stop offset="100%" stopColor="#09090d" />
        </linearGradient>
        <linearGradient id="bmRight" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#141219" />
          <stop offset="100%" stopColor="#07060a" />
        </linearGradient>
        <radialGradient id="bmGlow" cx="50%" cy="66%" r="52%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.6" />
          <stop offset="55%" stopColor="#d97706" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#d97706" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="90" cy="118" rx="76" ry="23" fill="url(#bmGlow)" />
      {/* Halo rays */}
      <path d="M90 6 L93 15 L87 15 Z" fill="#fde047" opacity="0.85" />
      <path d="M18 38 L28 40 L25 46 Z" fill="#fbbf24" opacity="0.7" />
      <path d="M162 38 L152 40 L155 46 Z" fill="#fbbf24" opacity="0.7" />
      {/* Lid */}
      <polygon points="90,14 152,44 90,74 28,44" fill="#18141c" stroke="url(#bmGold)" strokeWidth="2.4" />
      <polygon points="90,22 135,44 90,66 45,44" fill="url(#bmGold)" opacity="0.24" stroke="#fde047" strokeWidth="1.2" />
      {/* Left face */}
      <polygon points="28,44 90,74 90,127 28,97" fill="url(#bmLeft)" stroke="url(#bmGold)" strokeWidth="2.2" />
      <polygon points="37,55 81,77 81,115 37,93" fill="#0d0b10" stroke="#f59e0b" strokeWidth="1.2" />
      <line x1="37" y1="74" x2="81" y2="96" stroke="#fde047" strokeWidth="2" opacity="0.85" />
      {/* Right face */}
      <polygon points="152,44 90,74 90,127 152,97" fill="url(#bmRight)" stroke="url(#bmGold)" strokeWidth="2.2" />
      <polygon points="143,55 99,77 99,115 143,93" fill="#09080c" stroke="#f59e0b" strokeWidth="1.2" />
      <line x1="143" y1="74" x2="99" y2="96" stroke="#fde047" strokeWidth="2" opacity="0.85" />
      {/* Heavy Gold Corner Clamps */}
      <polygon points="28,44 42,51 42,63 28,56" fill="url(#bmGold)" />
      <polygon points="152,44 138,51 138,63 152,56" fill="url(#bmGold)" />
      <polygon points="28,97 42,104 42,92 28,85" fill="url(#bmGold)" />
      <polygon points="152,97 138,104 138,92 152,85" fill="url(#bmGold)" />
      {/* Crown Core Emblem */}
      <polygon points="90,64 103,75 90,94 77,75" fill="url(#bmGold)" stroke="#fff7c2" strokeWidth="1.4" />
      <polygon points="90,70 96,75 90,87 84,75" fill="#1c1917" />
      <polygon points="90,73 93,76 90,83 87,76" fill="#fef08a" />
      {/* Top Alpha Crown */}
      <path
        d="M73 50 L77 35 L85 43 L90 31 L95 43 L103 35 L107 50 Z"
        fill="url(#bmGold)"
        stroke="#fff8cc"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
