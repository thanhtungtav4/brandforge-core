import {handleCore, num, str, strList} from '@/lib/api';
import {
  createCorpusProfile,
  isCoreError,
  registerCorpus,
} from '@/lib/core/tools';

/**
 * Register a NEW system-level corpus (gap #8). Two profile paths:
 *
 * - mode "existing": profileId names a stored style profile; the
 *   word/sample counts are the registrar's own measured figures
 *   for the corpus behind that profile.
 * - mode "samples": profileName + at least 3 pasted samples — the
 *   core extracts a fresh style profile first (excerpts forced OFF
 *   server-side; corpus profiles hold statistics + traits only)
 *   and its MEASURED counts feed the registration, so no count is
 *   typed by hand on this path.
 *
 * Registration itself goes through the core's register_corpus;
 * core validation errors surface verbatim. If extraction succeeds
 * but registration is refused (e.g. duplicate corpus id), the new
 * profile stays stored and can be picked via the "existing" path.
 */
export async function POST(request: Request) {
  return handleCore(request, async body => {
    let profileId = str(body, 'profileId');
    let wordCount = num(body, 'wordCount');
    let sampleCount = num(body, 'sampleCount');

    if (str(body, 'mode') === 'samples') {
      const created = await createCorpusProfile(
        str(body, 'profileName'),
        strList(body, 'samples'),
      );
      if (isCoreError(created)) return created;
      profileId = created.profile_id;
      wordCount = created.word_count;
      sampleCount = created.sample_count;
    }

    return registerCorpus({
      corpusId: str(body, 'corpusId'),
      version: num(body, 'version'),
      title: str(body, 'title'),
      kind: str(body, 'kind'),
      profileId,
      legitimacyBasis: str(body, 'legitimacyBasis'),
      wordCount,
      sampleCount,
    });
  });
}
