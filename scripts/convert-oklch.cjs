// Small script to convert OKLCH(...) occurrences to #rrggbb or rgba(r,g,b,a)
// Usage: node convert-oklch.cjs input.css output.css

const fs = require('fs');
const path = require('path');

function clamp(v, a=0, b=1) { return Math.min(b, Math.max(a, v)); }

function oklabToSRGB(L, a, b) {
  // conversion from OKLab to linear sRGB
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = Math.pow(l_, 3);
  const m = Math.pow(m_, 3);
  const s = Math.pow(s_, 3);
  let r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  let g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  let b_ = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  // gamma
  function toSRGBChannel(c) {
    // clamp small negatives to 0
    c = clamp(c, 0, 1);
    if (c <= 0.0031308) return Math.round((12.92 * c) * 255);
    return Math.round((1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255);
  }
  return [toSRGBChannel(r), toSRGBChannel(g), toSRGBChannel(b_)];
}

function oklchToHex(L, C, hDeg) {
  // L and C are expected in 0..1 range (as in file), h in degrees
  const h = (hDeg * Math.PI) / 180;
  const a = Math.cos(h) * C;
  const b = Math.sin(h) * C;
  const [r,g,bb] = oklabToSRGB(L, a, b);
  function hex(n) { return n.toString(16).padStart(2, '0'); }
  return `#${hex(r)}${hex(g)}${hex(bb)}`;
}

function parseAndReplace(content) {
  // Regex to match oklch(L C H [ / alpha%? ])
  const re = /oklch\(\s*([0-9]*\.?[0-9]+)\s+([0-9]*\.?[0-9]+)\s+([0-9]*\.?[0-9]+)\s*(?:\/\s*([0-9]*\.?[0-9]+)%?)?\s*\)/gi;
  return content.replace(re, (match, Ls, Cs, Hs, alphaStr) => {
    const L = parseFloat(Ls);
    const C = parseFloat(Cs);
    const H = parseFloat(Hs);
    const hex = oklchToHex(L, C, H);
    if (alphaStr !== undefined) {
      // alpha given as percent likely, if >1 assume percent
      let a = parseFloat(alphaStr);
      if (a > 1) a = a / 100;
      a = clamp(a, 0, 1);
      // output rgba(r,g,b,a)
      // convert hex to rgb numbers
      const r = parseInt(hex.slice(1,3), 16);
      const g = parseInt(hex.slice(3,5), 16);
      const b = parseInt(hex.slice(5,7), 16);
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    return hex;
  });
}

if (require.main === module) {
  const inFile = process.argv[2];
  const outFile = process.argv[3];
  if (!inFile || !outFile) {
    console.error('Usage: node convert-oklch.cjs input.css output.css');
    process.exit(2);
  }
  const input = fs.readFileSync(inFile, 'utf8');
  const out = parseAndReplace(input);
  fs.writeFileSync(outFile, out, 'utf8');
  console.log('Wrote', outFile);
}

module.exports = { parseAndReplace };
