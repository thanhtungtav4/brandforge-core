import {handleCore} from '@/lib/api';
import {savePersona} from '@/lib/core/tools';

/**
 * Create or update a persona card (Character Card V2). The whole
 * card travels as one object; the core validates it through the
 * persona loader rules before writing and its errors surface
 * verbatim.
 */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const persona = body.persona;
    if (
      typeof persona !== 'object' ||
      persona === null ||
      Array.isArray(persona)
    ) {
      return Promise.resolve({error: 'persona phải là một object'});
    }
    return savePersona(persona as Record<string, unknown>);
  });
}
