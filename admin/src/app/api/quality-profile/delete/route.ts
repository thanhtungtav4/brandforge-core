import {handleCore, str} from '@/lib/api';
import {deleteQualityProfile} from '@/lib/core/tools';

/**
 * Delete one CUSTOM quality profile. Built-in format presets
 * are code-defined — the core refuses those ids.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    deleteQualityProfile(str(body, 'profileId'), body.confirm === true),
  );
}
