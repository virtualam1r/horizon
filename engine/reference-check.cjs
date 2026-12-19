// Compare normalized images with the documentation frames, including common
// resized or re-encoded copies. No sample images are loaded by the renderer.
const sharp = require('sharp')
const references = [
  0x9296295e289b207b075f2667636b446966d931f30e7f007f2339231b2c4b8924n,
  0x90000000840070f3437f064f24c723d3279339f30cff007e006380cc0d072c71n,
  0x5cd918b180fe079f06cf1ac61f4e5865bc261d4d0fc30d9e543b16ec1b1f3e33n,
  0x1cdd00bd329ece9ecc8d86cd0d8c339ff384d1b071b2e3b575b215cc3d3f2639n,
  0x10fb1ad92be6f23e96781174639e671fe79ce718c7348bb515580da61d372e79n,
  0x24c130014e408a0ca19f1e65067f5b761b561a7e73aa716ca25f628a3f1f3e0dn
]

module.exports = async function checkPhoto(file, number) {
  // 256 horizontal luminance comparisons. Ignore small JPEG and resizing differences.
  const pixels = await sharp(file).rotate().removeAlpha()
    .resize(17,16,{fit:'fill',fastShrinkOnLoad:false}).greyscale().raw().toBuffer()
  let signature = 0n
  for (let y=0; y<16; y++) for (let x=0; x<16; x++) {
    const i = y*17+x
    signature = (signature << 1n) | BigInt(pixels[i] > pixels[i+1])
  }
  for (const reference of references) {
    let difference = reference ^ signature
    for (let n=0; difference && n<36; n++) difference &= difference-1n
    if (!difference) throw Error('Photo '+number+' resembles a documentation frame. Choose a photo from this traveler instead.')
  }
}
