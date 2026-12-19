import { notFound } from 'next/navigation';
import { ReportPreviewClient } from './preview-client';

/**
 * Dev-only report preview: both report designs with sample numbers, so the
 * look can be checked without playing a game. 404 in a production build.
 *
 *   /dev/report-preview?kind=five&game=stapu-champion-l1&mode=score
 *   mode: score | practice | result | none        kind: five | v6
 */
export default function ReportPreviewPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <ReportPreviewClient />;
}
