/**
 * Dev-only: serves a recorded engine-event timeline (docs/worlds/timelines/<slug>.json)
 * to the world harness page. 404 in a production build unless the harness flag is set.
 */
import * as fs from 'fs';
import * as path from 'path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export function GET(_req: Request, ctx: { params: { slug: string } }): NextResponse {
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_WORLD_HARNESS !== '1') {
    return new NextResponse('Not found', { status: 404 });
  }
  const slug = ctx.params.slug;
  if (!/^[a-z0-9-]+$/.test(slug)) return new NextResponse('Bad slug', { status: 400 });
  const file = path.join(process.cwd(), 'docs', 'worlds', 'timelines', `${slug}.json`);
  if (!fs.existsSync(file)) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(fs.readFileSync(file, 'utf8'), { headers: { 'content-type': 'application/json' } });
}
