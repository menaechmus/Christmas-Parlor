// Gradients and patterns shared by everything drawn in the room. Most art is
// drawn in cm and placed with pano.wallMatrix, so user-space gradients here
// are in cm too.

import { el } from './util.js';

export function roomDefs(svg) {
  const defs = el('defs', {}, svg);
  defs.innerHTML = `
  <linearGradient id="walnut" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#7a4a2c"/><stop offset="1" stop-color="#4e2e1c"/>
  </linearGradient>
  <linearGradient id="walnutH" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#55331f"/><stop offset=".45" stop-color="#8a5a36"/><stop offset="1" stop-color="#4a2a1a"/>
  </linearGradient>
  <linearGradient id="oak" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#a8743f"/><stop offset=".5" stop-color="#c48d52"/><stop offset="1" stop-color="#966434"/>
  </linearGradient>
  <linearGradient id="trim" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fbf7ee"/><stop offset="1" stop-color="#e6decb"/>
  </linearGradient>
  <linearGradient id="trimH" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#e2d9c5"/><stop offset=".45" stop-color="#fcf9f1"/><stop offset="1" stop-color="#d9cfb9"/>
  </linearGradient>
  <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fbe39a"/><stop offset=".45" stop-color="#c9952f"/><stop offset=".7" stop-color="#f0cf72"/><stop offset="1" stop-color="#9a6b1f"/>
  </linearGradient>
  <linearGradient id="gilt" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff0b0"/><stop offset=".3" stop-color="#d9a93e"/><stop offset=".55" stop-color="#f6d77c"/><stop offset=".8" stop-color="#b07e26"/><stop offset="1" stop-color="#e9c35f"/>
  </linearGradient>
  <linearGradient id="iron" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#1b1a1d"/><stop offset=".5" stop-color="#3a383d"/><stop offset="1" stop-color="#161518"/>
  </linearGradient>
  <linearGradient id="velvet" x1="0" y1="0" x2="9" y2="0" gradientUnits="userSpaceOnUse" spreadMethod="repeat">
    <stop offset="0" stop-color="#6e1220"/><stop offset=".45" stop-color="#b8293a"/><stop offset=".62" stop-color="#9c2030"/><stop offset="1" stop-color="#6e1220"/>
  </linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#cfe2ff" stop-opacity=".18"/>
    <stop offset=".35" stop-color="#cfe2ff" stop-opacity=".03"/>
    <stop offset=".5" stop-color="#cfe2ff" stop-opacity=".13"/>
    <stop offset=".62" stop-color="#cfe2ff" stop-opacity=".02"/>
    <stop offset="1" stop-color="#cfe2ff" stop-opacity=".09"/>
  </linearGradient>
  <radialGradient id="frost" cx="0" cy="1" r="1">
    <stop offset="0" stop-color="#f4f8ff" stop-opacity=".8"/>
    <stop offset=".35" stop-color="#e6efff" stop-opacity=".35"/>
    <stop offset="1" stop-color="#e6efff" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="shadow">
    <stop offset="0" stop-color="#2a1a10" stop-opacity=".45"/><stop offset="1" stop-color="#2a1a10" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="glowWarm">
    <stop offset="0" stop-color="#fff2c0" stop-opacity="1"/>
    <stop offset=".25" stop-color="#ffcf6a" stop-opacity=".6"/>
    <stop offset="1" stop-color="#ff9a30" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="pine" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#1c4a2c"/><stop offset=".5" stop-color="#2f6b3d"/><stop offset="1" stop-color="#173d25"/>
  </linearGradient>
  <linearGradient id="cloth" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fbf6ea"/><stop offset="1" stop-color="#e2d7bf"/>
  </linearGradient>
  <linearGradient id="stone" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#a59c8f"/><stop offset="1" stop-color="#7a7166"/>
  </linearGradient>
  <linearGradient id="ceiling" x1="0" y1="-200" x2="0" y2="240" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#cfc4ad"/><stop offset="1" stop-color="#ece4d2"/>
  </linearGradient>
  <linearGradient id="mirror" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#6c7890"/><stop offset=".4" stop-color="#3c465c"/><stop offset=".55" stop-color="#8a96ad"/><stop offset=".7" stop-color="#3a4458"/><stop offset="1" stop-color="#55607a"/>
  </linearGradient>
  <pattern id="bricks" width="22" height="11" patternUnits="userSpaceOnUse">
    <rect width="22" height="11" fill="#3a1d16"/>
    <rect x=".5" y=".5" width="21" height="4.5" rx=".5" fill="#6b3122"/>
    <rect x="-10.5" y="6" width="21" height="4.5" rx=".5" fill="#5e2a1d"/>
    <rect x="11.5" y="6" width="21" height="4.5" rx=".5" fill="#652e20"/>
  </pattern>
  <pattern id="tiles" width="10" height="10" patternUnits="userSpaceOnUse">
    <rect width="10" height="10" fill="#244a3c"/>
    <rect x=".6" y=".6" width="8.8" height="8.8" rx=".8" fill="#2f5e4c"/>
    <path d="M5 1.8l3.2 3.2-3.2 3.2-3.2-3.2z" fill="#457d66"/>
    <circle cx="5" cy="5" r=".9" fill="#d9b25a" opacity=".85"/>
  </pattern>
  <pattern id="plaid" width="16" height="16" patternUnits="userSpaceOnUse">
    <rect width="16" height="16" fill="#9e2430"/>
    <rect y="5" width="16" height="6" fill="#1f4a32" opacity=".7"/>
    <rect x="5" width="6" height="16" fill="#1f4a32" opacity=".7"/>
    <rect y="7.5" width="16" height="1" fill="#e8c46a" opacity=".8"/>
    <rect x="7.5" width="1" height="16" fill="#e8c46a" opacity=".8"/>
  </pattern>
  `;
  return defs;
}
