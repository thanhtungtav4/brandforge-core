import {handleCore, str} from '@/lib/api';
import {prepareBrandSetup} from '@/lib/core/tools';

/**
 * Prepare a new brand's setup from its website (Setup Assist).
 * The core fetches the site itself and returns the full dossier;
 * nothing goes live at this step.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    prepareBrandSetup(
      str(body, 'siteUrl'),
      str(body, 'brandId'),
      str(body, 'displayName'),
    ),
  );
}
