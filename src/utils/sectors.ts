import type { UniverseGenreSystem, UniverseArtist } from '../types';

export type SectorId = 'all' | 'electronic' | 'indie' | 'eclectic';

export interface SectorDefinition {
  id: SectorId;
  name: string;
  shortName: string;
  description: string;
  includedCanonicalGenres: string[];
}

export const SECTOR_DEFINITIONS: Record<SectorId, SectorDefinition> = {
  all: {
    id: 'all',
    name: 'Full Universe',
    shortName: 'Full Universe',
    description: 'The complete celestial music galaxy containing all genres, subgenres, and planetary systems.',
    includedCanonicalGenres: [],
  },
  electronic: {
    id: 'electronic',
    name: 'Electronic / Club',
    shortName: 'Electronic',
    description: 'High-energy electronic, club, techno, house, trance, and progressive stellar structures.',
    includedCanonicalGenres: [
      'Alternative Dance',
      'Breakbeat',
      'Electronic',
      'House',
      'Nu Disco',
      'Progressive House',
      'Synth-pop',
      'Techno',
      'Trance',
    ],
  },
  indie: {
    id: 'indie',
    name: 'Indie / Alternative',
    shortName: 'Indie',
    description: 'Guitar-driven alternative rock, post-punk revival, and indie pop constellations.',
    includedCanonicalGenres: [
      'Alternative Dance',
      'Alternative Rock',
      'Indie Pop',
      'Indie Rock',
      'Post-Punk Revival',
      'Synth-pop',
    ],
  },
  eclectic: {
    id: 'eclectic',
    name: 'Eclectic Mix',
    shortName: 'Eclectic',
    description: 'Expansive cross-genre territories spanning hip hop, jazz, trip hop, ambient, and R&B.',
    includedCanonicalGenres: [
      'Alternative Rock',
      'Ambient',
      'French House',
      'Hip Hop',
      'IDM',
      'Jazz',
      'R&B',
      'Synth-pop',
      'Trip Hop',
    ],
  },
};

/**
 * Validates if an identifier corresponds to a known demo sector
 */
export function isSectorId(id: string): id is SectorId {
  return id in SECTOR_DEFINITIONS;
}

/**
 * Retrieves a sector definition safely, defaulting to Full Universe
 */
export function getSector(id: string): SectorDefinition {
  if (isSectorId(id)) {
    return SECTOR_DEFINITIONS[id];
  }
  return SECTOR_DEFINITIONS.all;
}

/** Default zoom for the full universe when the layout already fits or the viewport is unknown. */
export const FULL_UNIVERSE_ZOOM = 0.52;
/** Furthest the automatic fit zooms out (narrow phones need more than the 0.08 manual floor). */
export const MIN_FIT_ZOOM = 0.03;

/** Screen-space room the fit keeps free: HUD chips above, zoom controls below, label text at the sides. */
export interface FitInsets {
  top: number;
  bottom: number;
  side: number;
}
export const DEFAULT_FIT_INSETS: FitInsets = { top: 72, bottom: 44, side: 56 };

/**
 * Frames every genre system (sun and orbiting subgenres) inside the viewport,
 * leaving screen-space insets for the overlay controls and the labels drawn
 * under each sun. Never zooms in past FULL_UNIVERSE_ZOOM, so small libraries
 * keep the original framing.
 */
export function getUniverseFitTarget(
  genreSystems: UniverseGenreSystem[],
  viewportWidth: number,
  viewportHeight: number,
  insets: FitInsets = DEFAULT_FIT_INSETS
): { x: number; y: number; zoom: number } {
  if (genreSystems.length === 0 || viewportWidth <= 0 || viewportHeight <= 0) {
    return { x: 0, y: 0, zoom: FULL_UNIVERSE_ZOOM };
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const include = (x: number, y: number, r: number) => {
    minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r);
    minY = Math.min(minY, y - r); maxY = Math.max(maxY, y + r);
  };
  for (const g of genreSystems) {
    include(g.x, g.y, g.radius);
    for (const s of g.subgenres) include(s.x, s.y, 12);
  }
  const usableW = Math.max(40, viewportWidth - insets.side * 2);
  const usableH = Math.max(40, viewportHeight - insets.top - insets.bottom);
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const zoom = Math.max(
    MIN_FIT_ZOOM,
    Math.min(FULL_UNIVERSE_ZOOM, Number(Math.min(usableW / spanX, usableH / spanY).toFixed(3)))
  );
  // Centre the content in the usable band, not the whole canvas.
  const bandShiftPx = (insets.top - insets.bottom) / 2;
  return {
    x: Math.round((minX + maxX) / 2),
    y: Math.round((minY + maxY) / 2 - bandShiftPx / zoom),
    zoom,
  };
}

/**
 * Computes spatial camera focus target (centroid and zoom) for a sector view
 */
export function getSectorCameraTarget(
  sectorId: SectorId | string,
  genreSystems: UniverseGenreSystem[],
  viewport?: { width: number; height: number }
): { x: number; y: number; zoom: number; destName: string } {
  if (sectorId === 'all' || !isSectorId(sectorId)) {
    if (viewport) {
      return { ...getUniverseFitTarget(genreSystems, viewport.width, viewport.height), destName: 'Full Universe' };
    }
    return { x: 0, y: 0, zoom: FULL_UNIVERSE_ZOOM, destName: 'Full Universe' };
  }

  const sector = SECTOR_DEFINITIONS[sectorId];
  const matchingGenres = genreSystems.filter((g) =>
    sector.includedCanonicalGenres.includes(g.name)
  );

  if (matchingGenres.length === 0) {
    return { x: 0, y: 0, zoom: 0.52, destName: sector.name };
  }

  const sumX = matchingGenres.reduce((acc, g) => acc + g.x, 0);
  const sumY = matchingGenres.reduce((acc, g) => acc + g.y, 0);
  const avgX = Math.round(sumX / matchingGenres.length);
  const avgY = Math.round(sumY / matchingGenres.length);

  return {
    x: avgX,
    y: avgY,
    zoom: 0.95,
    destName: `${sector.name} Sector`,
  };
}

/**
 * Checks if a canonical genre belongs to the active sector
 */
export function isGenreInSector(genreName: string, sectorId: SectorId | string): boolean {
  if (sectorId === 'all' || !isSectorId(sectorId)) {
    return true;
  }
  return SECTOR_DEFINITIONS[sectorId].includedCanonicalGenres.includes(genreName);
}

/**
 * Checks if an artist belongs to or bridges into the active sector
 */
export function isArtistInSector(artist: UniverseArtist, sectorId: SectorId | string): boolean {
  if (sectorId === 'all' || !isSectorId(sectorId)) {
    return true;
  }
  const sector = SECTOR_DEFINITIONS[sectorId];
  if (sector.includedCanonicalGenres.includes(artist.primaryGenre)) {
    return true;
  }
  if (artist.secondaryGenres?.some((g) => sector.includedCanonicalGenres.includes(g))) {
    return true;
  }
  return false;
}
