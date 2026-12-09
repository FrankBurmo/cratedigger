import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { extractTags } from '../dist/scanner/extract.js';

function flacWithComments(comments) {
  const uint32 = (value) => {
    const buffer = Buffer.alloc(4);
    buffer.writeUInt32LE(value);
    return buffer;
  };
  const strings = comments.map((comment) => {
    const value = Buffer.from(comment);
    return Buffer.concat([uint32(value.length), value]);
  });
  const vorbisComments = Buffer.concat([uint32(0), uint32(strings.length), ...strings]);
  const header = Buffer.alloc(4);
  header[0] = 0x84;
  header.writeUIntBE(vorbisComments.length, 1, 3);
  return Buffer.concat([
    Buffer.from('fLaC'),
    Buffer.from([0, 0, 0, 34]),
    Buffer.alloc(34),
    header,
    vorbisComments,
  ]);
}

test('extractTags maps music-metadata fields and missing values', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'cratedigger-extract-'));
  t.after(() => rm(directory, { recursive: true, force: true }));

  const file = path.join(directory, 'tagged.flac');
  const data = flacWithComments([
    'TITLE=Title', 'ARTIST=Artist', 'ALBUM=Album', 'ALBUMARTIST=Album Artist',
    'DATE=2024', 'TRACKNUMBER=3/12', 'DISCNUMBER=2/4', 'GENRE=Rock',
    'COMMENT=Comment', 'COMPOSER=Composer', 'MUSICBRAINZ_TRACKID=recording-id',
    'MUSICBRAINZ_ALBUMID=release-id', 'MUSICBRAINZ_ARTISTID=artist-id',
    'MUSICBRAINZ_ALBUMARTISTID=album-artist-id',
  ]);
  await writeFile(file, data);
  const tags = await extractTags(file, 123, data.length);
  assert.deepEqual({
    albumartist: tags.albumartist,
    tracknumber: tags.tracknumber,
    totaltracks: tags.totaltracks,
    discnumber: tags.discnumber,
    totaldiscs: tags.totaldiscs,
    genre: tags.genre,
    comment: tags.comment,
    composer: tags.composer,
    mb_trackid: tags.mb_trackid,
    mb_albumid: tags.mb_albumid,
    mb_artistid: tags.mb_artistid,
    mb_albumartistid: tags.mb_albumartistid,
    issues: JSON.parse(tags.issues),
  }, {
    albumartist: 'Album Artist',
    tracknumber: '3',
    totaltracks: '12',
    discnumber: '2',
    totaldiscs: '4',
    genre: 'Rock',
    comment: 'Comment',
    composer: 'Composer',
    mb_trackid: 'recording-id',
    mb_albumid: 'release-id',
    mb_artistid: 'artist-id',
    mb_albumartistid: 'album-artist-id',
    issues: ['no_cover'],
  });

  const emptyFile = path.join(directory, 'empty.flac');
  const emptyData = flacWithComments([]);
  await writeFile(emptyFile, emptyData);
  const empty = await extractTags(emptyFile, 0, emptyData.length);
  for (const field of [
    'albumartist', 'tracknumber', 'totaltracks', 'discnumber', 'totaldiscs',
    'genre', 'comment', 'composer', 'mb_trackid', 'mb_albumid', 'mb_artistid',
    'mb_albumartistid',
  ]) {
    assert.equal(empty[field], null, field);
  }
  assert.deepEqual(JSON.parse(empty.issues), [
    'missing_title', 'missing_artist', 'missing_album', 'missing_albumartist',
    'missing_year', 'missing_tracknumber', 'missing_genre', 'no_cover', 'missing_mb_trackid',
  ]);
});
