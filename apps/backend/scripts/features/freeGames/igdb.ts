import { axiosGetWithRetry } from '../../lib/http';
import { getErrorMessage } from '../../lib/errors';

import { cleanGameNameForSearch } from './helpers';

async function searchIgdbGameId(gameName: string, apiBaseUrl: string): Promise<number | null> {
  const cleanName = cleanGameNameForSearch(gameName);

  try {
    const response = await axiosGetWithRetry<{ igdb_id?: number | string }>(
      `${apiBaseUrl}/search-game-id`,
      {
        params: { name: cleanName },
        timeout: 10000,
      },
      { label: `IGDB lookup (${cleanName})` },
    );

    const raw = response.data.igdb_id;
    if (raw == null || raw === '') return null;
    const igdbId = typeof raw === 'number' ? raw : Number(raw);
    return Number.isFinite(igdbId) ? igdbId : null;
  } catch (error) {
    console.log(`   ?? Failed to get IGDB ID for "${cleanName}": ${getErrorMessage(error)}`);
    return null;
  }
}

export { searchIgdbGameId };
