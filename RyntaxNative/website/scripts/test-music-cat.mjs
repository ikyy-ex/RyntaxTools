// Uji cepat pengklasifikasi kategori:  node scripts/test-music-cat.mjs
import assert from 'node:assert/strict';
import { catOf, catExplicit, catFromLang } from '../server/lib/music-cat.mjs';
assert.equal(catOf({ title: 'Hati-Hati di Jalan', artist: 'Tulus' }), 'id');
assert.equal(catOf({ title: 'Dancing in the Dark', artist: 'Bruce' }), 'en');
assert.equal(catOf({ title: 'x', artist: 'y', album: 'Phonk' }), 'phonk');
assert.equal(catOf({ title: 'Sisa Rasa', artist: 'Mahalini', genre: 'phonk' }), 'phonk'); /* phonk menang atas bahasa */
assert.equal(catOf({ title: 'x', artist: 'y', album: 'Indonesia' }), 'id');
assert.equal(catOf({ title: 'x', artist: 'y', album: 'English' }), 'en');
assert.equal(catOf({ title: 'Blinding Lights', artist: 'The Weeknd' }), 'en'); /* artis Inggris dikenal */
assert.equal(catOf({ title: 'Mystery Song', artist: 'Unknown Band' }), ''); /* tidak yakin -> tanpa kategori */
assert.equal(catOf({ title: 'Sisa Rasa', artist: 'Mahalini' }), 'id');
assert.equal(catOf({ title: 'Shape of You', artist: 'Ed Sheeran' }), 'en');
assert.equal(catOf({ cat: 'en', title: 'Kangen', artist: 'Dewa 19' }), 'en'); /* field cat dari server dipercaya */
assert.equal(catExplicit('indonesia, galau'), 'id'); assert.equal(catFromLang('ind'), 'id'); assert.equal(catFromLang('eng'), 'en');
console.log('music-cat: semua uji lulus');
