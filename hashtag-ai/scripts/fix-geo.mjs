// d3-geo sferik poliqonlar üçün halqa istiqamətini düzəldir: sahəsi yarımkürədən böyük olan (tərs) poliqonlar çevrilir.
import fs from 'fs';
import { geoArea } from 'd3-geo';
const file = process.argv[2] ?? 'public/geo/az.geojson';
const gj = JSON.parse(fs.readFileSync(file, 'utf8'));
let fixed = 0;
const rewindPoly = (rings) => rings.map((r) => [...r].reverse());
for (const f of gj.features) {
  const g = f.geometry;
  if (g.type === 'Polygon') {
    if (geoArea({ type: 'Feature', geometry: g }) > 2 * Math.PI) { g.coordinates = rewindPoly(g.coordinates); fixed++; }
  } else if (g.type === 'MultiPolygon') {
    g.coordinates = g.coordinates.map((poly) => {
      if (geoArea({ type: 'Polygon', coordinates: poly }) > 2 * Math.PI) { fixed++; return rewindPoly(poly); }
      return poly;
    });
  }
}
const bad = gj.features.filter((f) => geoArea(f) > 2 * Math.PI).length;
fs.writeFileSync(file, JSON.stringify(gj));
console.log(`düzəldilən poliqon: ${fixed}, qalan tərs obyekt: ${bad}`);
