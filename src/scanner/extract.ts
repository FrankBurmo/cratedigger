import * as mm from 'music-metadata';
import path from 'node:path';
import type { TrackRecord } from '../types.js';

export async function extractTags(
  filePath: string,
  mtime: number,
  size: number
): Promise<Omit<TrackRecord, 'indexed_at'>> {
  const metadata = await mm.parseFile(filePath);
  const { common, format } = metadata;

  const ext = path.extname(filePath).toLowerCase().replace('.', '');

  const tags: Omit<TrackRecord, 'indexed_at'> = {
    path: filePath,
    mtime,
    size,
    title: common.title ?? null,
    artist: common.artist ?? null,
    album: common.album ?? null,
    albumartist: common.albumArtist ?? null,
    year: common.year !== undefined ? String(common.year) : null,
    tracknumber: common.trackNumber !== undefined && common.trackNumber !== null
      ? String(common.trackNumber)
      : null,
    totaltracks: common.trackTotal !== undefined && common.trackTotal !== null
      ? String(common.trackTotal)
      : null,
    discnumber: common.discNumber !== undefined && common.discNumber !== null
      ? String(common.discNumber)
      : null,
    totaldiscs: common.discTotal !== undefined && common.discTotal !== null
      ? String(common.discTotal)
      : null,
    genre: common.genres?.[0] ?? null,
    comment: common.comments?.[0]?.text ?? null,
    composer: common.composers?.[0] ?? null,

    mb_trackid: common.mbRecordingId ?? null,
    mb_albumid: common.mbReleaseId ?? null,
    mb_artistid: common.mbArtistId?.[0] ?? null,
    mb_albumartistid: common.mbAlbumArtistId?.[0] ?? null,

    duration: format.duration ?? null,
    bitrate: format.bitrate ? Math.round(format.bitrate / 1000) : null,
    format: ext,
    has_cover: common.picture && common.picture.length > 0 ? 1 : 0,

    issues: '[]', // Will be populated by detectFileIssues
  };

  tags.issues = JSON.stringify(detectFileIssues(tags));
  return tags;
}

export function detectFileIssues(
  tags: Partial<Omit<TrackRecord, 'indexed_at'>>
): string[] {
  const issues: string[] = [];

  if (!tags.title) issues.push('missing_title');
  if (!tags.artist) issues.push('missing_artist');
  if (!tags.album) issues.push('missing_album');
  if (!tags.albumartist) issues.push('missing_albumartist');
  if (!tags.year) issues.push('missing_year');
  if (!tags.tracknumber) issues.push('missing_tracknumber');
  if (!tags.genre) issues.push('missing_genre');
  if (!tags.has_cover || tags.has_cover === 0) issues.push('no_cover');
  if (!tags.mb_trackid) issues.push('missing_mb_trackid');

  return issues;
}
