import test from 'node:test';
import assert from 'node:assert/strict';
import {isWebpConvertible,webpFileName} from '../shared/upload.js';

test('uploads de imagem usam nome e tipo webp',()=>{
 assert.equal(isWebpConvertible('image/png'),true);
 assert.equal(isWebpConvertible('image/jpeg'),true);
 assert.equal(isWebpConvertible('image/gif'),false);
 assert.equal(webpFileName('foto.PNG'),'foto.webp');
 assert.equal(webpFileName('sem-extensao'),'sem-extensao.webp');
});
