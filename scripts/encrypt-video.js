#!/usr/bin/env node
/**
 * Cifra un MP4 al formato .oroi:
 *   node scripts/encrypt-video.js input.mp4 output.oroi
 *
 * Algoritmo: prefijo "oRoi-2018" (9 bytes) + XOR primeros 50 MB
 * Idéntico al de la app Unity anterior.
 */
import fs from 'fs'
import path from 'path'
import { Transform } from 'stream'

const KEY       = Buffer.from('oRoi-2018')
const XOR_BYTES = 50 * 1024 * 1024

const [,, input, output] = process.argv
if (!input || !output) {
  console.error('Uso: node scripts/encrypt-video.js <input.mp4> <output.oroi>')
  process.exit(1)
}

const outPath = path.resolve(output)
const inPath  = path.resolve(input)

console.log(`Cifrando: ${inPath}`)
console.log(`       → ${outPath}`)

const writeStream = fs.createWriteStream(outPath)

// Escribir prefijo
writeStream.write(KEY)

// Cifrar el resto
let offset = 0
const xorTransform = new Transform({
  transform(chunk, _enc, cb) {
    if (offset < XOR_BYTES) {
      const end = Math.min(chunk.length, XOR_BYTES - offset)
      for (let i = 0; i < end; i++) chunk[i] ^= KEY[(offset + i) % KEY.length]
    }
    offset += chunk.length
    cb(null, chunk)
  },
})

fs.createReadStream(inPath)
  .pipe(xorTransform)
  .pipe(writeStream)
  .on('finish', () => console.log('Listo.'))
  .on('error',  err => { console.error(err); process.exit(1) })
